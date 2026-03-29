/**
 * Small World Networks - Main Application Controller
 * Wires together UI, network generation, visualization, and simulation.
 */

// ===== Global State =====
let network = null;
let buildViz = null;
let spreadViz = null;
let simulation = null;
let sirChart = null;
let wsChart = null;

// ===== Initialization =====
document.addEventListener('DOMContentLoaded', () => {
    initTabs();
    initBuildTab();
    initSpreadTab();
    initAnalyzeTab();
    renderMath();

    // Generate initial network
    generateNetwork();
});

// ===== Tab Navigation =====
function initTabs() {
    const buttons = document.querySelectorAll('.tab-btn');
    buttons.forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;
            buttons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
            document.getElementById(`tab-${tab}`).classList.add('active');

            setTimeout(() => {
                if (tab === 'build' && buildViz) buildViz.resize();
                if (tab === 'spread' && spreadViz) spreadViz.resize();
            }, 50);
        });
    });
}

// ===== BUILD TAB =====
function initBuildTab() {
    buildViz = new NetworkVisualizer('network-canvas');

    // Number input listeners
    const inputNodes = document.getElementById('input-nodes');
    const inputNeighbors = document.getElementById('input-neighbors');
    const sliderRewire = document.getElementById('slider-rewire');

    inputNodes.addEventListener('change', () => {
        let v = parseInt(inputNodes.value) || 4;
        v = Math.max(4, Math.min(1000000000, v));
        inputNodes.value = v;
        updatePresetHighlight('node-presets', v);
        updateModeIndicator();
    });

    inputNeighbors.addEventListener('change', () => {
        let v = parseInt(inputNeighbors.value) || 2;
        v = Math.max(2, Math.min(10000, v));
        // Ensure even
        if (v % 2 !== 0) v = v - 1;
        inputNeighbors.value = v;
        updatePresetHighlight('neighbor-presets', v);
        updateModeIndicator();
    });

    sliderRewire.addEventListener('input', () => {
        const p = parseFloat(sliderRewire.value);
        document.getElementById('val-rewire').textContent = p.toFixed(2);
        const el = document.getElementById('val-rewire');
        if (p === 0) el.style.color = '#94a3b8';
        else if (p < 0.3) el.style.color = '#4ade80';
        else if (p < 0.7) el.style.color = '#fbbf24';
        else el.style.color = '#f87171';
    });

    // Preset buttons
    document.getElementById('node-presets').addEventListener('click', (e) => {
        const btn = e.target.closest('.preset-btn');
        if (!btn) return;
        const val = parseInt(btn.dataset.val);
        inputNodes.value = val;
        updatePresetHighlight('node-presets', val);
        updateModeIndicator();
    });

    document.getElementById('neighbor-presets').addEventListener('click', (e) => {
        const btn = e.target.closest('.preset-btn');
        if (!btn) return;
        const val = parseInt(btn.dataset.val);
        inputNeighbors.value = val;
        updatePresetHighlight('neighbor-presets', val);
        updateModeIndicator();
    });

    // Generate & animate buttons
    document.getElementById('btn-generate').addEventListener('click', generateNetwork);
    document.getElementById('btn-animate-rewire').addEventListener('click', animateRewiring);

    // Node selection callback
    buildViz.onNodeSelect = (selectedNode) => {
        updateNodeInfo(selectedNode);
    };

    window.addEventListener('resize', () => {
        if (buildViz) buildViz.resize();
        if (spreadViz) spreadViz.resize();
    });

    updateModeIndicator();
}

function updatePresetHighlight(containerId, value) {
    const container = document.getElementById(containerId);
    container.querySelectorAll('.preset-btn').forEach(btn => {
        btn.classList.toggle('active', parseInt(btn.dataset.val) === value);
    });
}

function updateModeIndicator() {
    const n = parseInt(document.getElementById('input-nodes').value) || 40;
    const mode = getComputeMode(n);
    const indicator = document.getElementById('mode-indicator');
    const icon = document.getElementById('mode-icon');
    const text = document.getElementById('mode-text');

    indicator.className = 'mode-indicator ' + (mode === 'analytical' ? 'analytical' : mode === 'sampled' ? 'sampled' : '');

    if (mode === 'exact') {
        icon.textContent = '\u2705';
        text.textContent = `Full simulation + visualization (N \u2264 ${MODE_EXACT_MAX.toLocaleString()})`;
    } else if (mode === 'sampled') {
        icon.textContent = '\u{1F4CA}';
        text.textContent = `Sampled graph metrics, no visualization (N \u2264 ${MODE_SAMPLED_MAX.toLocaleString()})`;
    } else {
        icon.textContent = '\u{1F9EE}';
        text.textContent = `Analytical formulas \u2014 instant results for ${formatBigNumber(n)} nodes`;
    }
}

