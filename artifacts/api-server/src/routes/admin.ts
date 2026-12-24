import { Router, Request, Response } from "express";
import {
  ADMIN_SESSION_COOKIE,
  adminAuth,
  createAdminSessionToken,
  getAdminSession,
  hashPassword,
  verifyPassword,
} from "../middlewares/adminAuth";

const router: Router = Router();

function verifyAdminCredentials(email: string, password: string): boolean {
  const expectedEmail = (process.env.ADMIN_EMAIL || "admin@rihla.local").toLowerCase().trim();
  if (email.toLowerCase().trim() !== expectedEmail) return false;
  if (process.env.ADMIN_PASSWORD_HASH) {
    return verifyPassword(password, process.env.ADMIN_PASSWORD_HASH);
  }
  const plainPassword = process.env.ADMIN_PASSWORD;
  if (!plainPassword) return false;
  return verifyPassword(password, hashPassword(plainPassword));
}

router.post("/admin/auth/login", (req: Request, res: Response) => {
  const { email, password } = (req.body || {}) as { email?: string; password?: string };
  if (!email || !password) {
    return res.status(400).json({ error: "البريد الإلكتروني وكلمة المرور مطلوبان" });
  }
  if (!verifyAdminCredentials(email, password)) {
    return res.status(401).json({ error: "بيانات الدخول غير صحيحة" });
  }
  const token = createAdminSessionToken(email.toLowerCase().trim());
  res.cookie(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 24 * 60 * 60 * 1000,
  });
  return res.json({ ok: true, user: { email: email.toLowerCase().trim(), role: "super_admin" } });
});

router.post("/admin/auth/logout", (_req: Request, res: Response) => {
  res.clearCookie(ADMIN_SESSION_COOKIE, { httpOnly: true, sameSite: "lax", path: "/" });
  return res.json({ ok: true });
});

router.get("/admin/auth/me", (req: Request, res: Response) => {
  const session = getAdminSession(req);
  if (!session) return res.status(401).json({ error: "Unauthorized" });
  return res.json({ ok: true, user: { email: session.email, role: session.role } });
});
router.post("/staff/login", async (req: Request, res: Response) => {
  const { username, password } = (req.body || {}) as { username?: string; password?: string };
  if (!username || !password) {
    return res.status(400).json({ error: "اسم المستخدم وكلمة المرور مطلوبان" });
  }
  // اربطها بجدول admin_staff من قاعدة البيانات وتحقّق بـ verifyPassword
  return res.status(501).json({ error: "اربط التحقق بجدول admin_staff" });
});
router.use("/admin", adminAuth);

router.get("/admin/ping", (_req: Request, res: Response) => {
  res.json({ ok: true, service: "admin" });
});

export default router;
