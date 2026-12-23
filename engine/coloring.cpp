#include "analyzer.hpp"
#include <algorithm>
#include <chrono>
using Clock = std::chrono::steady_clock;

int countColors(const std::vector<int>& c) {
    return c.empty() ? 0 : *std::max_element(c.begin(), c.end());
}

bool valid(const Graph& g, const std::vector<int>& c) {
    if (c.size() != g.names.size()) return false;
    for (int v : g.order) {
        if (c[v] < 1) return false;
        for (int u : g.adjacent[v]) if (c[u] == c[v]) return false;
    }
    return true;
}

Coloring greedy(const Graph& g, const std::vector<int>& order, int k) {
    auto start = Clock::now();
    Coloring r{"colored", std::vector<int>(g.names.size())};
    std::vector<int> seen(g.names.size() + 1, -1);
    for (int v : order) {
        for (int u : g.adjacent[v]) seen[r.colors[u]] = v;
        int color = 1;
        while (seen[color] == v) ++color;
        r.colors[v] = color;
        ++r.steps;
    }
    r.nanoseconds = std::chrono::duration_cast<std::chrono::nanoseconds>(Clock::now()-start).count();
    r.status = countColors(r.colors) <= k ? "fits" : "over";
    return r;
}

// Color names are interchangeable. Try existing colors plus at most one new one.
enum class Outcome { fit, impossible, budget };
static Outcome search(const Graph& g, int k, size_t i, int used, long long budget, Coloring& r) {
    if (i == g.order.size()) return Outcome::fit;
    int v = g.order[i];
    std::vector<bool> blocked(k + 1);
    for (int u : g.adjacent[v]) blocked[r.colors[u]] = true;
    for (int color = 1; color <= std::min(k, used + 1); ++color) {
        if (blocked[color]) continue;
        if (r.steps == budget) return Outcome::budget;
        r.colors[v] = color;
        ++r.steps;
        auto result = search(g, k, i+1, std::max(used, color), budget, r);
        if (result == Outcome::fit) return result;
        r.colors[v] = 0;
        if (result == Outcome::budget) return result;
    }
    return Outcome::impossible;
}

Coloring exact(const Graph& g, int k, long long budget) {
    auto start = Clock::now();
    Coloring r{"", std::vector<int>(g.names.size())};
    auto outcome = search(g, k, 0, 0, budget, r);
    r.status = outcome == Outcome::fit ? "fits" : outcome == Outcome::budget ? "inconclusive" : "impossible";
    if (outcome != Outcome::fit) r.colors.clear();
    r.nanoseconds = std::chrono::duration_cast<std::chrono::nanoseconds>(Clock::now()-start).count();
    return r;
}
