import { readFileSync } from "node:fs";
import { runEngine } from "./run-engine.mjs";
const median = (xs) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const sample = (name) =>
  readFileSync(
    new URL("../examples/" + name + ".tac", import.meta.url),
    "utf8",
  );
function clique(size) {
  const vars = Array.from({ length: size }, (_, i) => "v" + i);
  return [...vars.map((v) => v + "=1"), ...vars.map((v) => "print " + v)].join(
    "\n",
  );
}
const cases = [
  ["reuse", sample("reuse"), 2],
  ["greedy-miss", sample("greedy-miss"), 2],
  ["shortage", sample("shortage"), 2],
  ["dead-write", sample("dead-write"), 2],
  ["fibonacci-sum", sample("fibonacci-sum"), 4],
  ...[4, 8, 16].map((n) => ["clique-" + n, clique(n), n - 1]),
];
console.log(
  "case,V,E,K,greedy_colors,exact_result,exact_assignments,greedy_median_us,exact_median_us," +
    "greedy_result,greedy_source_colors,greedy_source_result,greedy_source_median_us",
);
for (const [name, source, k] of cases) {
  const runs = Array.from({ length: 21 }, () => runEngine(source, k));
  const r = runs[0];
  const us = (method) =>
    (median(runs.map((x) => x[method].ns)) / 1000).toFixed(3);
  console.log(
    [
      name,
      r.names.length,
      r.edges.length,
      k,
      r.greedy.colorCount,
      r.exact.status,
      r.exact.steps,
      us("greedy"),
      us("exact"),
      r.greedy.status,
      r.greedySource.colorCount,
      r.greedySource.status,
      us("greedySource"),
    ].join(","),
  );
}