function formatBigNumber(n) {
    if (n >= 1e9) return (n / 1e9).toFixed(n % 1e9 === 0 ? 0 : 1) + 'B';
    if (n >= 1e6) return (n / 1e6).toFixed(n % 1e6 === 0 ? 0 : 1) + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(n % 1e3 === 0 ? 0 : 1) + 'K';
    return n.toLocaleString();
}

function generateNetwork() {
    const n = parseInt(document.getElementById('input-nodes').value) || 40;
    const k = parseInt(document.getElementById('input-neighbors').value) || 4;
    const p = parseFloat(document.getElementById('slider-rewire').value);

    // Validate K < N
    if (k >= n) {
        alert(`K (${k}) must be less than N (${n}). Reducing K.`);
        document.getElementById('input-neighbors').value = Math.max(2, Math.floor(n / 2));
        return;
    }

    const btn = document.getElementById('btn-generate');
    btn.disabled = true;
    btn.textContent = 'Computing...';

    // Use setTimeout to let the UI update before heavy computation
    setTimeout(() => {
        const t0 = performance.now();
        const result = computeNetworkMetrics(n, k, p);
        const dt = performance.now() - t0;

        network = result.network;

        // Update visualization only if we have a real graph and it's small enough
        if (network && n <= MODE_EXACT_MAX) {
            buildViz.setNetwork(network);
        } else {
            buildViz.stopAnimation();
            buildViz.network = null;
            const ctx = buildViz.ctx;
            buildViz.setupCanvas();
            ctx.clearRect(0, 0, buildViz.width, buildViz.height);

            // Draw informational message on canvas
            ctx.fillStyle = '#94a3b8';
            ctx.font = '16px system-ui';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const cx = buildViz.width / 2;
            const cy = buildViz.height / 2;

            if (result.mode === 'analytical') {
                ctx.fillStyle = '#a78bfa';
                ctx.font = 'bold 18px system-ui';
                ctx.fillText(`Analytical Mode`, cx, cy - 60);
                ctx.font = '14px system-ui';
                ctx.fillStyle = '#94a3b8';
                ctx.fillText(`${formatBigNumber(n)} nodes \u00D7 ${formatBigNumber(k)} neighbors`, cx, cy - 30);
                ctx.fillText(`= ${formatBigNumber(n * k / 2)} edges`, cx, cy - 5);
                ctx.fillText(``, cx, cy + 20);
                ctx.fillStyle = '#64748b';
                ctx.font = '12px system-ui';
                ctx.fillText(`Using Watts-Strogatz / Newman-Moore-Watts`, cx, cy + 45);
                ctx.fillText(`closed-form approximations`, cx, cy + 63);
            } else {
                ctx.fillStyle = '#fbbf24';
                ctx.font = 'bold 18px system-ui';
                ctx.fillText(`Sampled Mode`, cx, cy - 40);
                ctx.font = '14px system-ui';
                ctx.fillStyle = '#94a3b8';
                ctx.fillText(`${formatBigNumber(n)} nodes \u2014 graph built, metrics sampled`, cx, cy - 10);
                ctx.fillStyle = '#64748b';
                ctx.font = '12px system-ui';
                ctx.fillText(`Visualization available for N \u2264 ${MODE_EXACT_MAX}`, cx, cy + 20);
            }
        }

        // Update metrics display
        document.getElementById('metric-clustering').textContent = result.clustering.toFixed(6);
        document.getElementById('metric-path').textContent = result.pathLength.toFixed(4);
        document.getElementById('metric-diameter').textContent =
            result.mode === 'analytical' ? `\u2248 ${result.diameter}` : result.diameter;
        document.getElementById('metric-edges').textContent = formatBigNumber(result.edges);

        const modeBadge = document.getElementById('metric-mode');
        modeBadge.textContent = result.mode.charAt(0).toUpperCase() + result.mode.slice(1);
        modeBadge.className = 'metric-value mode-badge ' + (result.mode === 'analytical' ? 'analytical' : result.mode === 'sampled' ? 'sampled' : '');

        document.getElementById('metric-time').textContent =
            dt < 1 ? `${dt.toFixed(2)} ms` :
            dt < 1000 ? `${dt.toFixed(0)} ms` :
            `${(dt / 1000).toFixed(1)} s`;

        // Update six-degrees input limits
        if (network) {
            document.getElementById('input-from').max = n - 1;
            document.getElementById('input-to').max = n - 1;
            const toVal = parseInt(document.getElementById('input-to').value);
            if (toVal >= n) document.getElementById('input-to').value = Math.floor(n / 2);
        }

        btn.disabled = false;
        btn.textContent = 'Generate Network';
    }, 20);
}

