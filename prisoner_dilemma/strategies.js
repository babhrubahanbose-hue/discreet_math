// All 10 strategies for the Prisoner's Dilemma game

const COOPERATE = 'C';
const DEFECT = 'D';

// Strategy definitions with metadata
const STRATEGY_INFO = {
    AlwaysCooperate: {
        id: 0,
        name: 'Always Cooperate',
        shortName: 'AllC',
        description: 'Always cooperates no matter what. The ultimate symbiote.',
        color: '#4ade80' // Green
    },
    AlwaysDefect: {
        id: 1,
        name: 'Always Defect',
        shortName: 'AllD',
        description: 'Always defects no matter what. The ultimate parasite.',
        color: '#f87171' // Red
    },
    TitForTat: {
        id: 2,
        name: 'Tit for Tat',
        shortName: 'TFT',
        description: 'Starts by cooperating, then mirrors opponent\'s last move.',
        color: '#4a9eff' // Blue
    },
    TitForTwoTats: {
        id: 3,
        name: 'Tit for Two Tats',
        shortName: 'TF2T',
        description: 'Defects only after two consecutive opponent defections.',
        color: '#a78bfa' // Purple
    },
    TatForTit: {
        id: 4,
        name: 'Tat for Tit',
        shortName: 'TaFT',
        description: 'Starts by defecting, then mirrors opponent\'s last move.',
        color: '#fbbf24' // Yellow
    },
    TatForTwoTits: {
        id: 5,
        name: 'Tat for Two Tits',
        shortName: 'Ta2T',
        description: 'Cooperates only after two consecutive opponent cooperations.',
        color: '#f97316' // Orange
    },
    FullyRandom: {
        id: 6,
        name: 'Fully Random',
        shortName: 'Rand',
        description: 'Randomly cooperates or defects with 50/50 probability.',
        color: '#888888' // Gray
    },
    SemiRandomCooperating: {
        id: 7,
        name: 'Semi-Random Cooperating',
        shortName: 'SRC',
        description: 'Cooperates 75% of the time, defects 25%.',
        color: '#22d3d8' // Cyan
    },
    SemiRandomDefecting: {
        id: 8,
        name: 'Semi-Random Defecting',
        shortName: 'SRD',
        description: 'Defects 75% of the time, cooperates 25%.',
        color: '#ec4899' // Pink
    },
    Predator: {
        id: 9,
        name: 'Predator',
        shortName: 'Pred',
        description: 'Uses a neural network to learn and adapt to opponents.',
        color: '#8b5cf6' // Violet
    }
};

// Strategy classes
class Strategy {
    constructor(name) {
        this.name = name;
        this.info = STRATEGY_INFO[name];
    }

    getMove(opponentHistory, ownHistory) {
        throw new Error('getMove must be implemented');
    }

    reset() {
        // Override if strategy has internal state
    }

    clone() {
        return new this.constructor();
    }
}

class AlwaysCooperate extends Strategy {
    constructor() {
        super('AlwaysCooperate');
    }

    getMove() {
        return COOPERATE;
    }
}

class AlwaysDefect extends Strategy {
    constructor() {
        super('AlwaysDefect');
    }

    getMove() {
        return DEFECT;
    }
}

class TitForTat extends Strategy {
    constructor() {
        super('TitForTat');
    }

    getMove(opponentHistory) {
        if (opponentHistory.length === 0) {
            return COOPERATE;
        }
        return opponentHistory[opponentHistory.length - 1];
    }
}

class TitForTwoTats extends Strategy {
    constructor() {
        super('TitForTwoTats');
    }

    getMove(opponentHistory) {
        const len = opponentHistory.length;
        if (len < 2) {
            return COOPERATE;
        }
        // Defect only if opponent defected in last two rounds
        if (opponentHistory[len - 1] === DEFECT && opponentHistory[len - 2] === DEFECT) {
            return DEFECT;
        }
        return COOPERATE;
    }
}

class TatForTit extends Strategy {
    constructor() {
        super('TatForTit');
    }

    getMove(opponentHistory) {
        if (opponentHistory.length === 0) {
            return DEFECT;
        }
        return opponentHistory[opponentHistory.length - 1];
    }
}

class TatForTwoTits extends Strategy {
    constructor() {
        super('TatForTwoTits');
    }

    getMove(opponentHistory) {
        const len = opponentHistory.length;
        if (len < 2) {
            return DEFECT;
        }
        // Cooperate only if opponent cooperated in last two rounds
        if (opponentHistory[len - 1] === COOPERATE && opponentHistory[len - 2] === COOPERATE) {
            return COOPERATE;
        }
        return DEFECT;
    }
}

class FullyRandom extends Strategy {
    constructor() {
        super('FullyRandom');
    }

    getMove() {
        return Math.random() < 0.5 ? COOPERATE : DEFECT;
    }
}

class SemiRandomCooperating extends Strategy {
    constructor() {
        super('SemiRandomCooperating');
    }

    getMove() {
        return Math.random() < 0.75 ? COOPERATE : DEFECT;
    }
}

class SemiRandomDefecting extends Strategy {
    constructor() {
        super('SemiRandomDefecting');
    }

    getMove() {
        return Math.random() < 0.25 ? COOPERATE : DEFECT;
    }
}

class Predator extends Strategy {
    constructor(neuralNetwork = null) {
        super('Predator');
        // Import NeuralNetwork if available, otherwise create stub
        if (typeof NeuralNetwork !== 'undefined') {
            this.network = neuralNetwork || new NeuralNetwork();
        } else {
            // Fallback if NeuralNetwork not loaded
            this.network = null;
        }
    }

    getMove(opponentHistory, ownHistory) {
        if (!this.network) {
            // Fallback to random if network not available
            return Math.random() < 0.5 ? COOPERATE : DEFECT;
        }

        const coopProb = this.network.getCooperationProbability(opponentHistory, ownHistory);
        return Math.random() < coopProb ? COOPERATE : DEFECT;
    }

    clone() {
        if (this.network) {
            return new Predator(this.network.clone());
        }
        return new Predator();
    }

    mutate() {
        if (this.network) {
            return new Predator(this.network.mutate(0.1, 0.3));
        }
        return new Predator();
    }
}

// Strategy factory
const STRATEGY_CLASSES = {
    AlwaysCooperate,
    AlwaysDefect,
    TitForTat,
    TitForTwoTats,
    TatForTit,
    TatForTwoTits,
    FullyRandom,
    SemiRandomCooperating,
    SemiRandomDefecting,
    Predator
};

const STRATEGY_NAMES = Object.keys(STRATEGY_CLASSES);

function createStrategy(name, neuralNetwork = null) {
    const StrategyClass = STRATEGY_CLASSES[name];
    if (!StrategyClass) {
        throw new Error(`Unknown strategy: ${name}`);
    }
    if (name === 'Predator') {
        return new Predator(neuralNetwork);
    }
    return new StrategyClass();
}

function getStrategyInfo(name) {
    return STRATEGY_INFO[name];
}

function getAllStrategyInfo() {
    return STRATEGY_INFO;
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        COOPERATE,
        DEFECT,
        STRATEGY_INFO,
        STRATEGY_NAMES,
        STRATEGY_CLASSES,
        createStrategy,
        getStrategyInfo,
        getAllStrategyInfo,
        AlwaysCooperate,
        AlwaysDefect,
        TitForTat,
        TitForTwoTats,
        TatForTit,
        TatForTwoTits,
        FullyRandom,
        SemiRandomCooperating,
        SemiRandomDefecting,
        Predator
    };
}
