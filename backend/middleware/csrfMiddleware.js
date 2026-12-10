import crypto from "crypto";
const csrfCookie = "csrfToken";
const cookieOptions = { secure: process.env.NODE_ENV === "production", sameSite: process.env.COOKIE_SAMESITE || (process.env.NODE_ENV === "production" ? "none" : "lax") };
export const issueCsrfToken = (req, res) => { const token = crypto.randomBytes(32).toString("hex"); res.cookie(csrfCookie, token, { ...cookieOptions, httpOnly: false, maxAge: 15 * 60 * 1000 }); res.json({ csrfToken: token }); };
export const csrfProtection = (req, res, next) => { if (["GET", "HEAD", "OPTIONS"].includes(req.method) || (req.path === "/api/users/auth" && req.method === "POST") || req.path === "/api/users/csrf-token") return next(); const cookie = req.cookies?.[csrfCookie]; const header = req.get("x-csrf-token"); if (!cookie || !header || cookie.length !== header.length || !crypto.timingSafeEqual(Buffer.from(cookie), Buffer.from(header))) return res.status(403).json({ message: "CSRF validation failed" }); next(); };
