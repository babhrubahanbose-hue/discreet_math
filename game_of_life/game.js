// Game state
let chart = null;
const INITIAL_WEALTH = 1_000_000;
const AUTO_PLAY_DELAY = 3000; // 3 seconds between auto-play steps
const ZERO_THRESHOLD = 1e-5; // Consider wealth "zero" below this

// Simulation state
let simulationState = {
    totalRounds: 0,
    currentRound: 0,
    currentWealth: INITIAL_WEALTH,
    previousWealth: INITIAL_WEALTH,
    wealthHistory: [INITIAL_WEALTH],
    ensembleHistory: [INITIAL_WEALTH],
    outcomes: [], // Array of {round, isHeads, multiplier, wealthBefore, wealthAfter}
    updateInterval: 0,
    isAutoPlay: false,
    autoPlayTimer: null
};

// DOM Elements
const acceptBtn = document.getElementById('acceptBtn');
const modal = document.getElementById('modal');
const roundBtns = document.querySelectorAll('.round-btn');
const rulesSection = document.getElementById('rules');
const gameSection = document.getElementById('game');
const resultsSection = document.getElementById('results');
const explanationSection = document.getElementById('explanation');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const currentWealthEl = document.getElementById('currentWealth');
const ensembleWealthEl = document.getElementById('ensembleWealth');
const finalWealthEl = document.getElementById('finalWealth');
const finalEnsembleEl = document.getElementById('finalEnsemble');
const whyLostBtn = document.getElementById('whyLostBtn');
const playAgainBtn = document.getElementById('playAgainBtn');
const continueBtn = document.getElementById('continueBtn');
const continueToEndBtn = document.getElementById('continueToEndBtn');
const detailedResultsBtn = document.getElementById('detailedResultsBtn');
const controlsSection = document.getElementById('gameControls');
const autoPlayStatus = document.getElementById('autoPlayStatus');

// Format currency
function formatCurrency(value) {
    if (value >= 1e15) {
        return '$' + (value / 1e15).toFixed(2) + ' quadrillion';
    } else if (value >= 1e12) {
        return '$' + (value / 1e12).toFixed(2) + ' trillion';
    } else if (value >= 1e9) {
        return '$' + (value / 1e9).toFixed(2) + ' billion';
    } else if (value >= 1e6) {
        return '$' + (value / 1e6).toFixed(2) + ' million';
    } else if (value >= 1e3) {
        return '$' + (value / 1e3).toFixed(2) + 'K';
    } else if (value >= 0.01) {
        return '$' + value.toFixed(2);
    } else if (value >= 1e-10) {
        return '$' + value.toExponential(2);
    } else {
        return '$0.00';
    }
}

// Play a single round - returns {newWealth, isHeads, multiplier}
function playRound(currentWealth) {
    const isHeads = Math.random() < 0.5;
    const multiplier = isHeads ? 1.5 : 0.6;
    return {
        newWealth: currentWealth * multiplier,
        isHeads: isHeads,
        multiplier: multiplier
    };
}

// Calculate ensemble average at a given step
function calculateEnsembleAverage(step) {
    return INITIAL_WEALTH * Math.pow(1.05, step);
}

// Run one 5% block of the simulation
function runNextBlock() {
    const state = simulationState;
    const targetRound = Math.min(
        state.currentRound + state.updateInterval,
        state.totalRounds
    );

    // Run rounds until we hit the next 5% checkpoint
    while (state.currentRound < targetRound) {
        state.currentRound++;
        const wealthBefore = state.currentWealth;
        const result = playRound(state.currentWealth);
        state.currentWealth = result.newWealth;

        // Record the outcome
        state.outcomes.push({
            round: state.currentRound,
            isHeads: result.isHeads,
            multiplier: result.multiplier,
            wealthBefore: wealthBefore,
            wealthAfter: state.currentWealth
        });

        state.wealthHistory.push(state.currentWealth);
        state.ensembleHistory.push(calculateEnsembleAverage(state.currentRound));
    }

    // Update display
    updateProgressDisplay();

    // Check if wealth has hit zero - if so, fast-forward to end
    if (state.currentWealth < ZERO_THRESHOLD && state.currentRound < state.totalRounds) {
        fastForwardToEnd();
        return true;
    }

    // Check if simulation is complete
    if (state.currentRound >= state.totalRounds) {
        finishSimulation();
        return true;
    }

    return false;
}

