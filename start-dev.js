const fs = require("fs");
const path = require("path");
const { execSync, spawn } = require("child_process");

const rootDir = __dirname;
const backendDir = path.join(rootDir, "backend");
const frontendDir = path.join(rootDir, "frontend", "web");

function run(cmd, cwd = rootDir) {
  execSync(cmd, { cwd, stdio: "inherit", env: process.env });
}

if (!fs.existsSync(path.join(backendDir, "node_modules"))) {
  console.log("[startup] Installing backend dependencies...");
  run("npm install --no-audit --no-fund --prefer-offline", backendDir);
}

const backendDistApp = path.join(backendDir, "dist", "app.js");
if (!fs.existsSync(backendDistApp)) {
  console.log("[startup] Building backend...");
  run("npm run build", backendDir);
}

// Start the HTTP server immediately so port 3000 binds within seconds
process.env.PORT = process.env.DEFAULT_APP_PORT || "3000";
require(backendDistApp);

// If frontend assets are not built yet (e.g. fresh cold start), build in background
const frontendIndex = path.join(frontendDir, "build", "index.html");
if (!fs.existsSync(frontendIndex)) {
  console.log("[startup] Frontend build missing — building in background...");
  const hasFrontendDeps = fs.existsSync(path.join(frontendDir, "node_modules"));
  const cmd = hasFrontendDeps
    ? "npm run build"
    : "npm install --legacy-peer-deps --no-audit --no-fund --prefer-offline && npm run build";
  const child = spawn("sh", ["-c", cmd], {
    cwd: frontendDir,
    stdio: "inherit",
    env: process.env,
  });

  const cleanup = () => {
    if (!child.killed) {
      child.kill("SIGTERM");
    }
  };
  process.on("SIGINT", cleanup);
  process.on("SIGTERM", cleanup);
}
