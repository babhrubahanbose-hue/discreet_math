/**
 * Small World Network - Graph Data Structure & Algorithms
 * Implements Watts-Strogatz model with BFS, clustering coefficient, etc.
 *
 * Supports three computation modes:
 *   - "exact"      : N <= 500    — full graph, exact metrics
 *   - "sampled"    : N <= 10,000 — full graph, sampled BFS for path lengths
 *   - "analytical" : N > 10,000  — closed-form approximations (no graph built)
 */

// ===== Thresholds =====
const MODE_EXACT_MAX    = 500;
const MODE_SAMPLED_MAX  = 10000;

function getComputeMode(n) {
    if (n <= MODE_EXACT_MAX)   return 'exact';
    if (n <= MODE_SAMPLED_MAX) return 'sampled';
    return 'analytical';
}

// =====================================================================
//  Analytical approximations for Watts-Strogatz networks
//  (used when N is too large to build the full graph)
// =====================================================================
const AnalyticalWS = {
    /**
     * Clustering coefficient: C(p) ≈ C(0) * (1 - p)^3
     * where C(0) = 3(K - 2) / (4(K - 1))  for a ring lattice
     * Reference: Watts & Strogatz 1998; Barrat & Weigt 2000
     */
    clustering(n, k, p) {
        if (k < 2) return 0;
        const c0 = 3 * (k - 2) / (4 * (k - 1));
        return c0 * Math.pow(1 - p, 3);
    },

    /**
     * Average path length: L(0) = N / (2K) for large N
     * For p > 0, use the Newman-Watts-Strogatz scaling:
     *   L(p) ≈ (N / (2K)) * f(u)
     *   u = NKp / 2
     *   f(u) ≈ (1/√(u² + 2u)) * tanh⁻¹(√(u/(u+2)))   for u > 0
     *   f(0) = 1
     * Ref: M. E. J. Newman, C. Moore, D. J. Watts — "Mean-field solution
     *       of the small-world network model" (1999)
     */
    pathLength(n, k, p) {
        const l0 = n / (2 * k);
        if (p === 0 || n <= k) return l0;

        const u = n * k * p / 2;
        if (u < 1e-6) return l0;

        // f(u) = (1/√(u² + 2u)) * atanh(√(u / (u + 2)))
        const discriminant = u * u + 2 * u;
        const sqrtDisc = Math.sqrt(discriminant);
        const innerSqrt = Math.sqrt(u / (u + 2));
        const atanh = 0.5 * Math.log((1 + innerSqrt) / (1 - innerSqrt));
        const f = atanh / sqrtDisc;

        return l0 * f;
    },

    /**
     * Estimated diameter ≈ 2 * L(p) * ln(2) for large random-ish graphs
     * For p=0, exact: diameter = floor(N / K) (since each step covers K/2 in each direction)
     */
    diameter(n, k, p) {
        if (p === 0) return Math.floor(n / k);
        const l = this.pathLength(n, k, p);
        // Diameter scales roughly as L * ln(N) / ln(k) for small-world regime,
        // but for display purposes we use a simpler estimate
        return Math.round(l * Math.log(2) * 2);
    },

    /** Total edges = N * K / 2 (rewiring preserves edge count) */
    edgeCount(n, k) {
        return n * k / 2;
    }
};


// =====================================================================
//  Full graph-based SmallWorldNetwork (for N ≤ 10,000)
// =====================================================================
class SmallWorldNetwork {
    constructor(n, k, p) {
        this.n = n;
        this.k = k;
        this.p = p;
        this.adj = [];
        this.rewiredEdges = new Set();
        this.edges = [];
        this.mode = getComputeMode(n);
        this.generate();
    }

    generate() {
        this.adj = Array.from({ length: this.n }, () => new Set());
        this.rewiredEdges = new Set();
        this.edges = [];

        // Step 1: Ring lattice
        const halfK = Math.floor(this.k / 2);
        for (let i = 0; i < this.n; i++) {
            for (let j = 1; j <= halfK; j++) {
                const neighbor = (i + j) % this.n;
                this.adj[i].add(neighbor);
                this.adj[neighbor].add(i);
            }
        }

        // Step 2: Rewire with probability p
        for (let i = 0; i < this.n; i++) {
            for (let j = 1; j <= halfK; j++) {
                if (Math.random() < this.p) {
                    const oldNeighbor = (i + j) % this.n;
                    let newNeighbor, attempts = 0;
                    do {
                        newNeighbor = Math.floor(Math.random() * this.n);
                        attempts++;
                    } while ((newNeighbor === i || this.adj[i].has(newNeighbor)) && attempts < 100);

                    if (attempts < 100) {
                        this.adj[i].delete(oldNeighbor);
                        this.adj[oldNeighbor].delete(i);
                        this.adj[i].add(newNeighbor);
                        this.adj[newNeighbor].add(i);
                        this.rewiredEdges.add(`${Math.min(i, newNeighbor)}-${Math.max(i, newNeighbor)}`);
                    }
                }
            }
        }

        // Build edge list (only for visualizable networks)
        if (this.n <= MODE_EXACT_MAX) {
            const seen = new Set();
            for (let i = 0; i < this.n; i++) {
                for (const j of this.adj[i]) {
                    const key = `${Math.min(i, j)}-${Math.max(i, j)}`;
                    if (!seen.has(key)) {
                        seen.add(key);
                        this.edges.push({
                            from: Math.min(i, j),
                            to: Math.max(i, j),
                            rewired: this.rewiredEdges.has(key)
                        });
                    }
                }
            }
        }
    }

