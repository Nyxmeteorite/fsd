import path from "node:path";
import mammoth from "mammoth";
import { HttpError } from "./middleware/errors.js";

let pdfParsePromise = null;

/** Lazy-load pdf-parse with DOMMatrix/worker fallbacks for serverless runtimes without @napi-rs/canvas. */
function loadPdfParse() {
  if (!pdfParsePromise) {
    pdfParsePromise = (async () => {
      if (typeof globalThis.DOMMatrix === "undefined") {
        globalThis.DOMMatrix = class DOMMatrix {
          constructor() {
            this.a = 1;
            this.b = 0;
            this.c = 0;
            this.d = 1;
            this.e = 0;
            this.f = 0;
          }
          translate() { return this; }
          scale() { return this; }
          preMultiplySelf() { return this; }
        };
      }
      if (typeof globalThis.ImageData === "undefined") {
        globalThis.ImageData = class ImageData {};
      }
      if (typeof globalThis.Path2D === "undefined") {
        globalThis.Path2D = class Path2D { addPath() {} };
      }
      // Preload pdfjs worker in-process so serverless bundlers trace it and avoid dynamic ./pdf.worker.mjs import failures.
      if (!globalThis.pdfjsWorker) {
        try {
          globalThis.pdfjsWorker = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
        } catch {
          /* fall back to pdfjs default worker lookup */
        }
      }
      return import("pdf-parse");
    })();
  }
  return pdfParsePromise;
}

const MAX_CHARS = 400_000;

const clean = (t) =>
  t
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/** Extract readable text from an uploaded file buffer. */
export async function extractText(buffer, filename) {
  const ext = path.extname(filename).toLowerCase();
  let text = "";

  if (ext === ".txt" || ext === ".md") {
    text = buffer.toString("utf8");
  } else if (ext === ".pdf") {
    if (buffer.subarray(0, 5).toString("latin1") !== "%PDF-") throw new HttpError(415, "That file is not a valid PDF.");
    const { PDFParse } = await loadPdfParse();
    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    try {
      const result = await parser.getText();
      text = result.text || "";
    } catch (err) {
      console.error("[extract] pdf parse failed:", err?.message || err);
      throw new HttpError(422, "Could not read that PDF. It may be corrupted or password-protected.");
    } finally {
      await parser.destroy().catch(() => {});
    }
  } else if (ext === ".docx") {
    if (buffer.subarray(0, 2).toString("latin1") !== "PK") throw new HttpError(415, "That file is not a valid .docx document.");
    try {
      text = (await mammoth.extractRawText({ buffer })).value;
    } catch {
      throw new HttpError(422, "Could not read that Word document.");
    }
  } else {
    throw new HttpError(415, "Unsupported file type. Upload a .txt, .md, .pdf or .docx file.");
  }

  text = clean(text);
  if (text.length < 20) {
    throw new HttpError(422, "No readable text was found. Scanned / image-only PDFs need OCR, which is not supported yet.");
  }
  const truncated = text.length > MAX_CHARS;
  return { text: truncated ? text.slice(0, MAX_CHARS) : text, truncated };
}