function updateNodeInfo(nodeId) {
    const infoPanel = document.getElementById('selected-node-info');
    if (nodeId < 0 || !network) {
        infoPanel.style.display = 'none';
        return;
    }
    infoPanel.style.display = 'block';
    document.getElementById('info-node-id').textContent = nodeId;
    document.getElementById('info-degree').textContent = network.degree(nodeId);
    document.getElementById('info-local-cc').textContent = network.localClustering(nodeId).toFixed(4);
}

async function animateRewiring() {
    const n = parseInt(document.getElementById('input-nodes').value) || 40;
    const k = parseInt(document.getElementById('input-neighbors').value) || 4;

    if (n > MODE_EXACT_MAX) {
        // For large networks, animate the analytical metrics
        const btn = document.getElementById('btn-animate-rewire');
        btn.disabled = true;
        btn.textContent = 'Animating...';

        const steps = [0, 0.001, 0.003, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.3, 0.5, 0.7, 1.0];
        for (const p of steps) {
            document.getElementById('slider-rewire').value = p;
            document.getElementById('val-rewire').textContent = p.toFixed(3);
            generateNetwork();
            await sleep(400);
        }
        btn.disabled = false;
        btn.textContent = 'Animate Rewiring';
        return;
    }

    const btn = document.getElementById('btn-animate-rewire');
    btn.disabled = true;
    btn.textContent = 'Animating...';

    const steps = [0, 0.01, 0.02, 0.03, 0.05, 0.08, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.7, 1.0];
    for (const p of steps) {
        document.getElementById('slider-rewire').value = p;
        document.getElementById('val-rewire').textContent = p.toFixed(2);
        const result = computeNetworkMetrics(n, k, p);
        network = result.network;
        if (network && n <= MODE_EXACT_MAX) buildViz.setNetwork(network);
        updateMetricsFromResult(result);
        await sleep(600);
    }

    btn.disabled = false;
    btn.textContent = 'Animate Rewiring';
}

function updateMetricsFromResult(result) {
    document.getElementById('metric-clustering').textContent = result.clustering.toFixed(6);
    document.getElementById('metric-path').textContent = result.pathLength.toFixed(4);
    document.getElementById('metric-diameter').textContent =
        result.mode === 'analytical' ? `\u2248 ${result.diameter}` : result.diameter;
    document.getElementById('metric-edges').textContent = formatBigNumber(result.edges);
}

// ===== SPREAD TAB =====
function initSpreadTab() {
    spreadViz = new NetworkVisualizer('spread-canvas');

    document.getElementById('slider-beta').addEventListener('input', (e) => {
        document.getElementById('val-beta').textContent = parseFloat(e.target.value).toFixed(2);
    });
    document.getElementById('slider-gamma').addEventListener('input', (e) => {
        document.getElementById('val-gamma').textContent = parseFloat(e.target.value).toFixed(2);
    });
    document.getElementById('slider-boost').addEventListener('input', (e) => {
        document.getElementById('val-boost').textContent = parseFloat(e.target.value).toFixed(2);
    });
    document.getElementById('slider-initial').addEventListener('input', (e) => {
        document.getElementById('val-initial').textContent = e.target.value;
    });

    document.getElementById('btn-start-spread').addEventListener('click', startEpidemic);
    document.getElementById('btn-pause-spread').addEventListener('click', pauseEpidemic);
    document.getElementById('btn-reset-spread').addEventListener('click', resetEpidemic);

    document.querySelectorAll('[id^="btn-compare-"]').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('[id^="btn-compare-"]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const p = parseFloat(btn.dataset.p);
            // Use a reasonable N for spread simulation
            const n = Math.min(parseInt(document.getElementById('input-nodes').value) || 40, MODE_EXACT_MAX);
            const k = Math.min(parseInt(document.getElementById('input-neighbors').value) || 4, n - 1);
            network = new SmallWorldNetwork(n, k, p);
            buildViz.setNetwork(network);
            spreadViz.setNetwork(network);
            resetEpidemicUI();
        });
    });

    initSIRChart();
}

