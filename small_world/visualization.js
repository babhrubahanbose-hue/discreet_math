/**
 * Small World Network - Canvas Visualization
 * Renders the network as a circular layout with interactive features.
 */

class NetworkVisualizer {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.network = null;
        this.nodePositions = [];
        this.selectedNode = -1;
        this.hoveredNode = -1;
        this.highlightPath = [];
        this.highlightNeighbors = new Set();

        // Node states for spread simulation
        this.nodeStates = null;          // null = no states, array of 'S','I','R'
        this.nodeInfectionCounts = null; // parallel array of infection counts

        // Pulse animation
        this.pulsePhase = 0;
        this.animationId = null;

        this.setupCanvas();
        this.setupInteraction();
    }

    setupCanvas() {
        const rect = this.canvas.parentElement.getBoundingClientRect();
        const size = Math.max(Math.min(rect.width || 500, 600), 300);
        const dpr = window.devicePixelRatio || 1;
        this.canvas.width = size * dpr;
        this.canvas.height = size * dpr;
        this.canvas.style.width = size + 'px';
        this.canvas.style.height = size + 'px';
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.width = size;
        this.height = size;
    }

    resize() {
        this.setupCanvas();
        if (this.network) this.computePositions();
        this.draw();
    }

    setNetwork(network) {
        this.network = network;
        this.selectedNode = -1;
        this.highlightPath = [];
        this.highlightNeighbors = new Set();
        this.nodeStates = null;
        this.computePositions();
        this.startAnimation();
    }

    computePositions() {
        this.nodePositions = [];
        const cx = this.width / 2;
        const cy = this.height / 2;
        const radius = Math.min(this.width, this.height) * 0.38;

        for (let i = 0; i < this.network.n; i++) {
            const angle = (2 * Math.PI * i) / this.network.n - Math.PI / 2;
            this.nodePositions.push({
                x: cx + radius * Math.cos(angle),
                y: cy + radius * Math.sin(angle)
            });
        }
    }

    setupInteraction() {
        this.canvas.addEventListener('mousemove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            this.hoveredNode = this.findNode(x, y);
            this.canvas.style.cursor = this.hoveredNode >= 0 ? 'pointer' : 'crosshair';
        });

        this.canvas.addEventListener('click', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            const node = this.findNode(x, y);

            if (node >= 0) {
                if (this.selectedNode === node) {
                    this.selectedNode = -1;
                    this.highlightNeighbors = new Set();
                    this.highlightPath = [];
                } else if (this.selectedNode >= 0) {
                    // Find path between selected and clicked
                    const path = this.network.shortestPath(this.selectedNode, node);
                    this.highlightPath = path || [];
                } else {
                    this.selectedNode = node;
                    this.highlightNeighbors = new Set(this.network.neighbors(node));
                    this.highlightPath = [];
                }
                this.onNodeSelect?.(this.selectedNode, node);
            }
        });
    }

    findNode(x, y) {
        if (!this.network) return -1;
        const nodeRadius = this.getNodeRadius();
        const hitRadius = nodeRadius + 5;

        for (let i = 0; i < this.nodePositions.length; i++) {
            const pos = this.nodePositions[i];
            const dx = x - pos.x;
            const dy = y - pos.y;
            if (dx * dx + dy * dy <= hitRadius * hitRadius) {
                return i;
            }
        }
        return -1;
    }

    getNodeRadius() {
        if (!this.network) return 5;
        if (this.network.n <= 30) return 8;
        if (this.network.n <= 60) return 6;
        return 4;
    }

    startAnimation() {
        if (this.animationId) cancelAnimationFrame(this.animationId);
        const animate = () => {
            this.pulsePhase += 0.03;
            this.draw();
            this.animationId = requestAnimationFrame(animate);
        };
        animate();
    }

    stopAnimation() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
    }

    draw() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.width, this.height);

        if (!this.network) {
            ctx.fillStyle = '#64748b';
            ctx.font = '16px system-ui';
            ctx.textAlign = 'center';
            ctx.fillText('Generate a network to visualize', this.width / 2, this.height / 2);
            return;
        }

        // Draw edges
        this.drawEdges();

        // Draw nodes
        this.drawNodes();
    }

    drawEdges() {
        const ctx = this.ctx;
        const pathSet = new Set();

        // Build set of edges on the highlight path
        if (this.highlightPath.length > 1) {
            for (let i = 0; i < this.highlightPath.length - 1; i++) {
                const a = Math.min(this.highlightPath[i], this.highlightPath[i + 1]);
                const b = Math.max(this.highlightPath[i], this.highlightPath[i + 1]);
                pathSet.add(`${a}-${b}`);
            }
        }

        for (const edge of this.network.edges) {
            const from = this.nodePositions[edge.from];
            const to = this.nodePositions[edge.to];
            const key = `${edge.from}-${edge.to}`;

            ctx.beginPath();
            ctx.moveTo(from.x, from.y);
            ctx.lineTo(to.x, to.y);

            if (pathSet.has(key)) {
                ctx.strokeStyle = '#4ade80';
                ctx.lineWidth = 3;
                ctx.shadowColor = '#4ade80';
                ctx.shadowBlur = 8;
            } else if (this.selectedNode >= 0 &&
                (edge.from === this.selectedNode || edge.to === this.selectedNode)) {
                ctx.strokeStyle = 'rgba(74, 158, 255, 0.7)';
                ctx.lineWidth = 2;
                ctx.shadowBlur = 0;
            } else if (edge.rewired) {
                ctx.strokeStyle = 'rgba(244, 114, 182, 0.5)';
                ctx.lineWidth = 1.5;
                ctx.shadowBlur = 0;
            } else {
                ctx.strokeStyle = 'rgba(148, 163, 184, 0.15)';
                ctx.lineWidth = 1;
                ctx.shadowBlur = 0;
            }

            ctx.stroke();
            ctx.shadowBlur = 0;
        }
    }

    drawNodes() {
        const ctx = this.ctx;
        const r = this.getNodeRadius();
        const pulse = 0.5 + 0.5 * Math.sin(this.pulsePhase);

        for (let i = 0; i < this.network.n; i++) {
            const pos = this.nodePositions[i];
            const isSelected = i === this.selectedNode;
            const isHovered = i === this.hoveredNode;
            const isNeighbor = this.highlightNeighbors.has(i);
            const isOnPath = this.highlightPath.includes(i);

            // Determine color from state or selection
            let fillColor, strokeColor, nodeR;

            if (this.nodeStates) {
                const state = this.nodeStates[i];
                const infCount = this.nodeInfectionCounts ? this.nodeInfectionCounts[i] : 0;

                if (state === 'I') {
                    // Infected: redder and larger with more past infections
                    const intensity = Math.min(1, 0.6 + 0.1 * infCount);
                    fillColor = `rgba(248, 113, 113, ${intensity})`;
                    strokeColor = '#fca5a5';
                    nodeR = r + 2 * pulse + Math.min(3, infCount * 0.5);
                } else if (state === 'R') {
                    // Recovered: green shifts toward amber/orange with repeated infections
                    // to show accumulated damage / vulnerability
                    if (infCount <= 1) {
                        fillColor = '#4ade80';
                        strokeColor = '#86efac';
                    } else if (infCount <= 3) {
                        fillColor = '#fbbf24'; // amber warning
                        strokeColor = '#fcd34d';
                    } else {
                        fillColor = '#f97316'; // orange — heavily reinfected
                        strokeColor = '#fb923c';
                    }
                    nodeR = r;
                } else {
                    // Susceptible (never infected)
                    fillColor = '#4a9eff';
                    strokeColor = '#93c5fd';
                    nodeR = r;
                }
            } else if (isOnPath) {
                fillColor = '#4ade80';
                strokeColor = '#86efac';
                nodeR = r + 2;
            } else if (isSelected) {
                fillColor = '#fbbf24';
                strokeColor = '#fcd34d';
                nodeR = r + 3;
            } else if (isNeighbor) {
                fillColor = '#4a9eff';
                strokeColor = '#93c5fd';
                nodeR = r + 1;
            } else if (isHovered) {
                fillColor = 'rgba(74, 158, 255, 0.8)';
                strokeColor = '#4a9eff';
                nodeR = r + 2;
            } else {
                fillColor = 'rgba(148, 163, 184, 0.6)';
                strokeColor = 'rgba(148, 163, 184, 0.3)';
                nodeR = r;
            }

            // Glow for special nodes
            if (isSelected || isOnPath || (this.nodeStates && this.nodeStates[i] === 'I')) {
                ctx.shadowColor = fillColor;
                ctx.shadowBlur = 12;
            }

            ctx.beginPath();
            ctx.arc(pos.x, pos.y, nodeR, 0, 2 * Math.PI);
            ctx.fillStyle = fillColor;
            ctx.fill();
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.shadowBlur = 0;

            // Draw node label
            if (this.network.n <= 50 || isSelected || isHovered || isOnPath) {
                ctx.fillStyle = '#fff';
                ctx.font = `${Math.max(9, r)}px system-ui`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';

                // During simulation: show infection count if > 0, else node id
                const infCount = this.nodeInfectionCounts ? this.nodeInfectionCounts[i] : 0;
                if (this.nodeStates && infCount > 0) {
                    ctx.fillText(infCount, pos.x, pos.y);
                } else {
                    ctx.fillText(i, pos.x, pos.y);
                }
            }
        }
    }

    setNodeStates(states, infectionCounts) {
        this.nodeStates = states;
        this.nodeInfectionCounts = infectionCounts || null;
    }

    clearSelection() {
        this.selectedNode = -1;
        this.highlightNeighbors = new Set();
        this.highlightPath = [];
    }

    highlightShortestPath(path) {
        this.highlightPath = path;
    }
}