// Fast-forward remaining rounds when wealth is effectively zero
function fastForwardToEnd() {
    const state = simulationState;

    // Stop any auto-play timer
    if (state.autoPlayTimer) {
        clearInterval(state.autoPlayTimer);
        state.autoPlayTimer = null;
    }

    // Run remaining rounds instantly
    while (state.currentRound < state.totalRounds) {
        state.currentRound++;
        const wealthBefore = state.currentWealth;
        const result = playRound(state.currentWealth);
        state.currentWealth = result.newWealth;

        state.outcomes.push({
            round: state.currentRound,
            isHeads: result.isHeads,
            multiplier: result.multiplier,
            wealthBefore: wealthBefore,
            wealthAfter: state.currentWealth
        });

        state.wealthHistory.push(state.currentWealth);
        state.ensembleHistory.push(calculateEnsembleAverage(state.currentRound));
    }

    // Update display one final time
    updateProgressDisplay();

    // Show a message that we fast-forwarded
    autoPlayStatus.textContent = 'Wealth reached zero - fast-forwarded to end';
    autoPlayStatus.classList.remove('hidden');

    // Finish after a brief moment to show the message
    setTimeout(() => {
        finishSimulation();
    }, 1500);
}

// Update the progress display
function updateProgressDisplay() {
    const state = simulationState;
    const progress = (state.currentRound / state.totalRounds) * 100;
    const ensemble = calculateEnsembleAverage(state.currentRound);

    progressFill.style.width = progress + '%';
    progressText.textContent = `Round ${state.currentRound.toLocaleString()} of ${state.totalRounds.toLocaleString()} (${Math.round(progress)}%)`;

    // Determine if wealth went up or down compared to previous checkpoint
    const wealthChange = state.currentWealth > state.previousWealth ? 'up' : 'down';

    // Update wealth with pulse animation
    currentWealthEl.textContent = formatCurrency(state.currentWealth);
    currentWealthEl.classList.remove('pulse-up', 'pulse-down');
    void currentWealthEl.offsetWidth; // Force reflow to restart animation
    currentWealthEl.classList.add(`pulse-${wealthChange}`);

    // Update ensemble (always goes up)
    ensembleWealthEl.textContent = formatCurrency(ensemble);
    ensembleWealthEl.classList.remove('pulse-up');
    void ensembleWealthEl.offsetWidth;
    ensembleWealthEl.classList.add('pulse-up');

    // Update the change indicator
    const changeIndicator = document.getElementById('changeIndicator');
    if (changeIndicator) {
        const changePercent = wealthChange === 'up' ? '+50%' : '-40%';
        const changeClass = wealthChange === 'up' ? 'change-up' : 'change-down';
        changeIndicator.textContent = changePercent;
        changeIndicator.className = `change-indicator ${changeClass}`;
    }

    // Store current wealth for next comparison
    state.previousWealth = state.currentWealth;
}

// Start auto-play countdown
function startAutoPlayCountdown() {
    let countdown = AUTO_PLAY_DELAY / 1000;

    autoPlayStatus.classList.remove('hidden');
    updateCountdown(countdown);

    simulationState.autoPlayTimer = setInterval(() => {
        countdown--;
        if (countdown <= 0) {
            clearInterval(simulationState.autoPlayTimer);
            autoPlayStep();
        } else {
            updateCountdown(countdown);
        }
    }, 1000);
}

function updateCountdown(seconds) {
    autoPlayStatus.textContent = `Auto-continuing in ${seconds} seconds...`;
}