function initSIRChart() {
    const ctx = document.getElementById('sir-chart').getContext('2d');
    sirChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [
                {
                    label: 'Susceptible',
                    data: [],
                    borderColor: '#4a9eff',
                    backgroundColor: 'rgba(74, 158, 255, 0.1)',
                    fill: true, tension: 0.3, pointRadius: 0
                },
                {
                    label: 'Infected',
                    data: [],
                    borderColor: '#f87171',
                    backgroundColor: 'rgba(248, 113, 113, 0.1)',
                    fill: true, tension: 0.3, pointRadius: 0
                },
                {
                    label: 'Recovered',
                    data: [],
                    borderColor: '#4ade80',
                    backgroundColor: 'rgba(74, 222, 128, 0.1)',
                    fill: true, tension: 0.3, pointRadius: 0
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: '#94a3b8', font: { size: 11 } } }
            },
            scales: {
                x: {
                    title: { display: true, text: 'Time Step', color: '#64748b' },
                    ticks: { color: '#64748b' },
                    grid: { color: 'rgba(255,255,255,0.05)' }
                },
                y: {
                    title: { display: true, text: 'Population', color: '#64748b' },
                    ticks: { color: '#64748b' },
                    grid: { color: 'rgba(255,255,255,0.05)' }
                }
            }
        }
    });
}

function startEpidemic() {
    // Epidemic requires a real graph — cap at sampled max
    const rawN = parseInt(document.getElementById('input-nodes').value) || 40;
    const n = Math.min(rawN, MODE_EXACT_MAX);
    const k = Math.min(parseInt(document.getElementById('input-neighbors').value) || 4, n - 1);

    if (rawN > MODE_EXACT_MAX) {
        // Get the active compare button's p, or use slider
        const activeCompare = document.querySelector('[id^="btn-compare-"].active');
        const p = activeCompare ? parseFloat(activeCompare.dataset.p) : parseFloat(document.getElementById('slider-rewire').value);
        network = new SmallWorldNetwork(n, k, p);
        spreadViz.setNetwork(network);
    } else if (!network) {
        generateNetwork();
    }

    spreadViz.setNetwork(network);

    const beta = parseFloat(document.getElementById('slider-beta').value);
    const gamma = parseFloat(document.getElementById('slider-gamma').value);
    const boost = parseFloat(document.getElementById('slider-boost').value);
    const initial = parseInt(document.getElementById('slider-initial').value);

    simulation = new EpidemicSimulation(network);
    simulation.beta = beta;
    simulation.gamma = gamma;
    simulation.boostFactor = boost;
    simulation.initialize(initial);

    document.getElementById('stat-r0').textContent = simulation.getR0().toFixed(2);

    sirChart.data.labels = [];
    sirChart.data.datasets.forEach(ds => ds.data = []);

    updateSpreadUI(simulation.states, simulation.history, 0);

    simulation.onStep = (states, history, timestep) => {
        updateSpreadUI(states, history, timestep);
    };
    simulation.onComplete = () => {
        document.getElementById('btn-start-spread').textContent = 'Start Epidemic';
    };

    simulation.start(150);
    document.getElementById('btn-start-spread').textContent = 'Running...';
}

function pauseEpidemic() {
    if (simulation && simulation.running) {
        const paused = simulation.pause();
        document.getElementById('btn-pause-spread').textContent = paused ? 'Resume' : 'Pause';
    }
}

function resetEpidemic() {
    if (simulation) simulation.stop();
    resetEpidemicUI();
}

