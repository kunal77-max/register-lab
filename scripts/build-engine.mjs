import { mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("..", import.meta.url)));
mkdirSync("build", { recursive: true });
const executable =
  process.platform === "win32" ? "build/allocator.exe" : "build/allocator";
const compile = spawnSync(
  process.env.CXX || "g++",
  [
    "-std=c++17",
    "-O2",
    "-Wall",
    "-Wextra",
    "-pedantic",
    "engine/main.cpp",
    "engine/analysis.cpp",
    "engine/coloring.cpp",
    "-o",
    executable,
  ],
  { stdio: "inherit" },
);
if (compile.error)
  console.error(
    "Install a C++17 compiler and make g++ available on PATH.",
    compile.error.message,
  );
process.exitCode = compile.status ?? 1;
