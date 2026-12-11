import app, { initializeApp } from "../backend/server.js";

export default async function handler(req, res) {
  try {
    await initializeApp();
    return app(req, res);
  } catch (error) {
    console.error("API initialization failed:", error.message);
    return res.status(503).json({ message: "Service temporarily unavailable" });
  }
}
