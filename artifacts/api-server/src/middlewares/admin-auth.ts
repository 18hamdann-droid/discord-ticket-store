import { type Request, type Response, type NextFunction } from "express";

export function adminAuth(req: Request, res: Response, next: NextFunction): void {
  const adminKey = req.headers["x-admin-key"];
  const expectedKey = process.env.ADMIN_SECRET_KEY;

  if (!expectedKey) {
    res.status(500).json({ error: "Server misconfigured: ADMIN_SECRET_KEY not set" });
    return;
  }

  if (!adminKey || adminKey !== expectedKey) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  next();
}
