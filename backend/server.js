import express from "express";
import dotenv from "dotenv";
import { errorHandler, notFound } from "./middleware/errorMiddleware.js";
import connectDB from "./config/db.js";
import ensureSingleAdmin from "./config/bootstrapAdmin.js";
import cookieParser from "cookie-parser";
import examRoutes from "./routes/examRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import resultRoutes from "./routes/resultRoutes.js";
import path from "path";
import cors from "cors";
import helmet from "helmet";
import { csrfProtection, issueCsrfToken } from "./middleware/csrfMiddleware.js";
import { sensitiveLimiter } from "./middleware/rateLimiters.js";
dotenv.config({ path: process.env.DOTENV_CONFIG_PATH || "backend/.env" });
const app = express();
app.disable("x-powered-by");
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);
app.use(helmet({ contentSecurityPolicy: process.env.NODE_ENV === "production" ? undefined : false, crossOriginEmbedderPolicy: false }));
const port = process.env.PORT || 5000;
let initializationPromise;

// to parse req body
// Proctoring events may contain occasional JPEG evidence snapshots; no recording is accepted.
app.use(express.json({ limit: "5mb" }));
const configuredOrigins = (process.env.CORS_ORIGINS || "http://localhost:3000,http://localhost:5000,http://localhost:5001").split(",").map((origin) => origin.trim()).filter(Boolean);
app.use(
  cors({
    origin: (origin, callback) => callback(null, !origin || configuredOrigins.includes(origin) ? origin || true : false),
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization", "X-CSRF-Token"],
  })
);
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.get("/api/users/csrf-token", issueCsrfToken);
app.use(csrfProtection);
app.use("/api/users", sensitiveLimiter);

// Routes
app.use("/api/users", userRoutes);
app.use("/api/users", examRoutes);
app.use("/api/users", resultRoutes);

// Keep unknown API requests JSON even when this server also serves the SPA.
app.use("/api", (req, res) => res.status(404).json({ message: "API endpoint not found" }));

// we we are deploying this in production
// make frontend build then
if (process.env.NODE_ENV === "production") {
  const __dirname = path.resolve();
  // we making front build folder static to serve from this app
  app.use(express.static(path.join(__dirname, "frontend", "build")));

  // if we get an routes that are not define by us we show then index html file
  // every enpoint that is not api/users go to this index file
  app.get("*", (req, res) =>
    res.sendFile(path.resolve(__dirname, "frontend", "build", "index.html"))
  );
} else {
  app.get("/", (req, res) => {
    res.send("<h1>server is running </h1>");
  });
}

// Error handling middleware - must be after all routes
app.use(notFound);
app.use(errorHandler);

// Server
export const initializeApp = async () => {
  if (!initializationPromise) {
    initializationPromise = connectDB().then(ensureSingleAdmin).catch((error) => {
      initializationPromise = undefined;
      throw error;
    });
  }
  return initializationPromise;
};

export default app;

initializeApp()
  .then(() => app.listen(port, () => console.log(`server is running on http://localhost:${port}`)))
  .catch((error) => {
    console.error(error.message);
    process.exit(1);
  });

// Todos:
// -**POST /api/users**- Register a users
// -**POST /api/users/auth**- Authenticate a user and get token
// -**POST /api/users/logout**- logou user and clear cookie
// -**GET /api/users/profile**- Get user Profile
// -**PUT /api/users/profile**- Update user Profile