// Execute one auto-play step
function autoPlayStep() {
    if (!simulationState.isAutoPlay) return;

    const isComplete = runNextBlock();

    if (!isComplete && simulationState.isAutoPlay) {
        startAutoPlayCountdown();
    }
}

// Stop auto-play
function stopAutoPlay() {
    simulationState.isAutoPlay = false;
    if (simulationState.autoPlayTimer) {
        clearInterval(simulationState.autoPlayTimer);
        simulationState.autoPlayTimer = null;
    }
    autoPlayStatus.classList.add('hidden');
    continueBtn.classList.remove('hidden');
    continueToEndBtn.textContent = 'Continue to End';
}

// Finish the simulation and show results
function finishSimulation() {
    stopAutoPlay();
    controlsSection.classList.add('hidden');

    // Short delay to show final state before transitioning
    setTimeout(() => {
        gameSection.classList.add('hidden');
        resultsSection.classList.remove('hidden');

        const state = simulationState;
        finalWealthEl.textContent = formatCurrency(state.currentWealth);
        finalEnsembleEl.textContent = formatCurrency(calculateEnsembleAverage(state.totalRounds));

        // Render chart
        renderChart(state.wealthHistory, state.ensembleHistory);

        resultsSection.scrollIntoView({ behavior: 'smooth' });
    }, 500);
}

// Initialize simulation state
function initSimulation(totalRounds) {
    simulationState = {
        totalRounds: totalRounds,
        currentRound: 0,
        currentWealth: INITIAL_WEALTH,
        previousWealth: INITIAL_WEALTH,
        wealthHistory: [INITIAL_WEALTH],
        ensembleHistory: [INITIAL_WEALTH],
        outcomes: [],
        updateInterval: Math.max(1, Math.floor(totalRounds / 20)), // 5% intervals
        isAutoPlay: false,
        autoPlayTimer: null
    };
}

// Render the chart
function renderChart(wealthData, ensembleData) {
    const ctx = document.getElementById('wealthChart').getContext('2d');

    // Sample data points for performance (max 500 points)
    const maxPoints = 500;
    const step = Math.max(1, Math.floor(wealthData.length / maxPoints));

    const sampledWealth = [];
    const sampledEnsemble = [];
    const labels = [];

    for (let i = 0; i < wealthData.length; i += step) {
        sampledWealth.push(wealthData[i]);
        sampledEnsemble.push(ensembleData[i]);
        labels.push(i);
    }

    // Always include the last point
    if (labels[labels.length - 1] !== wealthData.length - 1) {
        sampledWealth.push(wealthData[wealthData.length - 1]);
        sampledEnsemble.push(ensembleData[ensembleData.length - 1]);
        labels.push(wealthData.length - 1);
    }

    // Destroy existing chart if any
    if (chart) {
        chart.destroy();
    }

    chart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Your Wealth',
                    data: sampledWealth,
                    borderColor: '#4a9eff',
                    backgroundColor: 'rgba(74, 158, 255, 0.1)',
                    borderWidth: 2,
                    fill: false,
                    pointRadius: 0,
                    tension: 0.1
                },
                {
                    label: 'Ensemble Average (Expected)',
                    data: sampledEnsemble,
                    borderColor: '#4ade80',
                    backgroundColor: 'rgba(74, 222, 128, 0.1)',
                    borderWidth: 2,
                    fill: false,
                    pointRadius: 0,
                    tension: 0.1
                }
            ]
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
                        text: 'Round',
                        color: '#888'
                    },
                    ticks: {
                        color: '#888'
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    }
                },
                y: {
                    type: 'logarithmic',
                    title: {
                        display: true,
                        text: 'Wealth ($, log scale)',
                        color: '#888'
                    },
                    ticks: {
                        color: '#888',
                        callback: function(value) {
                            return formatCurrency(value);
                        }
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    }
                }
            },
            plugins: {
                legend: {
                    labels: {
                        color: '#e4e4e4'
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return context.dataset.label + ': ' + formatCurrency(context.raw);
                        }
                    }
                }
            }
        }
    });
}

