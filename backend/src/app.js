
import compression from "compression";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { env, isProd } from "./config/env.js";
import { errorHandler, notFound } from "./middleware/error.js";
import { uploadDir } from "./middleware/upload.js";
import routes from "./routes/index.js";

const app = express();

const frontendDist = fileURLToPath(
  new URL("../../frontend/dist/", import.meta.url)
);

app.disable("x-powered-by");
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

app.use(
  cors({
    origin: (origin, cb) =>
      cb(null, !origin || env.clientUrls.includes(origin)),
  })
);

app.use(compression());
app.use(express.json({ limit: "1mb" }));

if (!isProd) app.use(morgan("dev"));

// Uploaded product images and reels
app.use("/uploads", express.static(uploadDir, { maxAge: "7d" }));

// Backend API
app.use("/api", routes);

// Serve React production build
app.use(express.static(frontendDist));

// React Router fallback
app.get("*", (req, res, next) => {
  if (req.path === "/api" || req.path.startsWith("/api/")) {
    return next();
  }

  res.sendFile(path.join(frontendDist, "index.html"), (err) => {
    if (err) next(err);
  });
});

app.use(notFound);
app.use(errorHandler);

export default app;
