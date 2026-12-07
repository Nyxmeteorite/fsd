import path from "node:path";
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";
import { HttpError } from "./middleware/errors.js";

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
    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    try {
      const result = await parser.getText();
      text = result.text || "";
    } catch {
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
