// Tournament and match simulation for Prisoner's Dilemma

// Payoff matrix: [row player payoff, column player payoff]
// Row: player A's move, Column: player B's move
const PAYOFF_MATRIX = {
    'CC': [3, 3],  // Both cooperate
    'CD': [0, 5],  // A cooperates, B defects
    'DC': [5, 0],  // A defects, B cooperates
    'DD': [1, 1]   // Both defect
};

// Match configuration
const MIN_ROUNDS = 100;
const END_PROBABILITY = 0.1;  // 10% chance to end after each round past MIN_ROUNDS (avg ~110 total)
const NOISE_PROBABILITY = 0.01;  // 1% chance of random move flip

// Apply noise to a move
function applyNoise(move) {
    if (Math.random() < NOISE_PROBABILITY) {
        return move === 'C' ? 'D' : 'C';
    }
    return move;
}

// Run a single match between two individuals
function runMatch(individual1, individual2) {
    const strategy1 = individual1.strategy;
    const strategy2 = individual2.strategy;

    // Reset strategies
    strategy1.reset?.();
    strategy2.reset?.();

    const history1 = [];  // Actual moves made by player 1
    const history2 = [];  // Actual moves made by player 2
    const perceived1 = []; // What player 1 thinks they played
    const perceived2 = []; // What player 2 thinks they played

    let totalScore1 = 0;
    let totalScore2 = 0;
    let rounds = 0;

    while (true) {
        rounds++;

        // Get intended moves
        let move1 = strategy1.getMove(history2, perceived1);
        let move2 = strategy2.getMove(history1, perceived2);

        // Store perceived moves (before noise)
        perceived1.push(move1);
        perceived2.push(move2);

        // Apply noise
        const actualMove1 = applyNoise(move1);
        const actualMove2 = applyNoise(move2);

        // Store actual moves
        history1.push(actualMove1);
        history2.push(actualMove2);

        // Calculate payoffs
        const key = actualMove1 + actualMove2;
        const [payoff1, payoff2] = PAYOFF_MATRIX[key];
        totalScore1 += payoff1;
        totalScore2 += payoff2;

        // Check if match should end (after MIN_ROUNDS)
        if (rounds >= MIN_ROUNDS) {
            if (Math.random() < END_PROBABILITY) {
                break;
            }
        }

        // Safety limit to prevent infinite loops
        if (rounds >= 5000) {
            break;
        }
    }

    // Return average scores
    return {
        score1: totalScore1 / rounds,
        score2: totalScore2 / rounds,
        rounds: rounds,
        totalScore1,
        totalScore2
    };
}

// Run a full tournament: every individual plays against every other individual
function runTournament(population) {
    const n = population.length;

    // Initialize scores
    for (const individual of population) {
        individual.totalScore = 0;
        individual.matchesPlayed = 0;
    }

    // Each individual plays against every other individual
    for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
            const result = runMatch(population[i], population[j]);

            population[i].totalScore += result.score1;
            population[i].matchesPlayed++;

            population[j].totalScore += result.score2;
            population[j].matchesPlayed++;
        }
    }

    // Calculate average scores
    for (const individual of population) {
        individual.averageScore = individual.matchesPlayed > 0
            ? individual.totalScore / individual.matchesPlayed
            : 0;
    }

    return population;
}

// Get tournament statistics
function getTournamentStats(population) {
    const stats = {};

    for (const name of STRATEGY_NAMES) {
        const individuals = population.filter(ind => ind.strategyName === name);
        stats[name] = {
            count: individuals.length,
            avgScore: individuals.length > 0
                ? individuals.reduce((sum, ind) => sum + ind.averageScore, 0) / individuals.length
                : 0
        };
    }

    return stats;
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        PAYOFF_MATRIX,
        MIN_ROUNDS,
        END_PROBABILITY,
        NOISE_PROBABILITY,
        runMatch,
        runTournament,
        getTournamentStats
    };
}