function resetEpidemicUI() {
    document.getElementById('stat-susceptible').textContent = '\u2014';
    document.getElementById('stat-infected').textContent = '\u2014';
    document.getElementById('stat-recovered').textContent = '\u2014';
    document.getElementById('stat-timestep').textContent = '0';
    document.getElementById('stat-r0').textContent = '\u2014';
    document.getElementById('stat-reinfections').textContent = '0';
    document.getElementById('stat-max-infections').textContent = '0';
    document.getElementById('btn-start-spread').textContent = 'Start Epidemic';
    document.getElementById('btn-pause-spread').textContent = 'Pause';
    if (spreadViz) {
        spreadViz.nodeStates = null;
        spreadViz.nodeInfectionCounts = null;
    }
    if (sirChart) {
        sirChart.data.labels = [];
        sirChart.data.datasets.forEach(ds => ds.data = []);
        sirChart.update('none');
    }
}

function updateSpreadUI(states, history, timestep) {
    const counts = history[history.length - 1];
    document.getElementById('stat-susceptible').textContent = counts.S;
    document.getElementById('stat-infected').textContent = counts.I;
    document.getElementById('stat-recovered').textContent = counts.R;
    document.getElementById('stat-timestep').textContent = timestep;
    document.getElementById('stat-reinfections').textContent = counts.reinfections;
    document.getElementById('stat-max-infections').textContent = counts.maxInfections;
    spreadViz.setNodeStates(states, simulation ? simulation.infectionCount : null);

    sirChart.data.labels.push(timestep);
    sirChart.data.datasets[0].data.push(counts.S);
    sirChart.data.datasets[1].data.push(counts.I);
    sirChart.data.datasets[2].data.push(counts.R);
    sirChart.update('none');
}

// ===== ANALYZE TAB =====
function initAnalyzeTab() {
    document.getElementById('btn-run-analysis').addEventListener('click', runAnalysis);
    document.getElementById('btn-find-path').addEventListener('click', findShortestPath);
    initWSChart();
}

function initWSChart() {
    const ctx = document.getElementById('ws-chart').getContext('2d');
    wsChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [
                {
                    label: 'C(p)/C(0) \u2014 Clustering',
                    data: [],
                    borderColor: '#4a9eff',
                    backgroundColor: 'rgba(74, 158, 255, 0.1)',
                    borderWidth: 2.5, tension: 0.3,
                    pointRadius: 4, pointBackgroundColor: '#4a9eff'
                },
                {
                    label: 'L(p)/L(0) \u2014 Path Length',
                    data: [],
                    borderColor: '#f472b6',
                    backgroundColor: 'rgba(244, 114, 182, 0.1)',
                    borderWidth: 2.5, tension: 0.3,
                    pointRadius: 4, pointBackgroundColor: '#f472b6'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: '#cbd5e1', font: { size: 12 } } },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.9)',
                    borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1
                }
            },
            scales: {
                x: {
                    type: 'logarithmic',
                    title: { display: true, text: 'Rewiring Probability (p)', color: '#94a3b8', font: { size: 13 } },
                    ticks: { color: '#64748b' },
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    min: 0.001, max: 1
                },
                y: {
                    title: { display: true, text: 'Normalized Value', color: '#94a3b8', font: { size: 13 } },
                    ticks: { color: '#64748b' },
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    min: 0, max: 1.1
                }
            }
        }
    });
}

async function runAnalysis() {
    const n = parseInt(document.getElementById('analyze-nodes').value);
    const k = parseInt(document.getElementById('analyze-neighbors').value);
    const trials = parseInt(document.getElementById('analyze-trials').value);

    const btn = document.getElementById('btn-run-analysis');
    const progressBar = document.getElementById('analysis-progress');
    const progressFill = document.getElementById('analysis-progress-fill');

    btn.disabled = true;
    btn.textContent = 'Computing...';
    progressBar.style.display = 'block';

    const pValues = [0.001, 0.003, 0.005, 0.008,
                     0.01, 0.02, 0.03, 0.05, 0.08,
                     0.1, 0.15, 0.2, 0.3, 0.5, 0.8, 1.0];

    // Baseline at p=0
    let baseC = 0, baseL = 0;
    for (let t = 0; t < trials; t++) {
        const m = SmallWorldNetwork.computeMetrics(n, k, 0);
        baseC += m.clustering;
        baseL += m.pathLength;
    }
    baseC /= trials;
    baseL /= trials;

    const clusteringData = [];
    const pathData = [];
    const labels = [];

    for (let i = 0; i < pValues.length; i++) {
        const p = pValues[i];
        let avgC = 0, avgL = 0;
        for (let t = 0; t < trials; t++) {
            const m = SmallWorldNetwork.computeMetrics(n, k, p);
            avgC += m.clustering;
            avgL += m.pathLength;
        }
        avgC /= trials;
        avgL /= trials;

        labels.push(p);
        clusteringData.push(baseC > 0 ? avgC / baseC : 0);
        pathData.push(baseL > 0 ? avgL / baseL : 0);

        progressFill.style.width = ((i + 1) / pValues.length * 100) + '%';
        await sleep(10);
    }

    wsChart.data.labels = labels;
    wsChart.data.datasets[0].data = clusteringData;
    wsChart.data.datasets[1].data = pathData;
    wsChart.update();

    btn.disabled = false;
    btn.textContent = 'Run Analysis';
    progressBar.style.display = 'none';
}

