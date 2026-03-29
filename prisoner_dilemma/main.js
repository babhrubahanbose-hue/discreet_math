// Main UI controller for Prisoner's Dilemma simulation

// DOM Elements
const navTabs = document.querySelectorAll('.nav-tab');
const navBtns = document.querySelectorAll('.nav-btn');
const sections = {
    rules: document.getElementById('rules'),
    species: document.getElementById('species'),
    simulation: document.getElementById('simulation'),
    results: document.getElementById('results'),
    explanation: document.getElementById('explanation')
};

const startBtn = document.getElementById('startBtn');
const nextGenBtn = document.getElementById('nextGenBtn');
const skipToEndBtn = document.getElementById('skipToEndBtn');
const viewResultsBtn = document.getElementById('viewResultsBtn');
const restartBtn = document.getElementById('restartBtn');
const progressModal = document.getElementById('progressModal');
const simProgressFill = document.getElementById('simProgressFill');
const simProgressText = document.getElementById('simProgressText');
const generationNumber = document.getElementById('generationNumber');
const totalPopulation = document.getElementById('totalPopulation');
const populationDisplay = document.getElementById('populationDisplay');
const chartLegend = document.getElementById('chartLegend');
const finalRankings = document.getElementById('finalRankings');

// State
let universe = null;
let chart = null;
let isRunning = false;

// Strategy colors matching CSS variables
const STRATEGY_COLORS = {
    AlwaysCooperate: '#4ade80',
    AlwaysDefect: '#f87171',
    TitForTat: '#4a9eff',
    TitForTwoTats: '#a78bfa',
    TatForTit: '#fbbf24',
    TatForTwoTits: '#f97316',
    FullyRandom: '#888888',
    SemiRandomCooperating: '#22d3d8',
    SemiRandomDefecting: '#ec4899',
    Predator: '#8b5cf6'
};

// Section navigation
function showSection(sectionName) {
    // Hide all sections
    Object.values(sections).forEach(section => {
        section.classList.add('hidden');
    });

    // Show target section
    if (sections[sectionName]) {
        sections[sectionName].classList.remove('hidden');
    }

    // Update nav tabs
    navTabs.forEach(tab => {
        tab.classList.toggle('active', tab.dataset.section === sectionName);
    });
}

// Navigation event listeners
navTabs.forEach(tab => {
    tab.addEventListener('click', () => {
        showSection(tab.dataset.section);
    });
});

navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        showSection(btn.dataset.section);
    });
});

// Initialize universe
function initializeUniverse() {
    universe = new Universe();
    universe.initialize();
    updatePopulationDisplay();
}

// Update population display
function updatePopulationDisplay() {
    if (!universe) return;

    const stats = universe.getStats();
    generationNumber.textContent = stats.generation;

    let html = '';
    const maxPop = Math.max(...Object.values(stats.counts), 1);

    for (const name of STRATEGY_NAMES) {
        const count = stats.counts[name];
        const info = STRATEGY_INFO[name];
        const percentage = (count / 1000) * 100;
        const barWidth = (count / maxPop) * 100;

        html += `
            <div class="population-bar-container">
                <span class="population-label">${info.shortName}</span>
                <div class="population-bar-wrapper">
                    <div class="population-bar"
                         style="width: ${barWidth}%; background-color: ${info.color}">
                    </div>
                    <span class="population-count">${count}</span>
                </div>
            </div>
        `;
    }

    populationDisplay.innerHTML = html;
}

// Run next generation
function runNextGeneration() {
    if (!universe || isRunning) return;

    isRunning = true;
    nextGenBtn.disabled = true;
    skipToEndBtn.disabled = true;

    // Use setTimeout to allow UI update
    setTimeout(() => {
        universe.runGeneration();
        updatePopulationDisplay();

        isRunning = false;
        nextGenBtn.disabled = false;
        skipToEndBtn.disabled = false;
    }, 10);
}

