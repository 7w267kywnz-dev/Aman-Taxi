import crypto from "crypto";
import { Request, Response, NextFunction } from "express";

export const ADMIN_SESSION_COOKIE = "rihla_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24;

export interface AdminSessionPayload {
  email: string;
  username?: string;
  name?: string;
  role: "super_admin" | "support_agent" | "finance_manager";
  allowedSections?: string[];
  exp: number;
}

function getSessionSecret(): string {
  return process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_API_KEY || "";
}

function signData(data: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(data).digest("base64url");
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return salt + ":" + derived;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function createAdminSessionToken(email: string): string {
  const secret = getSessionSecret();
  if (!secret) throw new Error("ADMIN_SESSION_SECRET or ADMIN_API_KEY is not configured");
  const payload: AdminSessionPayload = {
    email,
    role: "super_admin",
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signData(encoded, secret);
  return encoded + "." + sig;
}

export function verifyAdminSessionToken(token: string): AdminSessionPayload | null {
  const secret = getSessionSecret();
  if (!secret) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = signData(encoded, secret);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as AdminSessionPayload;
    if (!payload.email || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    result[key] = decodeURIComponent(value);
  }
  return result;
}

export function getAdminSession(req: Request): AdminSessionPayload | null {
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[ADMIN_SESSION_COOKIE];
  if (cookieToken) {
    const session = verifyAdminSessionToken(cookieToken);
    if (session) return session;
  }
  const authHeader = req.headers.authorization;
  const adminKey = process.env.ADMIN_API_KEY;
  if (authHeader && authHeader.startsWith("Bearer ") && adminKey && authHeader.slice(7).trim() === adminKey) {
    return {
      email: process.env.ADMIN_EMAIL || "admin@rihla.local",
      role: "super_admin",
      exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
    };
  }
  return null;
}

export function adminAuth(req: Request, res: Response, next: NextFunction) {
  if (!getSessionSecret()) {
    return res.status(500).json({ error: "ADMIN_SESSION_SECRET is not configured" });
  }
  const session = getAdminSession(req);
  if (!session) return res.status(401).json({ error: "Unauthorized" });
  (req as Request & { adminUser?: AdminSessionPayload }).adminUser = session;
  return next();
}
export function requireStaffSection(section: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const session = getAdminSession(req);
    if (!session) {
      return res.status(401).json({ error: "غير مصرح بالدخول" });
    }
    if (session.role === "super_admin") {
      return next();
    }
    const allowed = Array.isArray(session.allowedSections) ? session.allowedSections : [];
    if (!allowed.includes(section)) {
      return res.status(403).json({ error: "ليس لديك صلاحية لهذا القسم" });
    }
    return next();
  };
}