function findShortestPath() {
    if (!network) {
        const n = parseInt(document.getElementById('input-nodes').value) || 40;
        if (n > MODE_SAMPLED_MAX) {
            const resultDiv = document.getElementById('path-result');
            resultDiv.style.display = 'block';
            const k = parseInt(document.getElementById('input-neighbors').value) || 4;
            const p = parseFloat(document.getElementById('slider-rewire').value);
            const estL = AnalyticalWS.pathLength(n, k, p);
            resultDiv.innerHTML = `<strong>Analytical estimate:</strong> In a network of ${formatBigNumber(n)} nodes with K=${formatBigNumber(k)} and p=${p}, the expected shortest path between any two nodes is <strong>\u2248 ${estL.toFixed(2)} hops</strong>.`;
            return;
        }
        generateNetwork();
    }

    if (!network) {
        document.getElementById('path-result').style.display = 'block';
        document.getElementById('path-result').innerHTML = '<strong>Analytical mode:</strong> Generate a smaller network (N \u2264 10,000) for exact path finding.';
        return;
    }

    const from = parseInt(document.getElementById('input-from').value);
    const to = parseInt(document.getElementById('input-to').value);
    const resultDiv = document.getElementById('path-result');

    if (from < 0 || from >= network.n || to < 0 || to >= network.n) {
        resultDiv.style.display = 'block';
        resultDiv.innerHTML = `<strong>Error:</strong> Node IDs must be between 0 and ${network.n - 1}.`;
        return;
    }

    if (from === to) {
        resultDiv.style.display = 'block';
        resultDiv.innerHTML = `<strong>Same node!</strong> Distance is 0.`;
        return;
    }

    const path = network.shortestPath(from, to);
    resultDiv.style.display = 'block';

    if (!path) {
        resultDiv.innerHTML = `<strong>No path found!</strong> Nodes ${from} and ${to} are not connected.`;
        return;
    }

    const degrees = path.length - 1;
    let html = `<strong>${degrees} degree${degrees !== 1 ? 's' : ''} of separation</strong> between node ${from} and node ${to}.`;

    // Only show full path visualization for short paths
    if (path.length <= 30) {
        html += `<div class="path-nodes">`;
        for (let i = 0; i < path.length; i++) {
            const cls = i === 0 ? 'start' : (i === path.length - 1 ? 'end' : '');
            html += `<span class="path-node ${cls}">${path[i]}</span>`;
            if (i < path.length - 1) html += `<span class="path-arrow">\u2192</span>`;
        }
        html += `</div>`;
    } else {
        html += `<p style="color:#94a3b8;margin-top:8px;">Path: ${path[0]} \u2192 ... \u2192 ${path[path.length-1]} (${degrees} hops, too long to display all nodes)</p>`;
    }

    resultDiv.innerHTML = html;

    // Highlight on visualizer if small enough
    if (network.n <= MODE_EXACT_MAX) {
        buildViz.highlightShortestPath(path);
    }
}

// ===== Math Rendering =====
function renderMath() {
    const clusteringEl = document.getElementById('math-clustering');
    if (clusteringEl) {
        katex.render('C_i = \\frac{2 \\cdot |\\{e_{jk}\\}|}{k_i(k_i - 1)}', clusteringEl, { displayMode: true });
    }
    const pathEl = document.getElementById('math-path');
    if (pathEl) {
        katex.render('L \\sim \\frac{\\ln N}{\\ln \\langle k \\rangle}', pathEl, { displayMode: true });
    }
}

// ===== Utilities =====
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
