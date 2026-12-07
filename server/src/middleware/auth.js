import jwt from "jsonwebtoken";
import { HttpError } from "./errors.js";

export function signToken(userId, config) {
  return jwt.sign({ sub: String(userId) }, config.jwtSecret, { expiresIn: "7d" });
}

/** Requires "Authorization: Bearer <token>" and loads the user into req.user. */
export function requireAuth({ db, config }) {
  return (req, res, next) => {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) return next(new HttpError(401, "Please sign in to continue."));
    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret);
    } catch {
      return next(new HttpError(401, "Your session has expired. Please sign in again."));
    }
    db.get("SELECT id, name, email, college, created_at FROM users WHERE id = ?", Number(payload.sub))
      .then((user) => {
        if (!user) return next(new HttpError(401, "This account no longer exists. Please sign in again."));
        req.user = user;
        next();
      })
      .catch(next);
  };
}
