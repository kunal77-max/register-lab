# Register Lab

A DAA course project that assigns a limited number of registers to straight-line three-address code (TAC). C++17 parses the program, computes liveness, builds the interference graph and runs both coloring algorithms. Express invokes the engine and serves the React application built by Vite. Cytoscape.js draws the graph.

## Run on Windows in VS Code

1. Extract the entire ZIP. In VS Code, open the **RegisterLab** folder containing `package.json`.
2. Install Node.js with npm (Node 22 or 24) and a C++17 compiler such as MinGW-w64 g++. Make sure the directory containing `g++.exe` is on PATH. Open a fresh **Command Prompt** terminal in VS Code after changing PATH.
3. Check the tools, then build and launch the app from that folder.

```bat
node --version
npm --version
g++ --version
npm ci
npm run build
npm start
```

Open **http://localhost:3000**. Keep the terminal open. Press Ctrl+C to stop the server. The first dependency install needs internet access. After installation and build, the application runs locally. On later launches use `npm start`. Run `npm run build` again after editing the C++ or frontend source.

If PowerShell blocks npm scripts, use the VS Code terminal dropdown to open **Command Prompt**, or use `npm.cmd` in place of `npm`. If port 3000 is busy, enter `set PORT=3001` in Command Prompt before `npm start` and open the printed URL. On macOS or Linux, the build and start commands are the same. Set CXX to a C++17 compiler executable if it has a different name.

## First demonstration

Choose an example in the input panel. **Fibonacci sum** loads and runs at K = 4. The other examples load and run at K = 2. After editing the source or budget, click **Run analysis**. The comparison table shows all three results. Switch the graph's coloring selector to see each vertex order and open **Assignments and edges** to inspect the register mapping.

| Example at K = 2 | What to demonstrate |
| --- | --- |
| Register reuse | The only edge is a–b. Variables c and d can both reuse R1. Change K to 1 to demonstrate a proven shortage. |
| Greedy misses a fit | Source-order Greedy and Backtracking fit in 2 colors. Degree-first Greedy uses 3. |
| Three live values | a, b and c are all live after line 3 and form a triangle. Two registers cannot accommodate that triangle. Try K = 3. |
| Unused write | t is never read, but writing t must preserve a. The graph includes a–t. |

## Input and allocation model

Use one instruction per line. Blank lines and comments beginning with `#` are allowed. Identifiers are case-sensitive ASCII letters, digits and underscores, starting with a letter or underscore. The keywords `print` and `return` are reserved. An operand is a previously assigned variable or an optionally negative decimal integer. A program may end with `return operand`, followed by blank lines or comments. Supported forms include

```text
a = 10
b = a
c = a + b
b = b - 1
print c
return c
```

Binary operators are +, -, * and /. Each assignment accepts at most one binary operator. The engine analyzes operand use without evaluating arithmetic. Every variable must be assigned before use. Values die at program exit. Each variable name gets one graph vertex across all its definitions. This conservative choice can introduce extra constraints compared with splitting individual live ranges. All destinations, including unused ones, must be written. Destinations may reuse a source register after its last read. Maximum input is 16 KiB, 250 instructions, 256 bytes per instruction and 100 distinct variables. K ranges from 1 to 16.

## How the algorithms work

1. **Liveness.** Walk backward once. OUT is the next instruction's IN. Compute IN = USE ∪ (OUT − DEF). Since all successors are the next instruction, one reverse pass is sufficient.
2. **Interference.** Create a vertex for every destination. For every write to x, add an undirected edge to every other variable live after the instruction. All uses have an earlier definition. This captures variables that must coexist, including a dead write that could overwrite a live register. A register used for an operand can be reused for a result if that operand dies.
3. **Greedy.** Run the same smallest-available-color algorithm twice. Source order visits variables by their first assignment, ignoring later reassignments. Degree-first order visits vertices by descending degree and breaks ties alphabetically. Both runs check the same edge constraints and compare their color counts with K. A valid coloring may exceed the budget.
4. **Backtracking.** Use degree-first order with alphabetical tie-breaking and try colors in increasing order within K. Prune equivalent color names by trying at most one previously unused color. Success establishes feasibility for that K. Exhausting the search proves infeasibility. Hitting 100,000 attempted assignments gives an inconclusive result. Backtracking stops at the first valid assignment, so it does not necessarily minimize colors.
5. **Spill recommendation.** After proven infeasibility, suggest the highest-degree variable, with alphabetical tie-breaking. This is a first candidate. There is no load/store rewriting or minimum-spill guarantee.