    // BFS
    bfs(source) {
        const dist = new Array(this.n).fill(-1);
        const prev = new Array(this.n).fill(-1);
        const queue = [source];
        dist[source] = 0;
        let head = 0;
        while (head < queue.length) {
            const u = queue[head++];
            for (const v of this.adj[u]) {
                if (dist[v] === -1) {
                    dist[v] = dist[u] + 1;
                    prev[v] = u;
                    queue.push(v);
                }
            }
        }
        return { dist, prev };
    }

    shortestPath(from, to) {
        const { dist, prev } = this.bfs(from);
        if (dist[to] === -1) return null;
        const path = [];
        let current = to;
        while (current !== -1) {
            path.unshift(current);
            current = prev[current];
        }
        return path;
    }

    averagePathLength() {
        let totalDist = 0, count = 0;

        // Sample more for exact, less for sampled mode
        const sampleSize = this.mode === 'exact'
            ? this.n
            : Math.min(50, this.n);

        const sources = [];
        if (sampleSize >= this.n) {
            for (let i = 0; i < this.n; i++) sources.push(i);
        } else {
            const indices = new Set();
            while (indices.size < sampleSize) {
                indices.add(Math.floor(Math.random() * this.n));
            }
            sources.push(...indices);
        }

        for (const src of sources) {
            const { dist } = this.bfs(src);
            for (let j = 0; j < this.n; j++) {
                if (j !== src && dist[j] !== -1) {
                    totalDist += dist[j];
                    count++;
                }
            }
        }
        return count > 0 ? totalDist / count : 0;
    }

    diameter() {
        if (this.mode !== 'exact') {
            // Sampled diameter: BFS from a few random nodes
            const sampleSize = Math.min(20, this.n);
            let maxDist = 0;
            const indices = new Set();
            while (indices.size < sampleSize) {
                indices.add(Math.floor(Math.random() * this.n));
            }
            for (const i of indices) {
                const { dist } = this.bfs(i);
                for (let j = 0; j < this.n; j++) {
                    if (dist[j] > maxDist) maxDist = dist[j];
                }
            }
            return maxDist;
        }
        let maxDist = 0;
        for (let i = 0; i < this.n; i++) {
            const { dist } = this.bfs(i);
            for (let j = 0; j < this.n; j++) {
                if (dist[j] > maxDist) maxDist = dist[j];
            }
        }
        return maxDist;
    }

    localClustering(node) {
        const neighbors = [...this.adj[node]];
        const k = neighbors.length;
        if (k < 2) return 0;
        let triangles = 0;
        for (let i = 0; i < k; i++) {
            for (let j = i + 1; j < k; j++) {
                if (this.adj[neighbors[i]].has(neighbors[j])) triangles++;
            }
        }
        return (2 * triangles) / (k * (k - 1));
    }

    clusteringCoefficient() {
        if (this.mode !== 'exact') {
            // Sample nodes for clustering
            const sampleSize = Math.min(200, this.n);
            const indices = [];
            if (sampleSize >= this.n) {
                for (let i = 0; i < this.n; i++) indices.push(i);
            } else {
                const s = new Set();
                while (s.size < sampleSize) s.add(Math.floor(Math.random() * this.n));
                indices.push(...s);
            }
            let sum = 0;
            for (const i of indices) sum += this.localClustering(i);
            return sum / indices.length;
        }
        let sum = 0;
        for (let i = 0; i < this.n; i++) sum += this.localClustering(i);
        return sum / this.n;
    }

    degree(node) { return this.adj[node].size; }
    neighbors(node) { return [...this.adj[node]]; }
    edgeCount() {
        if (this.edges.length > 0) return this.edges.length;
        return this.n * this.k / 2; // analytical
    }
}


// =====================================================================
//  Unified compute interface — picks mode automatically
// =====================================================================
function computeNetworkMetrics(n, k, p) {
    const mode = getComputeMode(n);
    const t0 = performance.now();

    if (mode === 'analytical') {
        const clustering = AnalyticalWS.clustering(n, k, p);
        const pathLength = AnalyticalWS.pathLength(n, k, p);
        const diameter   = AnalyticalWS.diameter(n, k, p);
        const edges      = AnalyticalWS.edgeCount(n, k);
        const dt = performance.now() - t0;
        return { clustering, pathLength, diameter, edges, mode, time: dt, network: null };
    }

    // Build actual graph
    const net = new SmallWorldNetwork(n, k, p);
    const clustering = net.clusteringCoefficient();
    const pathLength = net.averagePathLength();
    const diameter   = net.diameter();
    const edges      = net.edgeCount();
    const dt = performance.now() - t0;

    return { clustering, pathLength, diameter, edges, mode, time: dt, network: net };
}

// Convenience for analysis tab
SmallWorldNetwork.computeMetrics = function(n, k, p) {
    const mode = getComputeMode(n);
    if (mode === 'analytical') {
        return {
            clustering: AnalyticalWS.clustering(n, k, p),
            pathLength: AnalyticalWS.pathLength(n, k, p),
            network: null
        };
    }
    const net = new SmallWorldNetwork(n, k, p);
    return {
        clustering: net.clusteringCoefficient(),
        pathLength: net.averagePathLength(),
        network: net
    };
};
