import { ZodError } from "zod";

/** Error with an HTTP status that is safe to show to the client. */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Wrap async route handlers so rejected promises reach the error handler. */
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Parse with a zod schema or throw a friendly 400. */
export function parse(schema, data) {
  const r = schema.safeParse(data);
  if (r.success) return r.data;
  const issue = r.error.issues[0];
  const where = issue.path.length && issue.message === "Required" ? `${issue.path.join(".")}: ` : "";
  throw new HttpError(400, `${where}${issue.message}`);
}

export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err instanceof ZodError) return res.status(400).json({ error: err.issues[0]?.message ?? "Invalid request" });
  if (err?.type === "entity.too.large") return res.status(413).json({ error: "That request is too large." });
  if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON body." });
  if (err?.code === "LIMIT_FILE_SIZE") return res.status(413).json({ error: "File is too large (limit 4 MB)." });
  if (err?.message === "Origin not allowed by CORS") return res.status(403).json({ error: err.message });
  console.error("[server error]", err);
  res.status(500).json({ error: "Something went wrong on the server." });
}
