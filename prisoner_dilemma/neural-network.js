// Simple feedforward neural network for Predator strategy
// Input: Last 10 opponent moves + last 10 own moves + aggregate features
// Hidden: 16 neurons with ReLU
// Output: Cooperation probability (sigmoid)

class NeuralNetwork {
    constructor(weights = null) {
        // Input size: 10 (opponent) + 10 (self) + 4 (aggregates) = 24
        // Hidden: 16 neurons
        // Output: 1 neuron
        this.inputSize = 24;
        this.hiddenSize = 16;
        this.outputSize = 1;

        if (weights) {
            this.weightsIH = weights.weightsIH;
            this.biasH = weights.biasH;
            this.weightsHO = weights.weightsHO;
            this.biasO = weights.biasO;
        } else {
            // Initialize with random weights
            this.weightsIH = this.randomMatrix(this.hiddenSize, this.inputSize);
            this.biasH = this.randomArray(this.hiddenSize);
            this.weightsHO = this.randomMatrix(this.outputSize, this.hiddenSize);
            this.biasO = this.randomArray(this.outputSize);
        }
    }

    randomMatrix(rows, cols) {
        const matrix = [];
        for (let i = 0; i < rows; i++) {
            matrix[i] = [];
            for (let j = 0; j < cols; j++) {
                // Xavier initialization
                matrix[i][j] = (Math.random() - 0.5) * Math.sqrt(2 / cols);
            }
        }
        return matrix;
    }

    randomArray(size) {
        const arr = [];
        for (let i = 0; i < size; i++) {
            arr[i] = (Math.random() - 0.5) * 0.1;
        }
        return arr;
    }

    relu(x) {
        return Math.max(0, x);
    }

    sigmoid(x) {
        return 1 / (1 + Math.exp(-Math.max(-500, Math.min(500, x))));
    }

    // Build input vector from move histories
    buildInput(opponentMoves, ownMoves) {
        const input = [];

        // Last 10 opponent moves (1 for C, 0 for D, 0.5 for missing)
        for (let i = 0; i < 10; i++) {
            const idx = opponentMoves.length - 10 + i;
            if (idx < 0) {
                input.push(0.5); // No history yet
            } else {
                input.push(opponentMoves[idx] === 'C' ? 1 : 0);
            }
        }

        // Last 10 own moves
        for (let i = 0; i < 10; i++) {
            const idx = ownMoves.length - 10 + i;
            if (idx < 0) {
                input.push(0.5);
            } else {
                input.push(ownMoves[idx] === 'C' ? 1 : 0);
            }
        }

        // Aggregate features
        const opponentCoopRate = opponentMoves.length > 0
            ? opponentMoves.filter(m => m === 'C').length / opponentMoves.length
            : 0.5;
        const ownCoopRate = ownMoves.length > 0
            ? ownMoves.filter(m => m === 'C').length / ownMoves.length
            : 0.5;

        // Recent cooperation rates (last 5 moves)
        const recentOpp = opponentMoves.slice(-5);
        const recentOwn = ownMoves.slice(-5);
        const recentOppCoopRate = recentOpp.length > 0
            ? recentOpp.filter(m => m === 'C').length / recentOpp.length
            : 0.5;
        const recentOwnCoopRate = recentOwn.length > 0
            ? recentOwn.filter(m => m === 'C').length / recentOwn.length
            : 0.5;

        input.push(opponentCoopRate);
        input.push(ownCoopRate);
        input.push(recentOppCoopRate);
        input.push(recentOwnCoopRate);

        return input;
    }

    // Forward pass
    forward(opponentMoves, ownMoves) {
        const input = this.buildInput(opponentMoves, ownMoves);

        // Hidden layer
        const hidden = [];
        for (let i = 0; i < this.hiddenSize; i++) {
            let sum = this.biasH[i];
            for (let j = 0; j < this.inputSize; j++) {
                sum += this.weightsIH[i][j] * input[j];
            }
            hidden[i] = this.relu(sum);
        }

        // Output layer
        let output = this.biasO[0];
        for (let i = 0; i < this.hiddenSize; i++) {
            output += this.weightsHO[0][i] * hidden[i];
        }

        return this.sigmoid(output);
    }

    // Get cooperation probability
    getCooperationProbability(opponentMoves, ownMoves) {
        return this.forward(opponentMoves, ownMoves);
    }

    // Create a mutated copy
    mutate(mutationRate = 0.1, mutationStrength = 0.3) {
        const newWeights = {
            weightsIH: this.mutateMatrix(this.weightsIH, mutationRate, mutationStrength),
            biasH: this.mutateArray(this.biasH, mutationRate, mutationStrength),
            weightsHO: this.mutateMatrix(this.weightsHO, mutationRate, mutationStrength),
            biasO: this.mutateArray(this.biasO, mutationRate, mutationStrength)
        };
        return new NeuralNetwork(newWeights);
    }

    mutateMatrix(matrix, rate, strength) {
        return matrix.map(row =>
            row.map(val =>
                Math.random() < rate
                    ? val + (Math.random() - 0.5) * strength
                    : val
            )
        );
    }

    mutateArray(arr, rate, strength) {
        return arr.map(val =>
            Math.random() < rate
                ? val + (Math.random() - 0.5) * strength
                : val
        );
    }

    // Clone the network
    clone() {
        return new NeuralNetwork({
            weightsIH: this.weightsIH.map(row => [...row]),
            biasH: [...this.biasH],
            weightsHO: this.weightsHO.map(row => [...row]),
            biasO: [...this.biasO]
        });
    }

    // Export weights for storage
    exportWeights() {
        return {
            weightsIH: this.weightsIH,
            biasH: this.biasH,
            weightsHO: this.weightsHO,
            biasO: this.biasO
        };
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { NeuralNetwork };
}
