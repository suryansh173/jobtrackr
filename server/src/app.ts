import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import type { DB } from "./db.js";
import { matchResume } from "./match.js";

const STATUSES = ["wishlist", "applied", "interview", "offer", "rejected"] as const;

const credentials = z.object({
  email: z.string().email().max(200).transform((s) => s.toLowerCase()),
  password: z.string().min(8).max(100),
});
const appInput = z.object({
  company: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(120),
  status: z.enum(STATUSES).default("wishlist"),
  jobDescription: z.string().max(20000).default(""),
  notes: z.string().max(5000).default(""),
});

interface AuthedRequest extends Request {
  userId?: number;
}

const toApp = (r: any) => ({
  id: r.id,
  company: r.company,
  title: r.title,
  status: r.status,
  jobDescription: r.job_description,
  notes: r.notes,
  matchScore: r.match_score,
  createdAt: r.created_at,
});

export function createApp(db: DB, jwtSecret = process.env.JWT_SECRET ?? "dev-secret-change-me") {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "200kb" }));

  const sign = (id: number) => jwt.sign({ sub: id }, jwtSecret, { expiresIn: "7d" });

  const auth = (req: AuthedRequest, res: Response, next: NextFunction) => {
    const token = req.headers.authorization?.replace(/^Bearer /, "");
    if (!token) return res.status(401).json({ error: "Missing token" });
    try {
      const payload = jwt.verify(token, jwtSecret) as unknown as { sub: number };
      req.userId = payload.sub;
      next();
    } catch {
      res.status(401).json({ error: "Invalid or expired token" });
    }
  };

  const resumeOf = (userId: number): string =>
    (db.prepare("SELECT resume FROM users WHERE id = ?").get(userId) as { resume: string }).resume;

  const scoreFor = (userId: number, jd: string): number | null => {
    const resume = resumeOf(userId);
    return resume && jd ? matchResume(resume, jd).score : null;
  };

  // ---------- auth ----------
  app.post("/api/auth/register", (req, res) => {
    const p = credentials.safeParse(req.body);
    if (!p.success) return res.status(400).json({ error: p.error.issues[0].message });
    const { email, password } = p.data;
    if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email))
      return res.status(409).json({ error: "Email already registered" });
    const hash = bcrypt.hashSync(password, 10);
    const info = db.prepare("INSERT INTO users (email, password_hash) VALUES (?, ?)").run(email, hash);
    res.status(201).json({ token: sign(Number(info.lastInsertRowid)), email });
  });

  app.post("/api/auth/login", (req, res) => {
    const p = credentials.safeParse(req.body);
    if (!p.success) return res.status(400).json({ error: p.error.issues[0].message });
    const user = db.prepare("SELECT * FROM users WHERE email = ?").get(p.data.email) as any;
    if (!user || !bcrypt.compareSync(p.data.password, user.password_hash))
      return res.status(401).json({ error: "Wrong email or password" });
    res.json({ token: sign(user.id), email: user.email });
  });

  // ---------- resume ----------
  app.get("/api/resume", auth, (req: AuthedRequest, res) => {
    res.json({ resume: resumeOf(req.userId!) });
  });

  app.put("/api/resume", auth, (req: AuthedRequest, res) => {
    const p = z.object({ resume: z.string().max(30000) }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ error: "Invalid resume" });
    db.prepare("UPDATE users SET resume = ? WHERE id = ?").run(p.data.resume, req.userId);
    // recompute scores for existing applications
    const rows = db.prepare("SELECT id, job_description FROM applications WHERE user_id = ?").all(req.userId) as any[];
    const upd = db.prepare("UPDATE applications SET match_score = ? WHERE id = ?");
    for (const r of rows) upd.run(p.data.resume && r.job_description ? matchResume(p.data.resume, r.job_description).score : null, r.id);
    res.json({ resume: p.data.resume });
  });

  // ---------- applications ----------
  app.get("/api/applications", auth, (req: AuthedRequest, res) => {
    const rows = db.prepare("SELECT * FROM applications WHERE user_id = ? ORDER BY id DESC").all(req.userId);
    res.json(rows.map(toApp));
  });

  app.post("/api/applications", auth, (req: AuthedRequest, res) => {
    const p = appInput.safeParse(req.body);
    if (!p.success) return res.status(400).json({ error: p.error.issues[0].message });
    const d = p.data;
    const info = db
      .prepare(
        "INSERT INTO applications (user_id, company, title, status, job_description, notes, match_score) VALUES (?,?,?,?,?,?,?)"
      )
      .run(req.userId, d.company, d.title, d.status, d.jobDescription, d.notes, scoreFor(req.userId!, d.jobDescription));
    const row = db.prepare("SELECT * FROM applications WHERE id = ?").get(info.lastInsertRowid);
    res.status(201).json(toApp(row));
  });

  app.put("/api/applications/:id", auth, (req: AuthedRequest, res) => {
    const p = appInput.safeParse(req.body);
    if (!p.success) return res.status(400).json({ error: p.error.issues[0].message });
    const d = p.data;
    const info = db
      .prepare(
        "UPDATE applications SET company=?, title=?, status=?, job_description=?, notes=?, match_score=? WHERE id=? AND user_id=?"
      )
      .run(d.company, d.title, d.status, d.jobDescription, d.notes, scoreFor(req.userId!, d.jobDescription), req.params.id, req.userId);
    if (!info.changes) return res.status(404).json({ error: "Not found" });
    res.json(toApp(db.prepare("SELECT * FROM applications WHERE id = ?").get(req.params.id)));
  });

  app.delete("/api/applications/:id", auth, (req: AuthedRequest, res) => {
    const info = db.prepare("DELETE FROM applications WHERE id=? AND user_id=?").run(req.params.id, req.userId);
    if (!info.changes) return res.status(404).json({ error: "Not found" });
    res.status(204).end();
  });

  // ---------- on-demand match (uses saved resume) ----------
  app.post("/api/match", auth, (req: AuthedRequest, res) => {
    const p = z.object({ jobDescription: z.string().min(1).max(20000) }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ error: "jobDescription required" });
    const resume = resumeOf(req.userId!);
    if (!resume) return res.status(400).json({ error: "Save your resume first" });
    res.json(matchResume(resume, p.data.jobDescription));
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