## Tests and experimental results

```bat
npm test
npm run benchmark
```

The tests check the guide's liveness table, dead writes, reassignments, syntax and range errors, the search cap and all 64 labeled simple graphs on four vertices against an independent exhaustive two-coloring oracle. The benchmark prints CSV. For clean redirection use `node scripts/benchmark.mjs > my-results.csv` after a build.

The measured results below come from a Windows run with MSYS2 g++ 13.2.0 at `-O2`. The CSV includes median timings from 21 fresh engine runs per case. Timers cover coloring and its working storage. The assignment count tracks accepted trial placements, including later undos.

| Case | K | Greedy source order | Greedy degree-first | Backtracking |
| --- | ---: | --- | --- | --- |
| Register reuse | 2 | 2, fits | 2, fits | 2, fits |
| Greedy misses a fit | 2 | 2, fits | 3, over | 2, fits |
| Three live values | 2 | 3, over | 3, over | Impossible |
| Unused write | 2 | 2, fits | 2, fits | 2, fits |
| Fibonacci sum | 4 | 3, fits | 3, fits | 3, fits |
| Clique of 4 | 3 | 4, over | 4, over | Impossible |
| Clique of 8 | 7 | 8, over | 8, over | Impossible |
| Clique of 16 | 15 | 16, over | 16, over | Impossible |

In **Greedy misses a fit**, the interference graph is the path e–a–c–d–b–f. Source order follows the path, so Greedy alternates between two colors. Degree-first Greedy assigns R1 to b and R2 to c before it reaches d. Both are neighbors of d, so d needs R3.

### Complexity for this implementation

Let N be instructions, V variables, E distinct undirected edges and K the budget. Variable-name operations below treat bounded-length names as keys.

| Stage | Time and storage |
| --- | --- |
| Liveness | Copying IN and OUT sets costs up to O(NV) across the pass. A constant number of tree updates per instruction adds O(N log(V+1)). Stored live sets occupy O(NV) space. |
| Graph | Each write scans its LIVE-OUT set. If S is the sum of those sizes over writes, balanced-tree insertions cost O((V+S) log(V+1)). Building indexed adjacency lists adds O((V+E) log(V+1)). Graph storage is O(V+E). |
| Vertex order and Greedy | Stable degree sorting costs O(V log(V+1)) with the usual sort buffer. After ordering, the timestamp array gives O(V+E) coloring time and O(V) extra storage. |
| Backtracking | Exponential search in the worst case. There are at most 1+K+…+K^V search nodes before pruning or the cap. At each nonterminal node this implementation marks neighbor colors and scans up to K choices. Recursive work arrays can occupy O(VK) space. |

## Run the C++ engine by itself

From the project folder, run `npm run engine` to compile just the engine. If Node is unavailable, compile the three C++ source files directly in Command Prompt:

```bat
if not exist build mkdir build
g++ -std=c++17 -O2 engine/main.cpp engine/analysis.cpp engine/coloring.cpp -o build/allocator.exe
build\allocator.exe 2 examples\reuse.tac
```

On Linux or macOS, use `./build/allocator 2 examples/reuse.tac` after the npm engine build. The CLI prints JSON. Arrays of colors and the integer endpoints of edges use the alphabetical variable order in `names`. The `greedy` result and `order` fields describe degree-first Greedy. The additional `greedySource` result and `sourceOrder` fields describe first-definition order. Backtracking uses `order`. Omitting the input file reads TAC from standard input.

## Code map

| Location | Responsibility |
| --- | --- |
| engine/analysis.cpp | TAC parser, USE/DEF, liveness and interference graph |
| engine/coloring.cpp | Greedy, bounded Backtracking, validity checking and timing |
| engine/main.cpp | CLI, JSON results and first spill recommendation |
| server.mjs | POST /api/analyze with code and k, native process handling and static hosting |
| web/ | React interface, graph controls, comparison and liveness trace |
| examples/, tests/, scripts/ | Demo inputs, regression tests, compilation and repeatable experiments |