// Skip to generation 50
function skipToEnd() {
    if (!universe || isRunning) return;

    isRunning = true;
    progressModal.classList.remove('hidden');

    const targetGen = 50;
    const currentGen = universe.generation;
    const remaining = targetGen - currentGen;

    if (remaining <= 0) {
        progressModal.classList.add('hidden');
        showSection('results');
        renderChart();
        renderFinalRankings();
        isRunning = false;
        return;
    }

    let completed = 0;

    function runBatch() {
        const batchSize = 1;
        for (let i = 0; i < batchSize && completed < remaining; i++) {
            universe.runGeneration();
            completed++;
        }

        const progress = (completed / remaining) * 100;
        simProgressFill.style.width = `${progress}%`;
        simProgressText.textContent = `Generation ${universe.generation} of ${targetGen}`;

        if (completed < remaining) {
            setTimeout(runBatch, 0);
        } else {
            progressModal.classList.add('hidden');
            updatePopulationDisplay();
            showSection('results');
            renderChart();
            renderFinalRankings();
            isRunning = false;
        }
    }

    setTimeout(runBatch, 10);
}

// Render population chart
function renderChart() {
    const history = universe.getHistory();
    const ctx = document.getElementById('populationChart').getContext('2d');

    // Destroy existing chart
    if (chart) {
        chart.destroy();
    }

    // Prepare datasets
    const datasets = STRATEGY_NAMES.map(name => ({
        label: STRATEGY_INFO[name].shortName,
        data: history.map(h => h.counts[name]),
        borderColor: STRATEGY_COLORS[name],
        backgroundColor: STRATEGY_COLORS[name] + '20',
        borderWidth: 2,
        fill: false,
        tension: 0.2,
        pointRadius: 0
    }));

    chart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: history.map(h => h.generation),
            datasets: datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                intersect: false,
                mode: 'index'
            },
            scales: {
                x: {
                    title: {
                        display: true,
                        text: 'Generation',
                        color: '#888'
                    },
                    ticks: { color: '#888' },
                    grid: { color: 'rgba(255, 255, 255, 0.1)' }
                },
                y: {
                    title: {
                        display: true,
                        text: 'Population',
                        color: '#888'
                    },
                    ticks: { color: '#888' },
                    grid: { color: 'rgba(255, 255, 255, 0.1)' },
                    min: 0,
                    max: 1000
                }
            },
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `${context.dataset.label}: ${context.raw}`;
                        }
                    }
                }
            }
        }
    });

    // Render custom legend
    chartLegend.innerHTML = STRATEGY_NAMES.map(name => `
        <div class="legend-item">
            <div class="legend-color" style="background-color: ${STRATEGY_COLORS[name]}"></div>
            <span>${STRATEGY_INFO[name].shortName}</span>
        </div>
    `).join('');
}

// Render final rankings
function renderFinalRankings() {
    const rankings = universe.getSpeciesRankings();

    finalRankings.innerHTML = rankings.map((r, i) => `
        <div class="stat">
            <span class="stat-label">
                #${i + 1} ${STRATEGY_INFO[r.name].name}
            </span>
            <span class="stat-value" style="color: ${STRATEGY_COLORS[r.name]}">
                ${r.count} individuals
            </span>
        </div>
    `).join('');
}

// Event listeners
startBtn.addEventListener('click', () => {
    initializeUniverse();
    showSection('simulation');
});

nextGenBtn.addEventListener('click', runNextGeneration);
skipToEndBtn.addEventListener('click', skipToEnd);

viewResultsBtn.addEventListener('click', () => {
    showSection('results');
    renderChart();
    renderFinalRankings();
});

restartBtn.addEventListener('click', () => {
    initializeUniverse();
    showSection('simulation');
});

// Initialize on load
document.addEventListener('DOMContentLoaded', () => {
    // Show rules section by default
    showSection('rules');
});
