import express from "express";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
const local = (path) => fileURLToPath(new URL(path, import.meta.url));
const executable = local(
  process.platform === "win32" ? "./build/allocator.exe" : "./build/allocator",
);
if (!existsSync(executable) || !existsSync(local("./dist/index.html"))) {
  console.error("Run npm run build before starting the application.");
  process.exit(1);
}
const app = express();
app.use(express.json({ limit: "64kb" }));
app.post("/api/analyze", (req, res) => {
  const { code, k } = req.body ?? {};
  if (
    typeof code !== "string" ||
    Buffer.byteLength(code) > 16384 ||
    !Number.isInteger(k) ||
    k < 1 ||
    k > 16
  )
    return res
      .status(400)
      .json({
        error: "Supply TAC up to 16 KiB and an integer K from 1 to 16.",
      });
  const worker = spawn(executable, [String(k)], {
    stdio: ["pipe", "pipe", "ignore"],
    windowsHide: true,
  });
  let output = "";
  const timer = setTimeout(() => worker.kill(), 8000);
  worker.stdout.setEncoding("utf8").on("data", (chunk) => {
    output += chunk;
  });
  worker.on("error", () => {
    clearTimeout(timer);
    if (!res.headersSent)
      res.status(500).json({ error: "Could not start the C++ engine." });
  });
  worker.on("close", (status) => {
    clearTimeout(timer);
    if (res.headersSent || res.destroyed) return;
    try {
      const result = JSON.parse(output);
      res.status(status === 0 ? 200 : 400).json(result);
    } catch {
      res
        .status(503)
        .json({
          error: "The analysis did not complete. Try a smaller program.",
        });
    }
  });
  res.on("close", () => {
    if (!res.writableEnded) worker.kill();
  });
  worker.stdin.on("error", () => {}); // Exit may close the input pipe.
  worker.stdin.end(code);
});
app.use(express.static(local("./dist")));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  res.status(err.status || 500).json({ error: "Could not read the request." });
});
const port = Number(process.env.PORT || 3000);
app.listen(port, "127.0.0.1", () =>
  console.log("Register Lab is running at http://localhost:" + port),
);
