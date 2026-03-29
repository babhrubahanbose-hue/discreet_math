// Universe management for Prisoner's Dilemma simulation

const INITIAL_POPULATION_PER_SPECIES = 100;
const TOTAL_POPULATION = 1000;
const MUTATION_PROBABILITY = 0.005;  // 0.5% chance offspring changes species

class Universe {
    constructor() {
        this.population = [];
        this.generation = 0;
        this.history = [];  // Population counts over generations
        this.nextId = 1;
    }

    // Initialize the universe with 100 individuals per species
    initialize() {
        this.population = [];
        this.generation = 0;
        this.history = [];
        this.nextId = 1;

        for (const strategyName of STRATEGY_NAMES) {
            for (let i = 0; i < INITIAL_POPULATION_PER_SPECIES; i++) {
                this.population.push(this.createIndividual(strategyName));
            }
        }

        // Record initial population counts
        this.recordHistory();
    }

    // Create a new individual
    createIndividual(strategyName, parentNetwork = null) {
        const individual = {
            id: this.nextId++,
            strategyName: strategyName,
            strategy: createStrategy(strategyName, parentNetwork),
            totalScore: 0,
            matchesPlayed: 0,
            averageScore: 0
        };
        return individual;
    }

    // Record current population counts
    recordHistory() {
        const counts = {};
        for (const name of STRATEGY_NAMES) {
            counts[name] = this.population.filter(ind => ind.strategyName === name).length;
        }
        this.history.push({
            generation: this.generation,
            counts: counts
        });
    }

    // Run one generation
    runGeneration() {
        // Run tournament
        runTournament(this.population);

        // Sort by average score (descending)
        this.population.sort((a, b) => b.averageScore - a.averageScore);

        // Cull bottom half
        const survivors = this.population.slice(0, Math.floor(TOTAL_POPULATION / 2));

        // Replicate top half
        const offspring = survivors.map(parent => this.replicate(parent));

        // New population
        this.population = [...survivors, ...offspring];

        // Increment generation
        this.generation++;

        // Record history
        this.recordHistory();

        return this.getStats();
    }

    // Replicate an individual
    replicate(parent) {
        // Check for species mutation
        if (Math.random() < MUTATION_PROBABILITY) {
            // Mutate to a random different species
            const otherSpecies = STRATEGY_NAMES.filter(s => s !== parent.strategyName);
            const newSpecies = otherSpecies[Math.floor(Math.random() * otherSpecies.length)];
            return this.createIndividual(newSpecies);
        }

        // Normal replication
        if (parent.strategyName === 'Predator' && parent.strategy.network) {
            // Predator offspring inherit mutated neural network
            const mutatedNetwork = parent.strategy.network.mutate(0.1, 0.3);
            return this.createIndividual('Predator', mutatedNetwork);
        }

        return this.createIndividual(parent.strategyName);
    }

    // Get current statistics
    getStats() {
        const stats = {
            generation: this.generation,
            counts: {},
            avgScores: {}
        };

        for (const name of STRATEGY_NAMES) {
            const individuals = this.population.filter(ind => ind.strategyName === name);
            stats.counts[name] = individuals.length;
            stats.avgScores[name] = individuals.length > 0
                ? individuals.reduce((sum, ind) => sum + ind.averageScore, 0) / individuals.length
                : 0;
        }

        return stats;
    }

    // Get population history for charting
    getHistory() {
        return this.history;
    }

    // Run multiple generations
    runGenerations(count, progressCallback = null) {
        for (let i = 0; i < count; i++) {
            this.runGeneration();
            if (progressCallback) {
                progressCallback(i + 1, count, this.getStats());
            }
        }
        return this.getStats();
    }

    // Get top performers
    getTopPerformers(count = 10) {
        return this.population
            .sort((a, b) => b.averageScore - a.averageScore)
            .slice(0, count)
            .map(ind => ({
                id: ind.id,
                strategy: ind.strategyName,
                avgScore: ind.averageScore
            }));
    }

    // Get species rankings
    getSpeciesRankings() {
        const stats = this.getStats();
        return STRATEGY_NAMES
            .map(name => ({
                name,
                count: stats.counts[name],
                avgScore: stats.avgScores[name]
            }))
            .sort((a, b) => b.count - a.count);
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        Universe,
        INITIAL_POPULATION_PER_SPECIES,
        TOTAL_POPULATION,
        MUTATION_PROBABILITY
    };
}
