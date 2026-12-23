#include "analyzer.hpp"
#include <algorithm>
#include <cctype>
#include <numeric>
#include <regex>
#include <sstream>
#include <stdexcept>

static std::string trim(const std::string& s) {
    auto first = s.find_first_not_of(" \t\r");
    if (first == std::string::npos) return {};
    return s.substr(first, s.find_last_not_of(" \t\r") - first + 1);
}

Program parse(const std::string& source) {
    if (source.size() > 16384) throw std::runtime_error("Source exceeds 16 KiB.");
    const std::string id = "[A-Za-z_][A-Za-z_0-9]*";
    const std::string atom = "(" + id + "|-?[0-9]+)";
    static const std::regex assignment("(" + id + ")\\s*=\\s*" + atom +
                                       "(?:\\s*([+*/-])\\s*" + atom + ")?");
    static const std::regex print("print\\s+" + atom);
    static const std::regex returnOperand("return\\s+" + atom);
    static const std::regex returnStart("return(?:\\s+.*)?");
    Program code;
    Names defined;
    std::istringstream input(source);
    std::string line;
    int number = 0;
    bool returned = false;
    while (std::getline(input, line)) {
        ++number;
        auto fail = [&](const std::string& why) {
            throw std::runtime_error("Line " + std::to_string(number) + ": " + why);
        };
        auto text = trim(line.substr(0, line.find('#')));
        if (text.empty()) continue;
        if (returned) fail("instruction after 'return'.");
        if (text.size() > 256) fail("instruction exceeds 256 characters.");
        if (code.size() >= 250) fail("program exceeds 250 instructions.");
        Instruction row{number, text, {}, {}, {}, {}};
        std::smatch m;
        auto read = [&](const std::string& token) {
            if (token.empty() || token[0] == '-' || std::isdigit(static_cast<unsigned char>(token[0]))) return;
            if (token == "return") fail("'return' is a reserved word.");
            if (!defined.count(token)) fail("'" + token + "' is read before assignment.");
            row.use.insert(token);
        };
        if (std::regex_match(text, m, print)) {
            read(m[1]);
        } else if (std::regex_match(text, m, returnOperand)) {
            read(m[1]);
            returned = true;
        } else if (std::regex_match(text, m, assignment)) {
            row.dest = m[1];
            if (row.dest == "print" || row.dest == "return")
                fail("'" + row.dest + "' is a reserved word.");
            read(m[2]);
            read(m[4]);
            defined.insert(row.dest);
            if (defined.size() > 100) fail("program exceeds 100 variables.");
        } else if (std::regex_match(text, returnStart)) {
            fail("'return' requires a single operand.");
        } else {
            fail("expected an assignment, 'print operand' or 'return operand'.");
        }
        code.push_back(row);
    }
    if (code.empty()) throw std::runtime_error("Enter at least one instruction.");
    return code;
}

void liveness(Program& code) {
    Names live;
    for (auto it = code.rbegin(); it != code.rend(); ++it) {
        it->out = live;
        live.erase(it->dest);
        live.insert(it->use.begin(), it->use.end());
        it->in = live;
    }
}

Graph interference(const Program& code) {
    std::map<std::string, Names> neighbors;
    for (const auto& row : code) {
        if (row.dest.empty()) continue;
        auto& dest = neighbors[row.dest]; // Include isolated and unused destinations.
        for (const auto& other : row.out) {
            if (other == row.dest) continue;
            dest.insert(other);
            neighbors[other].insert(row.dest);
        }
    }
    Graph g;
    std::map<std::string, int> index;
    for (const auto& entry : neighbors) {
        index[entry.first] = static_cast<int>(g.names.size());
        g.names.push_back(entry.first);
    }
    g.adjacent.resize(g.names.size());
    for (const auto& entry : neighbors)
        for (const auto& name : entry.second)
            g.adjacent[index.at(entry.first)].push_back(index.at(name));
    std::vector<bool> seen(g.names.size());
    for (const auto& row : code) {
        if (row.dest.empty()) continue;
        int vertex = index.at(row.dest);
        if (seen[vertex]) continue;
        seen[vertex] = true;
        g.sourceOrder.push_back(vertex);
    }
    g.order.resize(g.names.size());
    std::iota(g.order.begin(), g.order.end(), 0);
    std::stable_sort(g.order.begin(), g.order.end(), [&](int a, int b) {
        return g.adjacent[a].size() > g.adjacent[b].size();
    }); // Initial order is alphabetical, also the tie-breaker.
    return g;
}
