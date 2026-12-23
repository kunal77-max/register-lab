# Register Lab

**A visual workbench for compiler register allocation.**

Register Lab is a Design and Analysis of Algorithms (DAA) course project that demonstrates how a compiler can assign a limited number of registers to variables in straight-line three-address code (TAC). It traces variable liveness, builds an interference graph, and compares two Greedy vertex orders with a bounded Backtracking search.

<p align="center">
  <img src="docs/images/register-lab-workbench.webp" alt="Register Lab allocation workbench showing TAC input and an interference graph" width="100%">
</p>

<p align="center">
  <strong>C++17 algorithm engine</strong> · <strong>React interface</strong> · <strong>Express API</strong> · <strong>Cytoscape.js graph visualization</strong>
</p>

## Project overview

Register allocation is the compiler task of mapping program variables to a limited set of CPU registers. Two variables that need to hold different live values at the same time cannot share a register.

Register Lab makes this process visible:

1. Enter or select a TAC program.
2. Compute `USE`, `DEF`, `LIVE-IN`, and `LIVE-OUT` sets.
3. Build an interference graph in which adjacent vertices represent variables that cannot share a register.
4. Compare source-order Greedy, degree-first Greedy, and Backtracking.
5. Inspect the graph coloring, register assignments, and edge constraints for a chosen register budget `K`.

This is an educational simulator for a restricted straight-line TAC model, not a production compiler backend.

## Features

- **TAC editor and examples:** load built-in programs, edit the source, and choose the available register budget.
- **Liveness analysis:** display instruction-level `USE`, `DEF`, `IN`, and `OUT` sets.
- **Interference graph:** visualize variables and conflicts using Cytoscape.js.
- **Three allocation strategies:**
  - Greedy in first-definition (source) order.
  - Greedy in descending-degree order, with alphabetical tie-breaking.
  - Bounded Backtracking using degree-first order.
- **Side-by-side comparison:** inspect register counts, feasibility status, and algorithm work.
- **Register mapping:** view assignments and graph edges.
- **Input validation:** receive line-specific diagnostics for invalid TAC and out-of-range register budgets.
- **Benchmarking and tests:** run repeatable benchmarks and regression tests for the engine.

## Architecture

<p align="center">
  <img src="docs/architecture.svg" alt="Register Lab architecture: React and Cytoscape frontend, Express API, C++17 engine, liveness and graph coloring algorithms" width="100%">
</p>

### Component responsibilities

| Component | Responsibility |
|---|---|
| `web/` | React interface, TAC input, liveness trace, algorithm comparison and graph controls. |
| `web/Graph.jsx` | Interference graph visualization using Cytoscape.js. |
| `server.mjs` | Express server, `/api/analyze` endpoint, C++ process invocation and static frontend hosting. |
| `engine/analysis.cpp` | TAC parsing, `USE`/`DEF`, liveness analysis and interference graph construction. |
| `engine/coloring.cpp` | Greedy coloring, bounded Backtracking, coloring validation and timing. |
| `engine/main.cpp` | Command-line interface and JSON output. |
| `scripts/` | Build and run helpers, plus benchmark execution. |
| `examples/` | Small TAC programs designed to demonstrate allocation cases. |
| `tests/` | Automated engine regression tests. |

## Algorithms explained

### 1. Liveness analysis

The engine processes the straight-line instruction sequence backwards. For each instruction:

\[
OUT[i] = IN[i+1]
\]

\[
IN[i] = USE[i] \cup (OUT[i] - DEF[i])
\]

A single reverse pass is sufficient for this project’s straight-line model because each instruction has only the next instruction as its successor.

### 2. Interference graph construction

- Each variable becomes a vertex.
- An undirected edge connects two variables when they must hold distinct live values at the same time.
- For each assignment to destination `x`, the implementation connects `x` to every other variable in that instruction's `LIVE-OUT` set.
- This also accounts for writes to destinations that are never subsequently read.

The resulting graph is the input to the coloring algorithms.

### 3. Greedy coloring

The same smallest-available-color strategy is run with two vertex orders:

- **Source order:** variables are visited by their first definition.
- **Degree-first:** variables are visited by descending graph degree; alphabetical order breaks ties.

Greedy is fast, but its result depends on vertex order. It can use more colors than necessary, even when a valid coloring within the register budget exists.

### 4. Backtracking

Backtracking tries to color vertices in degree-first order while respecting the register budget `K`. It prunes equivalent color names by trying at most one previously unused color at each step.

- `fits`: a valid coloring using at most `K` registers was found.
- `impossible`: the bounded search exhausted all possibilities, proving no coloring exists for this graph and budget.
- `inconclusive`: the search reached its 100,000-assignment budget before proving either outcome.

The solver stops at the first valid assignment; it does not necessarily find a minimum-color solution.

### 5. Spill candidate

When Backtracking proves the graph cannot be colored with `K` registers, the engine reports a highest-degree variable as a first spill candidate (alphabetical tie-break). It does not rewrite the program with loads/stores and does not guarantee a minimum-spill solution.

## Demonstration scenarios

The built-in examples are intended to make the algorithm differences easy to explain in a course presentation.

