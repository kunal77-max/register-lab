#include "analyzer.hpp"
#include <algorithm>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <sstream>
#include <stdexcept>

static std::string quote(const std::string& text) {
    std::ostringstream out;
    out << '"';
    for (unsigned char c : text) {
        if (c == '"' || c == '\\') out << '\\' << c;
        else if (c < 32) out << "\\u" << std::hex << std::setw(4) << std::setfill('0') << int(c);
        else out << c;
    }
    return out.str() + '"';
}
template<class Container, class Formatter>
static std::string array(const Container& items, Formatter format) {
    std::string out = "[";
    for (const auto& item : items) {
        if (out.size() > 1) out += ',';
        out += format(item);
    }
    return out + "]";
}
static std::string coloringJSON(const Graph& g, const Coloring& r, bool complete) {
    return "{\"status\":" + quote(r.status) + ",\"colors\":" +
        array(r.colors, [](int c){ return std::to_string(c); }) +
        ",\"colorCount\":" + (complete ? std::to_string(countColors(r.colors)) : "null") +
        ",\"valid\":" + (complete ? (valid(g, r.colors) ? "true" : "false") : "null") +
        ",\"steps\":" + std::to_string(r.steps) + ",\"ns\":" + std::to_string(r.nanoseconds) + "}";
}
int main(int argc, char** argv) {
    try {
        if (argc < 2 || argc > 3) throw std::runtime_error("Usage: allocator K [program.tac] (otherwise reads stdin)");
        std::string arg = argv[1];
        if (arg.empty() || arg.size() > 2 || arg.find_first_not_of("0123456789") != std::string::npos)
            throw std::runtime_error("K must be an integer from 1 to 16.");
        int k = std::stoi(arg);
        if (k < 1 || k > 16) throw std::runtime_error("K must be an integer from 1 to 16.");
        std::ifstream file;
        if (argc == 3) {
            file.open(argv[2]);
            if (!file) throw std::runtime_error("Could not open TAC file.");
        }
        auto& input = argc == 3 ? static_cast<std::istream&>(file) : std::cin;
        std::string source(16385, '\0');
        input.read(source.data(), static_cast<std::streamsize>(source.size()));
        source.resize(static_cast<size_t>(input.gcount()));
        auto code = parse(source);
        liveness(code);
        auto graph = interference(code);
        auto degreeGreedy = greedy(graph, graph.order, k);
        auto sourceGreedy = greedy(graph, graph.sourceOrder, k);
        auto backtracking = exact(graph, k);
        std::vector<std::string> edges;
        for (int v : graph.order)
            for (int u : graph.adjacent[v])
                if (v < u) edges.push_back("[" + std::to_string(v) + "," + std::to_string(u) + "]");
        std::string spill = "null";
        if (backtracking.status == "impossible") spill = quote(graph.names[graph.order.front()]);
        auto vertexName = [&](int v) { return quote(graph.names[v]); };
        std::cout << "{\"k\":" << k << ",\"instructions\":" << array(code, [](const Instruction& i) {
            Names def;
            if (!i.dest.empty()) def.insert(i.dest);
            return "{\"line\":" + std::to_string(i.line) + ",\"text\":" + quote(i.text) +
                ",\"use\":" + array(i.use, quote) + ",\"def\":" + array(def, quote) +
                ",\"in\":" + array(i.in, quote) + ",\"out\":" + array(i.out, quote) + "}";
        }) << ",\"names\":" << array(graph.names, quote)
           << ",\"order\":" << array(graph.order, vertexName)
           << ",\"sourceOrder\":" << array(graph.sourceOrder, vertexName)
           << ",\"edges\":" << array(edges, [](const std::string& e){ return e; })
           << ",\"greedy\":" << coloringJSON(graph, degreeGreedy, true)
           << ",\"greedySource\":" << coloringJSON(graph, sourceGreedy, true)
           << ",\"exact\":" << coloringJSON(graph, backtracking, backtracking.status == "fits")
           << ",\"spillCandidate\":" << spill << "}\n";
    } catch (const std::exception& e) {
        std::cout << "{\"error\":" << quote(e.what()) << "}\n";
        return 1;
    }
}
