import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runEngine as analyze } from "../scripts/run-engine.mjs";
const sample = (name) =>
  readFileSync(
    new URL("../examples/" + name + ".tac", import.meta.url),
    "utf8",
  );
function verify(r, method) {
  const c = r[method].colors;
  assert.equal(c.length, r.names.length);
  for (const n of c) {
    assert.ok(n >= 1);
    if (method === "exact") assert.ok(n <= r.k);
  }
  for (const [a, b] of r.edges) assert.notEqual(c[a], c[b]);
}
test("Greedy misses a fit only with degree-first order at K = 2", () => {
  const r = analyze(sample("greedy-miss"), 2);
  assert.deepEqual(r.sourceOrder, ["e", "a", "c", "d", "b", "f"]);
  assert.deepEqual(r.order, ["a", "b", "c", "d", "e", "f"]);
  for (const [method, count, status] of [
    ["greedySource", 2, "fits"],
    ["greedy", 3, "over"],
    ["exact", 2, "fits"],
  ]) {
    assert.equal(r[method].colorCount, count);
    assert.equal(r[method].status, status);
    assert.equal(r[method].valid, true);
    verify(r, method);
  }
  assert.equal(r.spillCandidate, null);
});
test("source order retains each variable's first definition", () => {
  const r = analyze("# start\nz = 1\na = 2\nz = z + a\nb = z\nreturn b", 2);
  assert.deepEqual(r.sourceOrder, ["z", "a", "b"]);
  assert.deepEqual(r.greedySource.colors, [2, 1, 1]);
  assert.equal(r.greedySource.steps, 3);
  verify(r, "greedySource");
});
test("page 5 matches every liveness row and its single edge", () => {
  const r = analyze(sample("reuse"), 2);
  const expected = [
    [[], ["a"], [], ["a"]],
    [[], ["b"], ["a"], ["a", "b"]],
    [["a", "b"], ["c"], ["a", "b"], ["c"]],
    [["c"], ["d"], ["c"], ["d"]],
    [["d"], [], ["d"], []],
  ];
  assert.deepEqual(
    r.instructions.map((i) => [i.use, i.def, i.in, i.out]),
    expected,
  );
  assert.deepEqual(r.names, ["a", "b", "c", "d"]);
  assert.deepEqual(r.edges, [[0, 1]]);
  verify(r, "greedy");
  verify(r, "exact");
  assert.equal(analyze(sample("reuse"), 1).exact.status, "impossible");
});
test("a heuristic miss is distinct from a proven shortage", () => {
  const r = analyze(sample("greedy-miss"), 2);
  assert.equal(r.greedy.colorCount, 3);
  assert.equal(r.exact.colorCount, 2);
  assert.equal(r.spillCandidate, null);
  verify(r, "greedy");
  verify(r, "exact");
  const s = analyze(sample("shortage"), 2);
  assert.equal(s.exact.status, "impossible");
  assert.equal(s.exact.valid, null);
  assert.ok(s.spillCandidate);
});
test("unused destination cannot clobber a live value", () => {
  const r = analyze(sample("dead-write"), 1);
  assert.deepEqual(r.edges, [[0, 1]]);
  assert.equal(r.exact.status, "impossible");
});
test("read-modify-write, comments, CRLF, constants and operand copies", () => {
  const r = analyze("# start\r\na=-3\r\na=a--2\nb=a\nprint b # end", 1);
  assert.equal(r.instructions[0].line, 2);
  assert.deepEqual(r.instructions[1].in, ["a"]);
  assert.deepEqual(r.edges, []);
  verify(r, "exact");
  assert.equal(analyze("print -7", 1).exact.colorCount, 0);
});
test("diagnostics use original line numbers and enforce bounds", () => {
  for (const [code, k, pattern] of [
    ["x=x+1", 2, /Line 1.*before assignment/],
    ["# hi\n\na = 1 + 2 + 3", 2, /Line 3/],
    ["print = 3", 2, /reserved/],
    ["# empty", 2, /at least one/],
    ["a=1", 0, /1 to 16/],
    ["a=1", 17, /1 to 16/],
    ["a=1\n".repeat(251), 2, /250 instructions/],
  ])
    assert.match(analyze(code, k).error, pattern);
});
test("return uses a variable or a constant and allows trailing comments", () => {
  const r = analyze("s = 0\r\nreturn\ts # result\r\n\r\n# done", 1);
  assert.deepEqual(r.instructions.at(-1), {
    line: 2, text: "return\ts", use: ["s"], def: [], in: ["s"], out: [],
  });
  for (const operand of ["0", "-1"]) {
    const r = analyze(`return ${operand}`, 1);
    assert.deepEqual(r.instructions[0], {
      line: 1, text: `return ${operand}`, use: [], def: [], in: [], out: [],
    });
  }
});
test("return diagnostics identify the original source line", () => {
  for (const [code, pattern] of [
    ["# start\nreturn # missing", /Line 2.*single operand/],
    ["\nreturn x", /Line 2.*'x'.*before assignment/],
    ["a=1\nb=2\nreturn a + b", /Line 3.*single operand/],
    ["\nreturn = 1", /Line 2.*reserved/],
    ["a = return", /Line 1.*reserved/],
    ["return 0\n\n# done\nprint 0", /Line 4.*after 'return'/],
    ["return 0\nreturn 1", /Line 2.*after 'return'/],
  ])
    assert.match(analyze(code, 2).error, pattern);
});
test("Fibonacci sum requires three registers and returns the accumulator", () => {
  const source = sample("fibonacci-sum");
  const r = analyze(source, 4);
  for (const method of ["greedy", "exact"]) {
    assert.equal(r[method].status, "fits");
    assert.equal(r[method].valid, true);
    assert.equal(r[method].colorCount, 3);
    verify(r, method);
  }
  assert.equal(r.spillCandidate, null);
  assert.deepEqual(r.instructions.at(-1), {
    line: 12, text: "return s", use: ["s"], def: [], in: ["s"], out: [],
  });
  const shortage = analyze(source, 2);
  assert.equal(shortage.exact.status, "impossible");
  assert.deepEqual(
    shortage.instructions.find((row) => row.text === "f3 = f2 + f1").in,
    ["f1", "f2", "s"],
  );
});
// Each three-instruction block creates exactly one edge, using the unused-write rule.
function edgeProgram(edges) {
  return edges.map(([a, b]) => a + "=1\n" + b + "=0\nprint " + a).join("\n");
}
test("a search budget produces an inconclusive result without suggesting a spill", () => {
  const edges = [];
  for (let i = 0; i < 16; i++) {
    const n = "g" + String(i).padStart(2, "0");
    for (const [a, b] of [
      ["a", "b"],
      ["b", "c"],
      ["c", "d"],
      ["d", "a"],
    ])
      edges.push([n + a, n + b]);
  }
  edges.push(["za", "zb"], ["zb", "zc"], ["zc", "za"]);
  const r = analyze(edgeProgram(edges), 2);
  assert.equal(r.exact.status, "inconclusive");
  assert.equal(r.exact.steps, 100000);
  assert.equal(r.spillCandidate, null);
});
test("exact solver agrees with independent enumeration on all 64 four-vertex graphs at K=2", () => {
  const names = ["a", "b", "c", "d"],
    pairs = names.flatMap((a, i) => names.slice(i + 1).map((b) => [a, b]));
  for (let mask = 0; mask < 64; mask++) {
    const edges = pairs.filter((_, i) => mask & (1 << i));
    const r = analyze(
      names.map((n) => n + "=0").join("\n") + "\n" + edgeProgram(edges),
      2,
    );
    const matches = Array.from({ length: 16 }, (_, bits) =>
      edges.every(
        ([a, b]) =>
          ((bits >> names.indexOf(a)) & 1) !== ((bits >> names.indexOf(b)) & 1),
      ),
    ).some(Boolean);
    assert.equal(r.edges.length, edges.length);
    for (const [a, b] of edges)
      assert.ok(r.edges.some(([u, v]) => r.names[u] === a && r.names[v] === b));
    assert.equal(r.exact.status === "fits", matches);
    verify(r, "greedy");
    if (matches) verify(r, "exact");
  }
});