| Example | What it demonstrates |
|---|---|
| Register reuse | Non-interfering variables can reuse the same register; reducing `K` can demonstrate a shortage. |
| Greedy misses a fit | Source-order Greedy and Backtracking fit in two colors, while degree-first Greedy uses three. |
| Three live values | Three simultaneously live values form a triangle and cannot fit into two registers. |
| Unused write | A destination that is never read can still interfere with a value that remains live. |
| Fibonacci sum | A larger example for inspecting the liveness trace and allocation comparison. |

## Technology stack

- **Algorithm engine:** C++17
- **Frontend:** React 19, Vite 6, JavaScript
- **Graph visualization:** Cytoscape.js
- **Backend:** Node.js, Express 5
- **Testing:** Node.js built-in test runner (`node:test`)
- **Build tooling:** npm scripts and g++

## Getting started

### Prerequisites

- Node.js `>=22.12.0` and npm.
- A C++17 compiler available on `PATH` (for example, MinGW-w64 `g++` on Windows).
- Git, if cloning the repository.

### 1. Clone the repository

```bash
git clone https://github.com/kunal77-max/register-lab.git
cd register-lab
```

### 2. Install dependencies

```bash
npm ci
```

### 3. Build the C++ engine and frontend

```bash
npm run build
```

This compiles the C++17 allocator into `build/` and creates the frontend production bundle in `dist/`.

### 4. Start the application

```bash
npm start
```

Open **http://localhost:3000** in your browser. Keep the terminal open while using the app. Press `Ctrl+C` to stop the server.

If port 3000 is already in use, set the `PORT` environment variable before starting the server.

**Windows PowerShell:**

```powershell
$env:PORT = "3001"
npm start
```

Then open `http://localhost:3001`.

### Windows compiler note

Make sure the folder containing `g++.exe` is on your `PATH`, then open a new terminal and verify:

```powershell
g++ --version
node --version
npm --version
```

If `npm` scripts are blocked by PowerShell execution policy, use the VS Code terminal with **Command Prompt**, or invoke `npm.cmd`.

## Run tests and benchmarks

Run the automated tests:

```bash
npm test
```

The test suite checks liveness results, interference edges, variable re-use, parser diagnostics, Greedy-vs-Backtracking cases, the search budget, and the Backtracking solver against an independent exhaustive oracle for all 64 simple graphs on four labeled vertices at `K = 2`.

Run the benchmark:

```bash
npm run benchmark
```

The benchmark script prints CSV results. To save the output:

```bash
node scripts/benchmark.mjs > my-results.csv
```

The checked-in `benchmark-results.csv` contains a recorded benchmark run. Timing values depend on hardware, compiler, build flags and system load; treat them as measurements from that environment, not universal performance claims.

## Run the C++ engine separately

Build only the native engine:

```bash
npm run engine
```

On Windows, run an example with:

```powershell
build\allocator.exe 2 examples\reuse.tac
```

On macOS or Linux:

```bash
./build/allocator 2 examples/reuse.tac
```

The CLI prints a JSON result containing the liveness trace, graph information, and coloring results.

## TAC input model and current limitations

The engine intentionally supports a small, straight-line subset of three-address code:

```text
a = 10
b = a
c = a + b
b = b - 1
print c
return c
```

- One instruction per line; blank lines and `#` comments are allowed.
- Identifiers are case-sensitive and use ASCII letters, digits and underscores; the first character must be a letter or underscore.
- Operands are previously assigned variables or optionally negative decimal integers.
- Supported statements are assignments, `print operand`, and an optional final `return operand`.
- Assignments support at most one binary operator: `+`, `-`, `*`, or `/`.
- Variables must be assigned before they are read.
- The parser does not evaluate arithmetic expressions.
- Control flow (branches, loops and multiple basic blocks), register classes, machine constraints, and actual machine-code generation are outside the current scope.
- Each variable name maps to one graph vertex across its definitions; this can be more conservative than splitting individual live ranges.
- Input limits: 16 KiB source, 250 instructions, 256 characters per instruction, 100 variables; `K` is from 1 to 16.
- Backtracking has a 100,000-assignment search budget.

## Repository structure

```text
register-lab/
├── engine/
│   ├── analysis.cpp
│   ├── analyzer.hpp
│   ├── coloring.cpp
│   └── main.cpp
├── web/
│   ├── Graph.jsx
│   ├── main.jsx
│   └── style.css
├── scripts/
│   ├── benchmark.mjs
│   ├── build-engine.mjs
│   └── run-engine.mjs
├── examples/
├── tests/
├── docs/
│   ├── architecture.svg
│   └── images/
│       └── register-lab-workbench.webp
├── server.mjs
├── package.json
├── package-lock.json
└── README.md
```

## Learning outcomes

This project demonstrates the practical connection between compiler analysis and graph algorithms:

- Translating program-variable liveness into graph constraints.
- Modeling register assignment as a graph-coloring problem.
- Comparing a fast heuristic with a search-based method.
- Understanding why Greedy results depend on vertex ordering.
- Using test cases and small exhaustive checks to validate algorithm behavior.

## Disclaimer

Register Lab is a student course project and an educational visualization of register allocation concepts. It is not a complete production compiler or a machine-code register allocator.
