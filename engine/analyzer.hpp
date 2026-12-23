#pragma once
#include <map>
#include <set>
#include <string>
#include <vector>

using Names = std::set<std::string>;
struct Instruction {
    int line;
    std::string text, dest;
    Names use, in, out;
};
using Program = std::vector<Instruction>;
struct Graph {
    std::vector<std::string> names;
    std::vector<std::vector<int>> adjacent;
    std::vector<int> order;
    std::vector<int> sourceOrder;
};
struct Coloring {
    std::string status;
    std::vector<int> colors;
    long long steps = 0, nanoseconds = 0;
};
Program parse(const std::string& source);
void liveness(Program& code);
Graph interference(const Program& code);
Coloring greedy(const Graph& graph, const std::vector<int>& order, int k);
Coloring exact(const Graph& graph, int k, long long budget = 100000);
bool valid(const Graph& graph, const std::vector<int>& colors);
int countColors(const std::vector<int>& colors);