// Show explanation section
function showExplanation() {
    explanationSection.classList.remove('hidden');
    explanationSection.scrollIntoView({ behavior: 'smooth' });

    // Render math if KaTeX is available
    if (typeof renderMathInElement !== 'undefined') {
        renderMathInElement(explanationSection, {
            delimiters: [
                {left: "$$", right: "$$", display: true},
                {left: "$", right: "$", display: false}
            ]
        });
    }
}

// Reset game to initial state
function resetGame() {
    stopAutoPlay();

    rulesSection.classList.remove('hidden');
    gameSection.classList.add('hidden');
    resultsSection.classList.add('hidden');
    explanationSection.classList.add('hidden');
    progressFill.style.width = '0%';
    progressText.textContent = '0% complete';
    currentWealthEl.textContent = formatCurrency(INITIAL_WEALTH);
    ensembleWealthEl.textContent = formatCurrency(INITIAL_WEALTH);

    // Reset change indicator
    const changeIndicator = document.getElementById('changeIndicator');
    if (changeIndicator) {
        changeIndicator.textContent = '';
        changeIndicator.className = 'change-indicator';
    }

    // Reset controls
    controlsSection.classList.remove('hidden');
    continueBtn.classList.remove('hidden');
    continueToEndBtn.textContent = 'Continue to End';
    autoPlayStatus.classList.add('hidden');

    if (chart) {
        chart.destroy();
        chart = null;
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Start the game
function startGame(rounds) {
    modal.classList.add('hidden');
    rulesSection.classList.add('hidden');
    gameSection.classList.remove('hidden');
    controlsSection.classList.remove('hidden');
    continueBtn.classList.remove('hidden');
    autoPlayStatus.classList.add('hidden');
    continueToEndBtn.textContent = 'Continue to End';

    // Initialize simulation
    initSimulation(rounds);

    // Run first block immediately
    runNextBlock();
}

// Generate detailed results HTML and open in new tab
function showDetailedResults() {
    const state = simulationState;

    // Generate table rows
    let tableRows = '';
    for (const outcome of state.outcomes) {
        const outcomeText = outcome.isHeads ? 'Heads' : 'Tails';
        const outcomeClass = outcome.isHeads ? 'heads' : 'tails';
        const multiplierText = outcome.isHeads ? '×1.5 (+50%)' : '×0.6 (-40%)';

        tableRows += `
            <tr>
                <td>${outcome.round.toLocaleString()}</td>
                <td class="${outcomeClass}">${outcomeText}</td>
                <td>${multiplierText}</td>
                <td>${formatCurrency(outcome.wealthBefore)}</td>
                <td>${formatCurrency(outcome.wealthAfter)}</td>
                <td>${formatCurrency(calculateEnsembleAverage(outcome.round))}</td>
            </tr>
        `;
    }

    // Count heads and tails
    const headsCount = state.outcomes.filter(o => o.isHeads).length;
    const tailsCount = state.outcomes.length - headsCount;

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Detailed Results - Wealth Game</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #1a1a2e;
            color: #e4e4e4;
            padding: 2rem;
            line-height: 1.6;
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
        }
        h1 {
            color: #fff;
            margin-bottom: 0.5rem;
        }
        .subtitle {
            color: #888;
            margin-bottom: 2rem;
        }
        .summary {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 1rem;
            margin-bottom: 2rem;
        }
        .summary-card {
            background: rgba(255, 255, 255, 0.05);
            border-radius: 8px;
            padding: 1rem;
            text-align: center;
        }
        .summary-card .label {
            color: #888;
            font-size: 0.9rem;
            margin-bottom: 0.5rem;
        }
        .summary-card .value {
            font-size: 1.25rem;
            font-weight: bold;
        }
        .value.player { color: #4a9eff; }
        .value.ensemble { color: #4ade80; }
        .value.heads { color: #4ade80; }
        .value.tails { color: #f87171; }
        table {
            width: 100%;
            border-collapse: collapse;
            background: rgba(255, 255, 255, 0.05);
            border-radius: 8px;
            overflow: hidden;
        }
        th, td {
            padding: 0.75rem 1rem;
            text-align: left;
            border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }
        th {
            background: rgba(74, 158, 255, 0.2);
            color: #fff;
            font-weight: 600;
            position: sticky;
            top: 0;
        }
        tr:hover {
            background: rgba(255, 255, 255, 0.05);
        }
        .heads { color: #4ade80; font-weight: 600; }
        .tails { color: #f87171; font-weight: 600; }
        .table-container {
            max-height: 70vh;
            overflow-y: auto;
            border-radius: 8px;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>Detailed Results</h1>
        <p class="subtitle">Round-by-round breakdown of all coin flips and wealth changes</p>

        <div class="summary">
            <div class="summary-card">
                <div class="label">Rounds Played</div>
                <div class="value">${state.currentRound.toLocaleString()} / ${state.totalRounds.toLocaleString()}</div>
            </div>
            <div class="summary-card">
                <div class="label">Heads (×1.5)</div>
                <div class="value heads">${headsCount.toLocaleString()} (${((headsCount / state.outcomes.length) * 100).toFixed(1)}%)</div>
            </div>
            <div class="summary-card">
                <div class="label">Tails (×0.6)</div>
                <div class="value tails">${tailsCount.toLocaleString()} (${((tailsCount / state.outcomes.length) * 100).toFixed(1)}%)</div>
            </div>
            <div class="summary-card">
                <div class="label">Starting Wealth</div>
                <div class="value">${formatCurrency(INITIAL_WEALTH)}</div>
            </div>
            <div class="summary-card">
                <div class="label">Your Current Wealth</div>
                <div class="value player">${formatCurrency(state.currentWealth)}</div>
            </div>
            <div class="summary-card">
                <div class="label">Expected (Ensemble Avg)</div>
                <div class="value ensemble">${formatCurrency(calculateEnsembleAverage(state.currentRound))}</div>
            </div>
        </div>

        <div class="table-container">
            <table>
                <thead>
                    <tr>
                        <th>Round</th>
                        <th>Outcome</th>
                        <th>Multiplier</th>
                        <th>Wealth Before</th>
                        <th>Wealth After</th>
                        <th>Ensemble Avg</th>
                    </tr>
                </thead>
                <tbody>
                    ${tableRows}
                </tbody>
            </table>
        </div>
    </div>
</body>
</html>
    `;

    // Open in new tab using Blob URL
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
}

// Event Listeners
acceptBtn.addEventListener('click', () => {
    modal.classList.remove('hidden');
});

roundBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const rounds = parseInt(btn.dataset.rounds);
        startGame(rounds);
    });
});

// Close modal when clicking outside
modal.addEventListener('click', (e) => {
    if (e.target === modal) {
        modal.classList.add('hidden');
    }
});

// Continue button - advance to next 5%
continueBtn.addEventListener('click', () => {
    runNextBlock();
});

// Continue to End button - auto-play with 7 second intervals
continueToEndBtn.addEventListener('click', () => {
    if (simulationState.isAutoPlay) {
        // Stop auto-play
        stopAutoPlay();
    } else {
        // Start auto-play
        simulationState.isAutoPlay = true;
        continueBtn.classList.add('hidden');
        continueToEndBtn.textContent = 'Pause Auto-Play';
        startAutoPlayCountdown();
    }
});

whyLostBtn.addEventListener('click', (e) => {
    e.preventDefault();
    showExplanation();
});

// Detailed results button - open new tab with all outcomes
detailedResultsBtn.addEventListener('click', () => {
    showDetailedResults();
});

playAgainBtn.addEventListener('click', resetGame);
