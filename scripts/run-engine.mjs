import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const engine = fileURLToPath(
  new URL(
    process.platform === "win32"
      ? "../build/allocator.exe"
      : "../build/allocator",
    import.meta.url,
  ),
);
export function runEngine(source, k) {
  const r = spawnSync(engine, [String(k)], {
    input: source,
    encoding: "utf8",
    maxBuffer: 4 * 1024 * 1024,
  });
  if (r.error) throw r.error;
  return JSON.parse(r.stdout);
}
