/**
 * Small World Network - SIR Epidemic Simulation with Reinfection
 *
 * Key mechanics:
 *   - Recovered individuals are NOT immune — they can be reinfected.
 *   - Each successive infection makes a person MORE susceptible.
 *     Their personal susceptibility = min(1, beta * (1 + boostFactor * infectionCount)).
 *   - For any (infected_i → neighbor_j) pair, the actual transmission probability is:
 *       P = max(beta, susceptibility_j)
 *     i.e. the greater of the base transmission rate and the target's
 *     accumulated vulnerability.
 */

class EpidemicSimulation {
    constructor(network) {
        this.network = network;
        this.n = network.n;
        this.states = new Array(this.n).fill('S');       // 'S', 'I', 'R'
        this.infectionCount = new Uint16Array(this.n);   // how many times each node has been infected
        this.beta = 0.3;          // base transmission probability
        this.gamma = 0.1;         // recovery probability per time step
        this.boostFactor = 0.5;   // how much each prior infection increases susceptibility
        this.timestep = 0;
        this.history = [];        // [{S, I, R, reinfections, maxInfections}]
        this.totalReinfections = 0;
        this.running = false;
        this.paused = false;
        this.intervalId = null;

        // Callbacks
        this.onStep = null;
        this.onComplete = null;
    }

    /** Personal susceptibility of node j — grows with each past infection */
    susceptibility(j) {
        return Math.min(1, this.beta * (1 + this.boostFactor * this.infectionCount[j]));
    }

    reset() {
        this.states = new Array(this.n).fill('S');
        this.infectionCount = new Uint16Array(this.n);
        this.timestep = 0;
        this.history = [];
        this.totalReinfections = 0;
        this.running = false;
        this.paused = false;
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
    }

    initialize(numInfected = 1) {
        this.reset();

        // Shuffle indices and pick initial infected
        const indices = [];
        for (let i = 0; i < this.n; i++) indices.push(i);
        for (let i = indices.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [indices[i], indices[j]] = [indices[j], indices[i]];
        }
        for (let i = 0; i < Math.min(numInfected, this.n); i++) {
            this.states[indices[i]] = 'I';
            this.infectionCount[indices[i]] = 1;
        }

        this.recordState();
    }

    recordState() {
        let S = 0, I = 0, R = 0, maxInf = 0;
        for (let i = 0; i < this.n; i++) {
            const s = this.states[i];
            if (s === 'S') S++;
            else if (s === 'I') I++;
            else R++;
            if (this.infectionCount[i] > maxInf) maxInf = this.infectionCount[i];
        }
        this.history.push({
            S, I, R,
            reinfections: this.totalReinfections,
            maxInfections: maxInf
        });
    }

    step() {
        const newStates = [...this.states];
        let stepReinfections = 0;

        for (let i = 0; i < this.n; i++) {
            if (this.states[i] !== 'I') continue;

            // --- Try to infect / reinfect neighbors ---
            for (const j of this.network.adj[i]) {
                // Can infect Susceptible OR Recovered nodes
                if (this.states[j] === 'S' || this.states[j] === 'R') {
                    // Transmission prob = max(base beta, target's personal susceptibility)
                    const pTransmit = Math.max(this.beta, this.susceptibility(j));

                    if (Math.random() < pTransmit) {
                        const wasRecovered = this.states[j] === 'R';
                        newStates[j] = 'I';
                        this.infectionCount[j]++;
                        if (wasRecovered) stepReinfections++;
                    }
                }
            }

            // --- Try to recover ---
            if (Math.random() < this.gamma) {
                newStates[i] = 'R';
            }
        }

        this.totalReinfections += stepReinfections;
        this.states = newStates;
        this.timestep++;
        this.recordState();

        // Epidemic ends when no one is infected
        const current = this.history[this.history.length - 1];
        return current.I > 0;
    }

    start(speed = 200) {
        this.running = true;
        this.paused = false;

        this.intervalId = setInterval(() => {
            if (this.paused) return;

            const continuing = this.step();
            this.onStep?.(this.states, this.history, this.timestep);

            if (!continuing) {
                this.stop();
                this.onComplete?.(this.history);
            }
        }, speed);
    }

    pause() {
        this.paused = !this.paused;
        return this.paused;
    }

    stop() {
        this.running = false;
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
    }

    getCounts() {
        if (this.history.length === 0) return { S: this.n, I: 0, R: 0, reinfections: 0, maxInfections: 0 };
        return this.history[this.history.length - 1];
    }

    getR0() {
        let totalDegree = 0;
        for (let i = 0; i < this.n; i++) {
            totalDegree += this.network.degree(i);
        }
        const avgDegree = totalDegree / this.n;
        return (this.beta * avgDegree) / this.gamma;
    }
}
