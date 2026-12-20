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
import { checkSupabaseHealth } from "./config/supabase";
import { notFound, errorHandler } from "./middleware/error";

import { router as orderRoutes } from "./routes/order";
import { router as productRoutes } from "./routes/product";
import { router as userRoutes } from "./routes/user";
import { router as ecosystemRoutes } from "./routes/ecosystem";
import { handleOtpIdWebhook } from "./controllers/user";

config({ path: path.resolve(__dirname, "../../.env.local") });
config({ path: path.resolve(__dirname, "../../.env") });
config();

const app: Application = express();

if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

connectDB();
app.use(cors());

// Mount OTP.ID webhook BEFORE json() so HMAC-SHA256 signature verification
// runs over the exact unmodified raw request body.
app.post(
  "/api/webhooks/otpid",
  express.raw({ type: "application/json", limit: "1mb" }),
  handleOtpIdWebhook
);

app.use(json({ limit: "2mb" }));

app.use((req: Request, _res: Response, next: NextFunction) => {
  if (req.url === "/api/api" || req.url.startsWith("/api/api/")) {
    req.url = req.url.replace(/^\/api\/api/, "/api");
  }
  next();
});

app.get("/api/health", async (_req: Request, res: Response) => {
  const supabase = await checkSupabaseHealth();
  res.json({
    ok: true,
    supabase,
  });
});

app.use("/api/orders", orderRoutes);
app.use("/api/products", productRoutes);
app.use("/api/users", userRoutes);
app.use("/api/ecosystem", ecosystemRoutes);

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
      `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta http-equiv="refresh" content="3"><title>Pasar Arjawinangun</title><style>body{font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f6f6f6;color:#222}div{background:#fff;border:1px solid #eaeaea;border-top:3px solid #e91e63;border-radius:6px;padding:24px 28px;text-align:center}strong{color:#e91e63}</style></head><body><div><strong>Pasar Arjawinangun</strong><p>Sedang menyiapkan etalase produk...</p></div></body></html>`
    );
});

app.use(notFound);
app.use(errorHandler);

const PORT: number =
  Number(process.env.DEFAULT_APP_PORT) ||
  (process.env.PORT && process.env.PORT !== "8080"
    ? Number(process.env.PORT)
    : 3000);
const ENV: string = process.env.NODE_ENV || "development";

app.listen(PORT, "0.0.0.0", () =>
  console.log(
    ` 📡 Backend server: `.inverse.yellow.bold +
      ` Running in ${ENV} mode on http://0.0.0.0:${PORT}`
  )
);
