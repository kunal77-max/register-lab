import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import Graph, { paint } from "./Graph";
import reuse from "../examples/reuse.tac?raw";
import miss from "../examples/greedy-miss.tac?raw";
import shortage from "../examples/shortage.tac?raw";
import dead from "../examples/dead-write.tac?raw";
import fibonacci from "../examples/fibonacci-sum.tac?raw";
import "./style.css";

const samples = [
  ["Register reuse", reuse],
  ["Greedy misses a fit", miss],
  ["Three live values", shortage],
  ["Unused write", dead],
  ["Fibonacci sum", fibonacci, 4],
];
const statusText = {
  fits: "Fits budget",
  over: "Over budget",
  impossible: "Proven impossible",
  inconclusive: "Search limit reached",
};
const methods = [
  ["greedySource", "Greedy (source order)"],
  ["greedy", "Greedy (degree-first)"],
  ["exact", "Backtracking"],
];
function setText(names) {
  return names.length ? "{" + names.join(", ") + "}" : "∅";
}
function Results({ data }) {
  const [method, setMethod] = useState("exact");
  const selected = data[method],
    colors = selected.colors;
  const order = method === "greedySource" ? data.sourceOrder : data.order;
  const feasible = methods.some(([key]) => data[key].status === "fits");
  const outcome = feasible
    ? "Allocation fits"
    : data.exact.status === "impossible"
      ? "Register shortage"
      : "Feasibility unresolved";
  return (
    <>
      <section className="panel graph-panel">
        <div className="panel-head">
          <h2>Interference graph</h2>
          <select
            aria-label="Graph coloring algorithm"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
          >
            {methods.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="graph-meta">
          {data.names.length} variables <span>·</span> {data.edges.length}{" "}
          interference edges
        </div>
        <Graph data={data} colors={colors} />
        <div className="legend">
          {Array.from(new Set(colors))
            .sort((a, b) => a - b)
            .map((n) => (
              <span key={n}>
                <i style={{ background: paint(n) }} />R{n}
              </span>
            ))}
          {!colors.length &&
            (data.names.length
              ? "Uncolored · " + statusText[selected.status]
              : "No registers used")}
        </div>
        <div className="note wrap">
          Vertex order · <code>{order.join(" → ") || "∅"}</code>
        </div>
        <details>
          <summary>Assignments and edges</summary>
          <div className="mapping">
            {data.names.map((n, i) => (
              <code key={n}>
                {n} → {colors[i] ? "R" + colors[i] : "—"}
              </code>
            ))}
          </div>
          <p className="wrap">
            Edges ·{" "}
            {data.edges
              .map(([a, b]) => data.names[a] + "–" + data.names[b])
              .join(", ") || "∅"}
          </p>
        </details>
      </section>
      <section className="panel compare">
        <div className="panel-head">
          <h2>Algorithm comparison</h2>
          <strong className={feasible ? "status" : "status amber"}>
            {outcome}
          </strong>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Algorithm",
                  "Result",
                  "Colors",
                  "Valid coloring",
                  "Assignments tried",
                  "Time (µs)",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {methods.map(([key, name]) => {
                const r = data[key];
                return (
                  <tr key={key} aria-current={key === method ? "true" : undefined}>
                    <th scope="row">{name}</th>
                    <td>{statusText[r.status]}</td>
                    <td>{r.colorCount ?? "—"}</td>
                    <td>{r.valid === null ? "—" : r.valid ? "Yes" : "No"}</td>
                    <td>{r.steps}</td>
                    <td>{(r.ns / 1000).toFixed(2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {data.spillCandidate && (
          <p className="notice">
            <b>First spill candidate · {data.spillCandidate}</b>
            <br />
            This variable has the highest degree. Moving it to memory is a
            candidate for the next allocation attempt. More spills may be
            needed.
          </p>
        )}
        {data.greedy.status === "over" &&
          data.greedySource.status === "over" &&
          data.exact.status === "fits" && (
            <p className="notice green">
              <b>Backtracking found a fit.</b> Changing an earlier color lets this
              program use {data.exact.colorCount} registers.
            </p>
          )}
        {data.exact.status === "inconclusive" && (
          <p className="notice">
            Backtracking reached its 100,000-assignment limit.{" "}
            {feasible
              ? "Greedy independently found a valid allocation within budget."
              : "This search result cannot establish a shortage."}
          </p>
        )}
      </section>
      <section className="panel live">
        <div className="panel-head">
          <h2>Liveness trace</h2>
          <span className="muted">{data.instructions.length} instructions</span>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Line",
                  "Instruction",
                  "USE",
                  "DEF",
                  "LIVE-IN",
                  "LIVE-OUT",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.instructions.map((r) => (
                <tr key={r.line}>
                  <td>{r.line}</td>
                  <td>
                    <code>{r.text}</code>
                  </td>
                  {["use", "def", "in", "out"].map((key) => (
                    <td key={key}>
                      <code>{setText(r[key])}</code>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
function App() {
  const [code, setCode] = useState(reuse.trimEnd()),
    [k, setK] = useState(2);
  const [sample, setSample] = useState("0"),
    [data, setData] = useState(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const request = useRef(0);
  async function run(source, limit) {
    const id = ++request.current;
    setBusy(true);
    setError("");
    setData(null);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: source, k: limit }),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "Analysis failed.");
      if (id === request.current) setData(result);
    } catch (e) {
      if (id === request.current) setError(e.message);
    } finally {
      if (id === request.current) setBusy(false);
    }
  }
  useEffect(() => {
    run(reuse.trimEnd(), 2);
  }, []);
  function invalidate() {
    ++request.current;
    setData(null);
    setError("");
    setBusy(false);
  }
  function load(index) {
    const [, program, budget = 2] = samples[Number(index)];
    const source = program.trimEnd();
    setSample(index);
    setCode(source);
    setK(budget);
    run(source, budget);
  }
  return (
    <>
      <header>
        <div className="bar">
          <b className="brand">
            <i className="logo" aria-hidden="true">
              <i />
              <i />
              <i />
            </i>
            Register Lab
          </b>
          <span>Design &amp; Analysis of Algorithms</span>
        </div>
      </header>
      <main>
        <h1>Allocation workbench</h1>
        <p className="intro">
          Trace live variables and compare two Greedy vertex orders with Backtracking.
        </p>
        <div className="layout">
          <section className="panel source">
            <div className="panel-head">
              <h2>Program input</h2>
              <span className="muted">TAC</span>
            </div>
            <div className="inputs">
              <label htmlFor="examples">Example program</label>
              <select
                id="examples"
                value={sample}
                onChange={(e) => load(e.target.value)}
              >
                {sample === "" && <option value="">Custom program</option>}
                {samples.map(([name], i) => (
                  <option value={i} key={name}>
                    {name}
                  </option>
                ))}
              </select>
              <label htmlFor="code">Source code</label>
              <textarea
                spellCheck={false}
                id="code"
                value={code}
                onChange={(e) => {
                  invalidate();
                  setCode(e.target.value);
                  setSample("");
                }}
              />
              <div className="actions">
                <label htmlFor="k">
                  Register budget <i>K</i>
                </label>
                <select
                  id="k"
                  value={k}
                  onChange={(e) => {
                    invalidate();
                    setK(Number(e.target.value));
                  }}
                >
                  {Array.from({ length: 16 }, (_, i) => (
                    <option key={i}>{i + 1}</option>
                  ))}
                </select>
                <button
                  className="run"
                  disabled={busy}
                  onClick={() => run(code, k)}
                >
                  {busy ? "Analyzing…" : "Run analysis →"}
                </button>
              </div>
              {error && (
                <p role="alert" className="notice">
                  {error}
                </p>
              )}
            </div>
          </section>
          {data ? (
            <Results data={data} />
          ) : (
            <section aria-live="polite" className="panel pending">
              <h2>Analysis results</h2>
              <p>
                {busy
                  ? "Analyzing program…"
                  : error
                    ? "Correct the input and run again."
                    : "Run analysis to view the updated graph and liveness trace."}
              </p>
            </section>
          )}
        </div>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
