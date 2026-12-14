import express, {
  json,
  Application,
  Request,
  Response,
  NextFunction,
} from "express";
import path from "path";
import fs from "fs";
import cors from "cors";
import "colors";
import { config } from "dotenv";
import morgan from "morgan";

import { connectDB } from "./config/db";
import { notFound, errorHandler } from "./middleware/error";

import { router as orderRoutes } from "./routes/order";
import { router as productRoutes } from "./routes/product";
import { router as userRoutes } from "./routes/user";

config();

const app: Application = express();

if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

connectDB();
app.use(cors());
app.use(json());

app.use("/api/orders", orderRoutes);
app.use("/api/products", productRoutes);
app.use("/api/users", userRoutes);

// Serve built React frontend in single-process AI Studio environment
const frontendBuildPath = path.resolve(__dirname, "../../frontend/web/build");
const frontendIndexPath = path.join(frontendBuildPath, "index.html");
app.use(express.static(frontendBuildPath));

app.get("*", (req: Request, res: Response, next: NextFunction) => {
  if (req.path.startsWith("/api")) {
    return next();
  }
  if (fs.existsSync(frontendIndexPath)) {
    return res.sendFile(frontendIndexPath);
  }
  return res
    .status(200)
    .type("html")
    .send(
      `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta http-equiv="refresh" content="3"><title>Pasar Arjawinangun</title><style>body{font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f6f6f6;color:#222}div{background:#fff;border:1px solid #eaeaea;border-top:3px solid #ee4d2d;border-radius:6px;padding:24px 28px;text-align:center}strong{color:#ee4d2d}</style></head><body><div><strong>Pasar Arjawinangun</strong><p>Sedang menyiapkan etalase produk...</p></div></body></html>`
    );
});

// Graceful route-level fallback if Mongoose throws when MongoDB is offline
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  if (
    err?.name === "MongooseError" ||
    err?.name === "MongoNetworkError" ||
    err?.message?.includes("buffering timed out")
  ) {
    console.warn("[AI Studio] Database offline — returning mock empty response");
    if (req.method === "GET") {
      const expectsArray =
        req.path.endsWith("s") ||
        req.path.endsWith("s/") ||
        req.path.includes("search") ||
        req.path.endsWith("/all");
      return res.json(expectsArray ? [] : {});
    }
    return res
      .status(503)
      .json({ error: "Service temporarily unavailable (database offline)" });
  }
  next(err);
});

app.use(notFound);
app.use(errorHandler);

const PORT: number =
  Number(process.env.DEFAULT_APP_PORT) ||
  (process.env.PORT && process.env.PORT !== "8080"
    ? Number(process.env.PORT)
    : 3000);
const ENV: string | number = process.env.NODE_ENV || "development";

app.listen(PORT, "0.0.0.0", () =>
  console.log(
    ` 📡 Backend server: `.inverse.yellow.bold +
      ` Running in ${ENV} mode on http://0.0.0.0:${PORT}`
  )
);
