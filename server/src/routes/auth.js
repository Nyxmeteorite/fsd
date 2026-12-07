import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { HttpError, parse, wrap } from "../middleware/errors.js";
import { signToken, requireAuth } from "../middleware/auth.js";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(160),
  password: z.string().min(6, "Password needs at least 6 characters.").max(100),
  college: z.string().trim().max(120).optional().default(""),
});
const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password.").max(100),
});
const profileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80).optional(),
  college: z.string().trim().max(120).optional(),
});
const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(100),
  newPassword: z.string().min(6, "New password needs at least 6 characters.").max(100),
});

export const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  college: u.college,
  joinedAt: u.created_at.includes("T") ? u.created_at : u.created_at.replace(" ", "T") + "Z",
});

export function authRoutes(ctx) {
  const { db, config } = ctx;
  const r = Router();
  const auth = requireAuth(ctx);

  // Makes login take the same time whether or not the email exists.
  const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

  r.post(
    "/register",
    wrap(async (req, res) => {
      const body = parse(registerSchema, req.body);
      if (await db.get("SELECT 1 FROM users WHERE email = ?", body.email)) {
        throw new HttpError(409, "An account with this email already exists. Try signing in.");
      }
      const hash = await bcrypt.hash(body.password, 10);
      const info = await db.run("INSERT INTO users (name, email, college, password_hash) VALUES (?, ?, ?, ?)", body.name, body.email, body.college, hash);
      const user = await db.get("SELECT id, name, email, college, created_at FROM users WHERE id = ?", info.lastInsertRowid);
      res.status(201).json({ token: signToken(user.id, config), user: publicUser(user) });
    })
  );

  r.post(
    "/login",
    wrap(async (req, res) => {
      const body = parse(loginSchema, req.body);
      const row = await db.get("SELECT * FROM users WHERE email = ?", body.email);
      const ok = await bcrypt.compare(body.password, row ? row.password_hash : DUMMY_HASH);
      if (!row || !ok) throw new HttpError(401, "Incorrect email or password.");
      res.json({ token: signToken(row.id, config), user: publicUser(row) });
    })
  );

  r.get("/me", auth, (req, res) => res.json({ user: publicUser(req.user) }));

  r.patch(
    "/me",
    auth,
    wrap(async (req, res) => {
      const body = parse(profileSchema, req.body);
      const name = body.name ?? req.user.name;
      const college = body.college ?? req.user.college;
      await db.run("UPDATE users SET name = ?, college = ? WHERE id = ?", name, college, req.user.id);
      res.json({ user: publicUser({ ...req.user, name, college }) });
    })
  );

  r.post(
    "/change-password",
    auth,
    wrap(async (req, res) => {
      const body = parse(passwordSchema, req.body);
      const row = await db.get("SELECT password_hash FROM users WHERE id = ?", req.user.id);
      if (!(await bcrypt.compare(body.currentPassword, row.password_hash))) {
        throw new HttpError(400, "Your current password is incorrect.");
      }
      await db.run("UPDATE users SET password_hash = ? WHERE id = ?", await bcrypt.hash(body.newPassword, 10), req.user.id);
      res.json({ ok: true });
    })
  );

  /** Permanently deletes the account and everything stored for it (documents, progress). */
  r.delete(
    "/me",
    auth,
    wrap(async (req, res) => {
      await db.run("DELETE FROM users WHERE id = ?", req.user.id);
      res.json({ ok: true });
    })
  );

  return r;
}
