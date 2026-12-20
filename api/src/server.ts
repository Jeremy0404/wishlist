import "dotenv/config";
import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import cors from "cors";

import adminRoutes from "./routes/admin.js";
import newsRoutes from "./routes/news.js";
import authRoutes from "./routes/auth.js";
import familyRoutes from "./routes/family.js";
import wishlistRoutes from "./routes/wishlist.js";
import { logger } from "./logging/logger.js";
import { pinoHttp } from "pino-http";
import { notFoundHandler } from "./middleware/not-found.js";
import { errorHandler } from "./middleware/error-handler.js";
import { UPLOADS_ROUTE, uploadsDir } from "./uploads.js";
import { trustProxyHops } from "./middleware/trust-proxy.js";

const app = express();
app.use(helmet());
app.use(express.json());
app.use(cookieParser());

app.use(
  pinoHttp({
    logger,
    genReqId: (req) => {
      const hdr =
        (req.headers["x-request-id"] as string) ||
        (req.headers["x-correlation-id"] as string);
      if (hdr) return hdr;

      return crypto.randomUUID();
    },
    customProps: (req, _res) => {
      const userId = (req as express.Request).user?.id;
      return {
        route: req.method + " " + req.url,
        userId,
      };
    },
    customLogLevel: (_req, res, err) => {
      if (err || res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    },
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url,
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);

app.use(
  cors({
    // Production serves the SPA and the API from one origin (nginx maps /api/),
    // so this only matters when the Vite dev server calls the API directly.
    origin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
    credentials: true,
  }),
);

// A hop count, never `true`: see middleware/trust-proxy.ts.
app.set("trust proxy", trustProxyHops());

app.get("/health", (_req, res) => res.json({ ok: true }));

app.use(
  UPLOADS_ROUTE,
  express.static(uploadsDir(), {
    index: false,
    dotfiles: "ignore",
    immutable: true,
    maxAge: "1y",
    setHeaders: (res) =>
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin"),
  }),
);

app.use("/auth", authRoutes);
app.use("/families", familyRoutes);

app.use("/wishlists", wishlistRoutes);
app.use("/admin", adminRoutes);
app.use("/news", newsRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

const port = process.env.PORT ?? 3000;
app.listen(port, () => logger.info(`API on :${port}`));
