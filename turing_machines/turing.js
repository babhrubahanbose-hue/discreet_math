// turing.js — Turing Machine simulation engine for the educational game
// Specification: single tape, infinite in one direction (right).
// Symbols: '.' (blank) and '|' (mark).
// A positive integer N is N consecutive '|' symbols surrounded by '.'.
// Successive function inputs separated by single '.'.
// End of inputs: 2+ '.' symbols.
// Rule tuple: (currentState, v_O, v_N, s_N, d)
//   v_O  = value currently read ('.' or '|')
//   v_N  = value to write
//   s_N  = new state (string)
//   d    = direction: 0 stay, 1 right, -1 left

// ---------------------------------------------------------------------------
// TuringMachine
// ---------------------------------------------------------------------------

class TuringMachine {
    /**
     * @param {Array} rules - Array of {state, read, write, nextState, dir}
     * @param {string|Array} initialTape - e.g. "..|||.||.." or array of chars
     * @param {string} initialState - starting state name
     * @param {number} headPosition - starting head index on the tape
     */
    constructor(rules, initialTape, initialState, headPosition = 0) {
        this.rules = rules.map(r => ({
            state: String(r.state),
            read: r.read,
            write: r.write,
            nextState: String(r.nextState),
            dir: r.dir
        }));

        if (typeof initialTape === 'string') {
            this._initialTape = initialTape.split('');
        } else {
            this._initialTape = initialTape.slice();
        }

        this._initialState = String(initialState);
        this._initialHead = headPosition;

        this.reset();
    }

    /** Reset the machine to its initial configuration. */
    reset() {
        this.tape = this._initialTape.slice();
        this.state = this._initialState;
        this.headPos = this._initialHead;
        this.halted = false;
        this.steps = 0;
        this.history = [];
    }

    /**
     * Ensure headPos is valid — extend tape with blanks if necessary.
     * The tape is infinite to the right; we also allow the head to be at
     * position 0 but never negative (infinite in one direction only).
     */
    _ensureTape() {
        while (this.headPos >= this.tape.length) {
            this.tape.push('.');
        }
        if (this.headPos < 0) {
            this.headPos = 0; // clamp — tape is infinite only to the right
        }
    }

    /**
     * Find the matching rule for current (state, symbol).
     * Returns the rule object or null if no rule matches (halt).
     */
    _findRule() {
        this._ensureTape();
        const sym = this.tape[this.headPos];
        return this.rules.find(
            r => r.state === this.state && r.read === sym
        ) || null;
    }

    /**
     * Execute one step.
     * @returns {{state, headPos, tape, halted, ruleApplied}}
     */
    step() {
        if (this.halted) {
            return {
                state: this.state,
                headPos: this.headPos,
                tape: this.tape.slice(),
                halted: true,
                ruleApplied: null
            };
        }

        const rule = this._findRule();

        if (!rule) {
            this.halted = true;
            const snap = {
                state: this.state,
                headPos: this.headPos,
                tape: this.tape.slice(),
                halted: true,
                ruleApplied: null
            };
            this.history.push(snap);
            return snap;
        }

        const oldState = this.state;
        const oldPos = this.headPos;
        const oldValue = this.tape[this.headPos];

        // Apply rule
        this.tape[this.headPos] = rule.write;
        this.state = rule.nextState;
        this.headPos += rule.dir;
        this._ensureTape();
        this.steps++;

        const snap = {
            state: this.state,
            headPos: this.headPos,
            tape: this.tape.slice(),
            halted: false,
            ruleApplied: {
                fromState: oldState,
                toState: rule.nextState,
                read: oldValue,
                wrote: rule.write,
                direction: rule.dir,
                oldPos: oldPos,
                newPos: this.headPos
            }
        };

        this.history.push(snap);
        return snap;
    }

    /**
     * Run the machine until it halts or maxSteps is reached.
     * @param {number} maxSteps
     * @returns {Array} execution history
     */
    run(maxSteps = 10000) {
        while (!this.halted && this.steps < maxSteps) {
            this.step();
        }
        return this.history;
    }

    /**
     * Return a visual string of the tape with head indicator.
     */
    getTapeString() {
        const tapeStr = this.tape.join('');
        const pointer = ' '.repeat(this.headPos) + '^';
        return `State: ${this.state}\n${tapeStr}\n${pointer}`;
    }

    /**
     * Parse the output from the tape.
     * Scans the tape for sequences of '|' and returns them as numbers.
     * e.g. "..|||.||.." => [3, 2]
     */
    getResult() {
        const tapeStr = this.tape.join('');
        const matches = tapeStr.match(/\|+/g);
        if (!matches) return [];
        return matches.map(m => m.length);
    }
}


// ---------------------------------------------------------------------------
// Pre-built machines for each level
// ---------------------------------------------------------------------------

function makeRule(state, read, write, nextState, dir) {
    return { state: String(state), read, write, nextState: String(nextState), dir };
}

/**
 * Level 1 — "The Tape"
 * A simple machine that moves right, reading each cell, until it hits two
 * consecutive blanks (end of input).  Teaches the tape concept.
 */
function createTapeReaderMachine(tape) {
    const rules = [
        // State "read": read whatever is under the head, move right.
        makeRule('read', '|', '|', 'read', 1),
        makeRule('read', '.', '.', 'checkEnd', 1),
        // After a blank, check if next is also blank (end of input).
        makeRule('checkEnd', '|', '|', 'read', 1),
        makeRule('checkEnd', '.', '.', 'halt', 0)  // two blanks -> halt
    ];
    return new TuringMachine(rules, tape || '..|||.||..', 'read', 0);
}

/**
 * Level 2 — "States & Rules"
 * A machine with 3 states that demonstrates state transitions visually.
 * It reads a unary number and marks every other | with a different pattern,
 * toggling between two marking states before halting.
 */
function createStatesDemo(tape) {
    const rules = [
        // State A: skip blanks, on mark go to B
        makeRule('A', '.', '.', 'A', 1),
        makeRule('A', '|', '|', 'B', 1),
        // State B: on mark go to C, on blank halt
        makeRule('B', '|', '|', 'C', 1),
        makeRule('B', '.', '.', 'halt', 0),
        // State C: on mark go back to A, on blank halt
        makeRule('C', '|', '|', 'A', 1),
        makeRule('C', '.', '.', 'halt', 0)
    ];
    return new TuringMachine(rules, tape || '.||||..', 'A', 0);
}

/**
 * Level 3 — "Successor"
 * Adds 1 to a unary number: e.g. ||| -> ||||
 * Strategy: move right to end of marks, write one more |, halt.
 */
function createSuccessorMachine(tape) {
    const rules = [
        // State "scan": skip initial blanks
        makeRule('scan', '.', '.', 'scan', 1),
        // Once we hit a mark, enter "findEnd"
        makeRule('scan', '|', '|', 'findEnd', 1),
        // "findEnd": keep moving right through marks
        makeRule('findEnd', '|', '|', 'findEnd', 1),
        // When we find the blank after the marks, write a mark and halt
        makeRule('findEnd', '.', '|', 'halt', 0)
    ];
    return new TuringMachine(rules, tape || '.|||..', 'scan', 0);
}

/**
 * Level 4 — "Addition"
 * Adds two unary numbers: e.g. |||.|| -> |||||
 * Strategy: find the separator '.', replace it with '|', then erase the
 * last '|' of the combined sequence to compensate.
 */
function createAdditionMachine(tape) {
    const rules = [
        // "start": skip leading blanks
        makeRule('start', '.', '.', 'start', 1),
        // Hit first number
        makeRule('start', '|', '|', 'findSep', 1),
        // "findSep": scan through first number looking for separator
        makeRule('findSep', '|', '|', 'findSep', 1),
        makeRule('findSep', '.', '|', 'findEnd', 1),  // replace separator with |
        // "findEnd": scan through second number to find the end
        makeRule('findEnd', '|', '|', 'findEnd', 1),
        // At end of second number, erase last mark and halt
        makeRule('findEnd', '.', '.', 'erase', -1),
        // "erase": erase the last | (one too many after merging)
        makeRule('erase', '|', '.', 'halt', 0)
    ];
    return new TuringMachine(rules, tape || '.|||.||..', 'start', 0);
}

/**
 * Level 5 — "Copying"
 * Copies a unary number: ||| -> |||.|||
 * Strategy: mark each | of the source (temporarily with .), move to end,
 * write a | in the copy region, return, restore the mark, repeat.
 */
function createCopyMachine(tape) {
    const rules = [
        // "init": skip leading blanks
        makeRule('init', '.', '.', 'init', 1),
        makeRule('init', '|', '|', 'mark', 0),

        // "mark": replace current | with . as a bookmark, then go right to find copy region
        makeRule('mark', '|', '.', 'skipSrc', 1),
        makeRule('mark', '.', '.', 'restore', 1),  // no more | to copy; go restore

        // "skipSrc": skip remaining | in source
        makeRule('skipSrc', '|', '|', 'skipSrc', 1),
        // Hit the separator blank (or first blank after source)
        makeRule('skipSrc', '.', '.', 'skipDst', 1),

        // "skipDst": skip existing | in destination to find the end
        makeRule('skipDst', '|', '|', 'skipDst', 1),
        // Write a | at the end of destination
        makeRule('skipDst', '.', '|', 'return', -1),

        // "return": go left back to the bookmark (the '.' we left in source)
        makeRule('return', '|', '|', 'return', -1),
        makeRule('return', '.', '.', 'findMark', -1),

        // "findMark": continue left through blanks/marks to find our bookmark
        makeRule('findMark', '|', '|', 'findMark', -1),
        makeRule('findMark', '.', '.', 'restoreOne', 1),

        // "restoreOne": we're at the cell right after the blank left of the bookmarked area
        // But actually we need to step right to the first . in the source area
        // The bookmark is the leftmost . in the source region
        // After findMark we are on the blank to the left of source; step right
        makeRule('restoreOne', '|', '|', 'restoreOne', 1),  // skip already-restored marks
        // We hit our bookmark (a '.' inside where | should be)
        // But we might also hit the real separator blank. We know the bookmark
        // is followed by | (remaining source) if there are more to copy.
        // Simplification: restore it and move right to try marking the next one.
        makeRule('restoreOne', '.', '|', 'nextMark', 1),

        // "nextMark": try to mark the next | for copying
        makeRule('nextMark', '|', '.', 'skipSrc', 1),  // mark next | and copy it
        makeRule('nextMark', '.', '.', 'done', 0),      // no more | -> done, separator is here

        // "restore": (used when mark sees '.') — all source marks are now '.'; restore them
        // Actually at this point the source has been fully consumed and restored one by one
        // via the restoreOne path. We just need to halt.
        makeRule('restore', '|', '|', 'restore', 1),
        makeRule('restore', '.', '.', 'done', 0),

        // "done": halt
        makeRule('done', '.', '.', 'halt', 0),
        makeRule('done', '|', '|', 'halt', 0)
    ];
    return new TuringMachine(rules, tape || '.|||...', 'init', 0);
}

/**
 * Level 6 — "Multiplication"
 * Multiplies two unary numbers: ||.|||  -> ||||||  (2 * 3 = 6)
 * Strategy: for each | in the first number, copy the entire second number
 * to a result area, then erase the originals.
 *
 * Layout: [blanks] |^a . |^b .. |^result ...
 * We mark each | in a, and for each one, copy all of b to result.
 */
function createMultiplicationMachine(tape) {
    const rules = [
        // "init": skip leading blanks to reach first number
        makeRule('init', '.', '.', 'init', 1),
        makeRule('init', '|', '|', 'markA', 0),

        // "markA": mark current | in A (replace with .)
        // If we hit a blank, all of A is consumed -> go clean up
        makeRule('markA', '|', '.', 'goToB', 1),
        makeRule('markA', '.', '.', 'cleanup', 1),

        // "goToB": move right past remaining A marks and the separator to reach B
        makeRule('goToB', '|', '|', 'goToB', 1),
        makeRule('goToB', '.', '.', 'startCopyB', 1),

        // "startCopyB": we are at the start of B. Mark a | in B for copying.
        makeRule('startCopyB', '|', '.', 'findResult', 1),
        makeRule('startCopyB', '.', '.', 'returnToA', -1),  // all of B copied once -> return to A

        // "findResult": go right past rest of B past separator to result area
        makeRule('findResult', '|', '|', 'findResult', 1),
        makeRule('findResult', '.', '.', 'findResultEnd', 1),

        // "findResultEnd": skip existing result marks to find end
        makeRule('findResultEnd', '|', '|', 'findResultEnd', 1),
        makeRule('findResultEnd', '.', '|', 'backToB', -1),  // write mark, go back

        // "backToB": return left to B to restore mark and continue copying
        makeRule('backToB', '|', '|', 'backToB', -1),
        makeRule('backToB', '.', '.', 'findBmark', -1),

        // "findBmark": go left through B to find the bookmark (a '.')
        makeRule('findBmark', '|', '|', 'findBmark', -1),
        makeRule('findBmark', '.', '|', 'nextBmark', 1),  // restore the mark

        // "nextBmark": mark the next | in B for copying
        makeRule('nextBmark', '|', '.', 'findResult', 1),
        makeRule('nextBmark', '.', '.', 'returnToA', -1),  // B fully copied -> return to A

        // "returnToA": go left past B separator back to A, find our position
        makeRule('returnToA', '|', '|', 'returnToA', -1),
        makeRule('returnToA', '.', '.', 'findApos', -1),

        // "findApos": go left through restored/remaining A to find the leftmost consumed mark
        makeRule('findApos', '|', '|', 'findApos', -1),
        makeRule('findApos', '.', '.', 'advanceA', 1),

        // "advanceA": step right — we are at the first cell of A region
        // If it's |, that means there is more of A to process -> mark it
        // If it's ., A is consumed (we are past the consumed part)
        makeRule('advanceA', '|', '|', 'markA', 0),
        makeRule('advanceA', '.', '.', 'cleanup', 1),

        // "cleanup": erase original A and B, leave only result
        // Go right erasing until we hit two blanks (start of result)
        makeRule('cleanup', '|', '.', 'cleanup', 1),
        makeRule('cleanup', '.', '.', 'halt', 0)
    ];
    return new TuringMachine(rules, tape || '.||.|||....', 'init', 0);
}

/**
 * Level 7 — "Universal Machine"
 * A simplified UTM demonstration. This is not a true UTM (which would be
 * enormously complex) but a machine that reads an "encoded program" from
 * the tape and executes it, demonstrating the *concept* of universality.
 *
 * The encoded program is a simple sequence: each instruction is 4 marks
 * separated by blanks representing (read, write, nextState, direction),
 * followed by a double-blank to separate from the data portion.
 *
 * For educational purposes we provide a small hard-coded example that
 * the student steps through to understand the concept.
 */
function createUniversalMachineDemo(tape) {
    // This demo simply executes a pre-encoded successor program,
    // showing that one machine can simulate another.
    // The "program" is on the left, separated by '...' from the data on the right.
    // We use the successor machine rules embedded in a "fetch-decode-execute" loop.
    const rules = [
        // Simplified: this machine acts as an interpreter demo.
        // State "fetch": read instruction markers
        makeRule('fetch', '.', '.', 'fetch', 1),
        makeRule('fetch', '|', '|', 'decode', 1),

        // "decode": continue reading the encoded instruction
        makeRule('decode', '|', '|', 'decode', 1),
        makeRule('decode', '.', '.', 'execute', 1),

        // "execute": simulate executing on the data portion
        makeRule('execute', '.', '.', 'execute', 1),
        makeRule('execute', '|', '|', 'execRun', 1),

        // "execRun": run through data
        makeRule('execRun', '|', '|', 'execRun', 1),
        makeRule('execRun', '.', '|', 'halt', 0)  // add a mark (successor behavior)
    ];
    return new TuringMachine(
        rules,
        tape || '.|..|||..',  // "program" |  then data |||
        'fetch', 0
    );
}

/**
 * Level 8 — "Halting Problem"
 * Interactive demonstration of undecidability.
 * This is a carefully constructed machine that demonstrates the paradox:
 * if we had a halting-decider H, we could build a machine D that does
 * the opposite, leading to contradiction.
 *
 * For the game, we provide a machine that the student must analyze to
 * determine whether it halts. Some inputs halt, others loop — showing
 * that no general algorithm can decide this for all machines.
 */
function createHaltingProblemDemo(tape) {
    const rules = [
        // Machine that halts on even-length input, loops on odd-length input
        makeRule('even', '.', '.', 'even', 1),    // skip blanks
        makeRule('even', '|', '|', 'odd', 1),     // read mark -> odd count
        makeRule('odd', '|', '|', 'even', 1),     // read mark -> even count
        makeRule('odd', '.', '.', 'loopBack', -1), // odd number of marks -> loop
        makeRule('even', '.', '.', 'halt', 0),     // even number -> halt (but this conflicts with skip blanks)
        // Fix: use distinct initial state
    ];

    // Re-do with clearer states:
    const betterRules = [
        // "start": skip leading blanks
        makeRule('start', '.', '.', 'start', 1),
        makeRule('start', '|', '|', 'odd', 1),

        // counting parity
        makeRule('odd', '|', '|', 'even', 1),
        makeRule('even', '|', '|', 'odd', 1),

        // "even": reached end after even count -> halt
        makeRule('even', '.', '.', 'halt', 0),

        // "odd": reached end after odd count -> go back and loop forever
        makeRule('odd', '.', '.', 'loopBack', -1),

        // "loopBack": go left to start of marks
        makeRule('loopBack', '|', '|', 'loopBack', -1),
        makeRule('loopBack', '.', '.', 'start', 1)  // restart -> infinite loop
    ];

    return new TuringMachine(
        betterRules,
        tape || '.||||..',  // even length -> halts. Try '.|||..' for odd -> loops
        'start', 0
    );
}


// ---------------------------------------------------------------------------
// TURING_LEVELS — Challenge / puzzle system
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Helper: parse user-provided rules text into rule objects
// Format: "state, symbol -> write, direction, newState" (one per line)
// Also accepts: "state symbol write newState dir" and tuple formats
// ---------------------------------------------------------------------------
function _parseUserRules(text) {
    if (!text || typeof text !== 'string') return [];
    const lines = text.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('//') && !l.startsWith('#'));
    const rules = [];
    for (const line of lines) {
        // Try "state, read -> write, direction, newState" format
        let m = line.match(/^\(?(\w+)\s*,\s*([.|])\s*(?:->|→)\s*([.|])\s*,\s*(left|right|stay|[LRS]|-?[01])\s*,\s*(\w+)\)?$/i);
        if (!m) {
            // Try tuple format: (state, read, write, newState, dir)
            m = line.match(/^\(?(\w+)\s*,\s*([.|])\s*,\s*([.|])\s*,\s*(\w+)\s*,\s*(-?[01]|left|right|stay|[LRS])\)?$/i);
            if (m) {
                // Reorder: state, read, write, newState, dir -> need to swap 4 and 5
                const state = m[1], read = m[2], write = m[3], nextState = m[4], dirStr = m[5];
                const dir = _parseDirValue(dirStr);
                if (dir !== null) {
                    rules.push(makeRule(state, read, write, nextState, dir));
                }
                continue;
            }
        }
        if (m) {
            const state = m[1], read = m[2], write = m[3], dirStr = m[4], nextState = m[5];
            const dir = _parseDirValue(dirStr);
            if (dir !== null) {
                rules.push(makeRule(state, read, write, nextState, dir));
            }
        }
    }
    return rules;
}

function _parseDirValue(s) {
    s = s.trim().toLowerCase();
    if (s === '1' || s === 'right' || s === 'r') return 1;
    if (s === '-1' || s === 'left' || s === 'l') return -1;
    if (s === '0' || s === 'stay' || s === 's') return 0;
    return null;
}

// Helper: run a TuringMachine with given rules on a tape and return the result tape string
function _runMachineOnTape(rules, tapeStr, startState, maxSteps) {
    startState = startState || rules[0].state;
    maxSteps = maxSteps || 5000;
    const tm = new TuringMachine(rules, tapeStr, startState, 0);
    tm.run(maxSteps);
    return { halted: tm.halted, tape: tm.tape.join(''), result: tm.getResult(), steps: tm.steps };
}

// Helper: count bars in a tape string
function _countBars(tapeStr) {
    const m = tapeStr.match(/\|/g);
    return m ? m.length : 0;
}

// Helper: extract numbers from user input
function _extractNumbers(input) {
    const matches = input.match(/\d+/g);
    return matches ? matches.map(Number) : [];
}

// Helper: normalize a tape string for comparison
function _normalizeTape(t) {
    return t.replace(/\s+/g, '').replace(/^\.+/, '').replace(/\.+$/, '');
}

// ---------------------------------------------------------------------------
// TURING_LEVELS — 24 concrete problems (3 per level, 8 levels)
// ---------------------------------------------------------------------------

const TURING_LEVELS = [
    // =====================================================================
    // LEVEL 1: The Tape
    // =====================================================================
    {
        id: "T1.1",
        level: 1,
        question: "The tape reads: .|||.||.. What two numbers are represented on this tape?",
        type: "text",
        theory: "Numbers are written in unary: the integer N is simply N consecutive '|' marks. Multiple inputs sit side by side, separated by exactly one blank '.'.",
        hint: "Count each group of consecutive '|' symbols. Groups are separated by a single '.'.",
        answer: "3, 2",
        validator: function(userInput) {
            const nums = _extractNumbers(userInput);
            if (nums.length === 2 && nums[0] === 3 && nums[1] === 2) {
                return { correct: true, feedback: "Correct! The first group has 3 bars and the second has 2 bars." };
            }
            return { correct: false, feedback: "Not quite. Count the '|' symbols in each group separated by a single '.'. The first group .|||. has 3 bars, and the second .||. has 2 bars." };
        }
    },
    {
        id: "T1.2",
        level: 1,
        question: "Write the tape representation for the inputs 4 and 1 (two numbers, in that order). Include the leading '.', separating '.', and trailing '..' end marker.",
        type: "tape",
        theory: "To encode inputs onto the tape, write each number N as N consecutive '|' marks. Place a single '.' between successive numbers, and terminate with two or more '.' symbols.",
        hint: "The number 4 is four '|' symbols. Separate the two numbers with a single '.'. End the tape with '..' to signal no more inputs.",
        answer: ".||||.|..",
        validator: function(userInput) {
            const t = userInput.replace(/\s+/g, '');
            // Core check: must have exactly 4 bars, then separator, then 1 bar
            const norm = _normalizeTape(t);
            if (norm === '||||.|' || norm === '||||.|.') {
                return { correct: true, feedback: "Correct! Four bars for 4, a dot separator, one bar for 1, and the end marker '..'." };
            }
            if (t === '.||||.|..') {
                return { correct: true, feedback: "Correct! .||||.|.. perfectly encodes the inputs 4 and 1." };
            }
            // Check bar groups
            const groups = t.match(/\|+/g);
            if (groups && groups.length === 2 && groups[0].length === 4 && groups[1].length === 1) {
                return { correct: true, feedback: "Correct! The tape correctly represents 4 and 1." };
            }
            return { correct: false, feedback: "Not quite. The tape should be .||||.|.. — four '|' for 4, a dot separator, one '|' for 1, then '..' to end." };
        }
    },
    {
        id: "T1.3",
        level: 1,
        question: "The tape reads: .||.|||.|..... How many input numbers are on this tape, and what are their values (in order)?",
        type: "text",
        theory: "When reading a tape, the key rule is: a single '.' separates inputs, while two or more consecutive '.' marks mean 'end of all inputs'. Everything after that boundary is ignored.",
        hint: "Scan from left to right. Each group of '|' symbols separated by a single '.' is one number. The first run of two or more consecutive '.' marks the end of inputs.",
        answer: "3 numbers: 2, 3, 1",
        validator: function(userInput) {
            const nums = _extractNumbers(userInput);
            // Must find 2, 3, 1 in sequence (possibly with a leading "3" for "3 numbers")
            if (nums.length >= 3) {
                // Check if it's "3 numbers: 2, 3, 1" (nums = [3, 2, 3, 1]) or "2, 3, 1" (nums = [2, 3, 1])
                const last3 = nums.slice(-3);
                if (last3[0] === 2 && last3[1] === 3 && last3[2] === 1) {
                    return { correct: true, feedback: "Correct! There are 3 numbers: 2, 3, and 1. The '..' after the last group marks the end." };
                }
            }
            return { correct: false, feedback: "Not quite. Scan the tape .||.|||.|.. : the groups are || (2), ||| (3), and | (1). The '..' ends the input. So there are 3 numbers: 2, 3, 1." };
        }
    },

    // =====================================================================
    // LEVEL 2: States & Rules
    // =====================================================================
    {
        id: "T2.1",
        level: 2,
        question: "Given the rule (q0, |, ., q1, 1) and the machine is in state q0 with head on a '|': What symbol is written, what is the new state, and which direction does the head move?",
        type: "text",
        theory: "Each rule fires when the machine is in the specified state AND the head reads the specified symbol. It then writes the new symbol, transitions to the new state, and moves the head.",
        hint: "The rule format is (currentState, readSymbol, writeSymbol, newState, direction). The third element is what gets written.",
        answer: "Writes '.', new state is q1, head moves right",
        validator: function(userInput) {
            const input = userInput.toLowerCase();
            const writesDot = /writ\w*\s*['"]?\.['"]?/.test(input) || /writ\w*\s+(a\s+)?(dot|blank|period|\.)/.test(input) || input.includes("'.'") || input.includes('writes .') || input.includes('write .') || input.includes('write: .') || /\./.test(input);
            const stateQ1 = /q1/.test(input) || /state\s*(is\s*)?q1/.test(input);
            const movesRight = /right/.test(input) || /dir\w*\s*[:=]?\s*1\b/.test(input) || /move\w*\s*right/.test(input) || /\b1\b/.test(input);

            // Require at least mention of q1 and some sense of direction
            if (stateQ1 && (movesRight || /right|1/.test(input))) {
                return { correct: true, feedback: "Correct! The rule writes '.', transitions to q1, and moves the head right (direction 1)." };
            }
            // Looser check: if they mention all three key facts
            if (/q1/.test(input) && /right|1/.test(input) && (/\.|dot|blank/.test(input))) {
                return { correct: true, feedback: "Correct! Write '.', new state q1, move right." };
            }
            return { correct: false, feedback: "The rule (q0, |, ., q1, 1) means: write '.' (third element), transition to state q1 (fourth element), move right/direction 1 (fifth element)." };
        }
    },
    {
        id: "T2.2",
        level: 2,
        question: "Trace this machine on tape '.||..' starting in state q0 at position 0 (the leftmost '.'). Rules: (q0, ., ., q0, 1), (q0, |, |, q1, 1), (q1, |, |, q1, 1), (q1, ., ., q2, 0). Show the state and head position after each of the first 4 steps.",
        type: "text",
        theory: "Tracing a Turing Machine means simulating it step by step: at each step, find the rule that matches (currentState, symbolUnderHead), apply it, and record the new configuration.",
        hint: "Start at position 0 reading '.'. Apply the matching rule, update state, move head. Then read the symbol at the new position and repeat.",
        answer: "Step 1: state=q0, pos=1; Step 2: state=q1, pos=2; Step 3: state=q1, pos=3; Step 4: state=q2, pos=3",
        validator: function(userInput) {
            const input = userInput.replace(/\s+/g, '');
            // Check for the four (state, position) pairs
            const hasStep1 = /q0.*1/.test(input) || /1.*q0/.test(input);
            const hasStep2 = /q1.*2/.test(input) || /2.*q1/.test(input);
            const hasStep3 = /q1.*3/.test(input) || /3.*q1/.test(input);
            const hasStep4 = /q2.*3/.test(input) || /3.*q2/.test(input);

            // More precise: extract all (qN, posN) mentions
            const pairs = userInput.match(/(q\d)\D*(\d)/g);
            let correct = false;
            if (pairs && pairs.length >= 4) {
                const parsed = pairs.map(p => {
                    const m = p.match(/(q\d)\D*(\d)/);
                    return m ? [m[1], parseInt(m[2])] : null;
                }).filter(Boolean);
                if (parsed.length >= 4 &&
                    parsed[0][0] === 'q0' && parsed[0][1] === 1 &&
                    parsed[1][0] === 'q1' && parsed[1][1] === 2 &&
                    parsed[2][0] === 'q1' && parsed[2][1] === 3 &&
                    parsed[3][0] === 'q2' && parsed[3][1] === 3) {
                    correct = true;
                }
            }
            if (correct || (hasStep1 && hasStep2 && hasStep3 && hasStep4)) {
                return { correct: true, feedback: "Correct! Step 1: (q0, pos 1), Step 2: (q1, pos 2), Step 3: (q1, pos 3), Step 4: (q2, pos 3)." };
            }
            return { correct: false, feedback: "Trace step by step: Step 1: pos=0 reads '.', rule (q0,.) -> stay q0, move right -> pos=1, state=q0. Step 2: pos=1 reads '|', rule (q0,|) -> q1, right -> pos=2, state=q1. Step 3: pos=2 reads '|', rule (q1,|) -> q1, right -> pos=3, state=q1. Step 4: pos=3 reads '.', rule (q1,.) -> q2, stay -> pos=3, state=q2." };
        }
    },
    {
        id: "T2.3",
        level: 2,
        question: "A machine has rules: (A, |, |, B, 1), (B, |, |, A, 1), (A, ., ., halt, 0). The tape is '.|||||..' and the machine starts in state A at position 1 (the first '|'). In what state does the machine halt, and at what position?",
        type: "text",
        theory: "To predict the final state, you can sometimes use modular arithmetic. If the machine alternates between two states over N marks, the state after N marks depends on whether N is odd or even.",
        hint: "The machine alternates between states A and B as it reads each '|'. Count how many bars there are (5) and figure out which state the machine is in when it hits the '.' after them.",
        answer: "Halts in state 'halt' at position 6",
        validator: function(userInput) {
            const input = userInput.toLowerCase();
            const hasHalt = /halt/.test(input);
            const hasPos6 = /\b6\b/.test(input) || /position\s*6/.test(input) || /pos\w*\s*[:=]?\s*6/.test(input);
            if (hasHalt && hasPos6) {
                return { correct: true, feedback: "Correct! The machine alternates A->B->A->B->A through 5 bars, ending in state A at position 6 where it reads '.' and transitions to 'halt'." };
            }
            if (hasHalt && !hasPos6) {
                return { correct: false, feedback: "You correctly identified the halt state, but check the position. After 5 bars starting at position 1, the head is at position 6." };
            }
            return { correct: false, feedback: "The machine reads 5 bars alternating A->B->A->B->A. After all bars, it's in state A at position 6, reads '.', and the rule (A, ., ., halt, 0) fires. It halts in state 'halt' at position 6." };
        }
    },

    // =====================================================================
    // LEVEL 3: Your First Machine (Successor)
    // =====================================================================
    {
        id: "T3.1",
        level: 3,
        question: "The successor machine has rules: (q0, ., ., q0, 1) [skip leading blanks], (q0, |, |, q1, 1) [found first mark, enter scanning state], (q1, |, |, q1, 1) [keep scanning marks], (q1, ., |, q2, 0) [found end, write extra mark, halt]. Trace this machine on tape '.|..' starting at position 0. Show each step until it halts.",
        type: "text",
        theory: "The successor machine works in phases: (1) skip leading blanks, (2) scan through all the marks, (3) at the first blank after the marks, write a new '|' mark, then halt.",
        hint: "Start at position 0. The machine skips the leading '.', enters q1 when it finds the first '|', continues scanning '|' in q1, then writes an extra '|' when it hits the next '.'.",
        answer: "Step 0: q0, pos=0, read='.'; Step 1: q0, pos=1, read='|'; Step 2: q1, pos=2, read='.'; Step 3: writes '|', state=q2, pos=2. Final tape represents 2.",
        validator: function(userInput) {
            const input = userInput.toLowerCase();
            // Key facts: ends at q2 or halts, position 2, tape has 2 bars (successor of 1), 3 rule applications
            const hasFinalState = /q2|halt/.test(input);
            const hasPos2 = /pos\w*\s*[:=]?\s*2\b/.test(input) || /position\s*2/.test(input) || /\bpos\s*2\b/.test(input);
            const hasResult2 = /\b2\b/.test(input) && /successor|result|output|final|tape|represent/.test(input);
            const has3Steps = /3\s*step|step\s*3|three\s*step/.test(input) || /step\s*[123].*step\s*[123].*step\s*[123]/s.test(input);

            // Accept if they show a reasonable trace with correct outcome
            if ((hasFinalState || hasResult2) && (input.includes('q0') && input.includes('q1'))) {
                return { correct: true, feedback: "Correct! The machine takes 3 steps: skip '.', scan '|' (enter q1), then write '|' at position 2. The tape becomes '.||.' representing 2 (successor of 1)." };
            }
            if (has3Steps && /\|\|/.test(input)) {
                return { correct: true, feedback: "Correct trace! The final tape has '||' representing 2." };
            }
            return { correct: false, feedback: "Step 1: pos=0, read '.', rule (q0,.) fires -> stay q0, move right, pos=1. Step 2: pos=1, read '|', rule (q0,|) fires -> enter q1, move right, pos=2. Step 3: pos=2, read '.', rule (q1,.) fires -> write '|', enter q2, stay. Final tape: '.||.' representing 2." };
        }
    },
    {
        id: "T3.2",
        level: 3,
        question: "Using the successor machine from Problem 1, what is the output tape when the input is 4? Write the resulting tape content.",
        type: "tape",
        theory: "The successor function is one of the simplest computable functions. For input N (N bars), the output is always N+1 bars.",
        hint: "The successor of 4 is 5. The machine adds one '|' to the end of the four existing bars.",
        answer: ".|||||..",
        validator: function(userInput) {
            const t = userInput.replace(/\s+/g, '');
            const barCount = _countBars(t);
            if (barCount === 5) {
                return { correct: true, feedback: "Correct! The successor of 4 is 5, represented as five consecutive '|' marks." };
            }
            return { correct: false, feedback: "The successor of 4 is 5. The output tape should have exactly 5 '|' marks: .|||||.." };
        }
    },
    {
        id: "T3.3",
        level: 3,
        question: "Build a successor machine. Provide the complete set of rules as 5-tuples (state, read, write, newState, direction). The machine should start in state q0 at position 0 on a tape like '.|||..' (input = 3), and produce '.||||..' (output = 4). Use states q0, q1, and qH (halt state).",
        type: "rules",
        theory: "Building a TM means defining a complete set of transition rules. Every (state, symbol) pair the machine could encounter during execution must have a matching rule, unless that pair should cause the machine to halt.",
        hint: "You need 3-4 rules: one to skip leading blanks (q0 reads '.'), one to start scanning marks (q0 reads '|'), one to continue scanning (q1 reads '|'), and one to write the extra mark at the end (q1 reads '.').",
        answer: "(q0, ., ., q0, 1), (q0, |, |, q1, 1), (q1, |, |, q1, 1), (q1, ., |, qH, 0)",
        validator: function(userInput) {
            const rules = _parseUserRules(userInput);
            if (rules.length === 0) {
                return { correct: false, feedback: "Could not parse any rules. Use the format: state, read -> write, direction, newState (one rule per line), or tuple format: (state, read, write, newState, dir)." };
            }

            const testCases = [
                { tape: '.|..', expected: 2 },
                { tape: '.||..', expected: 3 },
                { tape: '.|||..', expected: 4 }
            ];
            const results = [];
            let allPassed = true;

            for (const tc of testCases) {
                try {
                    const startState = rules[0].state;
                    const run = _runMachineOnTape(rules, tc.tape, startState, 500);
                    if (!run.halted) {
                        results.push({ input: tc.expected - 1, passed: false, reason: 'Machine did not halt' });
                        allPassed = false;
                    } else {
                        const barCount = _countBars(run.tape);
                        if (barCount === tc.expected) {
                            results.push({ input: tc.expected - 1, passed: true, reason: `Output: ${barCount} bars` });
                        } else {
                            results.push({ input: tc.expected - 1, passed: false, reason: `Expected ${tc.expected} bars, got ${barCount}` });
                            allPassed = false;
                        }
                    }
                } catch (e) {
                    results.push({ input: tc.expected - 1, passed: false, reason: 'Error: ' + e.message });
                    allPassed = false;
                }
            }

            const details = results.map(r => `  Input ${r.input}: ${r.passed ? 'PASS' : 'FAIL'} - ${r.reason}`).join('\n');
            if (allPassed) {
                return { correct: true, feedback: "All test cases passed! Your successor machine correctly computes N+1.\n" + details };
            }
            return { correct: false, feedback: "Some test cases failed:\n" + details };
        }
    },

    // =====================================================================
    // LEVEL 4: Addition
    // =====================================================================
    {
        id: "T4.1",
        level: 4,
        question: "The tape is '.||.|||..' representing inputs 2 and 3. After addition, what should the output tape look like? Write the complete tape.",
        type: "tape",
        theory: "In unary addition, the result of adding N and M is simply N+M consecutive marks. The challenge for the machine is merging two groups into one.",
        hint: "Addition of 2 and 3 gives 5. The result should be 5 consecutive '|' marks on the tape.",
        answer: ".|||||..",
        validator: function(userInput) {
            const t = userInput.replace(/\s+/g, '');
            const barCount = _countBars(t);
            if (barCount === 5) {
                // Also verify it's one contiguous group
                const groups = t.match(/\|+/g);
                if (groups && groups.length === 1) {
                    return { correct: true, feedback: "Correct! 2 + 3 = 5, represented as five consecutive '|' marks." };
                }
                return { correct: false, feedback: "You have 5 bars, but they should all be in one contiguous group (no separators). The result of addition is a single number." };
            }
            return { correct: false, feedback: "2 + 3 = 5. The output tape should have exactly 5 consecutive '|' marks: .|||||.." };
        }
    },
    {
        id: "T4.2",
        level: 4,
        question: "The addition machine works as follows: (1) scan right to find the separator '.', (2) replace it with '|', (3) scan right to find the end of the second number, (4) erase the last '|' by writing '.'. Trace the machine on input '.||.|..' (2 + 1). What is the tape after step (2) -- replacing the separator? And what is the final tape after step (4)?",
        type: "text",
        theory: "The separator replacement trick works because the single '.' between two groups, when changed to '|', bridges them into one continuous block. This block has N+1+M marks (the extra 1 is the former separator), so we erase one mark to get N+M.",
        hint: "After replacing the separator with '|', the two groups merge into one longer group. Count carefully: 2 bars + separator-turned-bar + 1 bar = 4 bars total. Then erasing one gives 3 bars.",
        answer: "After step 2: '.||||..' (4 bars). After step 4: '.|||..' (3 bars, representing 2+1=3).",
        validator: function(userInput) {
            const input = userInput.toLowerCase();
            const nums = _extractNumbers(userInput);
            // After step 2: should mention 4 bars (or .||||..)
            // After step 4: should mention 3 bars (or .|||..)
            const has4bars = nums.includes(4) || /\|\|\|\|/.test(input.replace(/\s/g, '')) || /four\s*bars/.test(input);
            const has3bars = nums.includes(3) || /\|\|\|[^|]/.test(input.replace(/\s/g, '')) || /three\s*bars/.test(input) || /3\s*bars/.test(input);
            const hasFinalAnswer = /final|step\s*4|after.*eras|result|output/.test(input) && (nums.includes(3) || /\|\|\|/.test(input));

            if (has4bars && has3bars) {
                return { correct: true, feedback: "Correct! After replacing the separator: '.||||..' (4 bars). After erasing the last bar: '.|||..' (3 bars = 2+1)." };
            }
            if (has3bars && !has4bars) {
                return { correct: false, feedback: "The final answer of 3 bars is correct, but you need to also show the intermediate state after step 2. After replacing the separator, the tape has 4 bars: '.||||..'. Then erasing one gives '.|||..' (3 bars)." };
            }
            return { correct: false, feedback: "Tape '.||.|..' has '||' (2) and '|' (1) separated by '.'. Step 2 replaces the separator at pos 3 with '|': '.||||..' (4 bars). Step 4 erases the last '|': '.|||..' (3 bars = 2+1=3)." };
        }
    },
    {
        id: "T4.3",
        level: 4,
        question: "Build an addition machine. It should take two inputs on the tape (e.g., '.||.|||..' for 2+3) and produce their sum (e.g., '.|||||..'). Provide the complete rules. Use states: q0 (skip leading blanks and scan first number), q1 (scan second number to find end), q2 (back up and erase), qH (halt). Head starts at position 0.",
        type: "rules",
        theory: "Building a multi-state TM requires planning the 'phases' of computation. Each phase corresponds to one or more states. The addition machine has three phases: find separator, bridge the gap, clean up the extra mark.",
        hint: "You need about 5-6 rules across 4 states. State q0 skips the leading '.' then scans the first number. When q0 hits the separator '.', replace it with '|' and move into q1 to scan the rest. When q1 hits '.', back up and erase the last '|'.",
        answer: "(q0, ., ., q0, 1), (q0, |, |, q0, 1), (q0_sep: when q0 hits '.' after bars, replace with '|') -- see reference solution",
        validator: function(userInput) {
            const rules = _parseUserRules(userInput);
            if (rules.length === 0) {
                return { correct: false, feedback: "Could not parse any rules. Use the format: state, read -> write, direction, newState (one per line), or tuple format: (state, read, write, newState, dir)." };
            }

            const testCases = [
                { tape: '.|.|..', n: 1, m: 1, expected: 2 },
                { tape: '.||.|||..', n: 2, m: 3, expected: 5 },
                { tape: '.|||.||..', n: 3, m: 2, expected: 5 }
            ];
            const results = [];
            let allPassed = true;

            for (const tc of testCases) {
                try {
                    const startState = rules[0].state;
                    const run = _runMachineOnTape(rules, tc.tape, startState, 1000);
                    if (!run.halted) {
                        results.push({ input: `${tc.n}+${tc.m}`, passed: false, reason: 'Machine did not halt' });
                        allPassed = false;
                    } else {
                        const groups = run.tape.match(/\|+/g);
                        if (groups && groups.length === 1 && groups[0].length === tc.expected) {
                            results.push({ input: `${tc.n}+${tc.m}`, passed: true, reason: `Output: ${tc.expected} bars` });
                        } else {
                            const barCount = _countBars(run.tape);
                            results.push({ input: `${tc.n}+${tc.m}`, passed: false, reason: `Expected single group of ${tc.expected} bars, got tape: ${run.tape.substring(0, 30)}` });
                            allPassed = false;
                        }
                    }
                } catch (e) {
                    results.push({ input: `${tc.n}+${tc.m}`, passed: false, reason: 'Error: ' + e.message });
                    allPassed = false;
                }
            }

            const details = results.map(r => `  ${r.input}: ${r.passed ? 'PASS' : 'FAIL'} - ${r.reason}`).join('\n');
            if (allPassed) {
                return { correct: true, feedback: "All test cases passed! Your addition machine correctly computes N+M.\n" + details };
            }
            return { correct: false, feedback: "Some test cases failed:\n" + details };
        }
    },

    // =====================================================================
    // LEVEL 5: Copying
    // =====================================================================
    {
        id: "T5.1",
        level: 5,
        question: "A copy machine uses 'x' as a temporary marker. It starts on '.||..' (input = 2). After marking the first '|' as 'x', the tape looks like '.x|..'. The machine then scans right past the remaining '|' marks to find the blank area, writes a '|' there, and returns. After completing this shuttle for the first bar, the tape is '.x|.|..' (one bar copied). What does the tape look like after the second shuttle completes (both bars have been shuttled)?",
        type: "tape",
        theory: "The shuttle technique ensures we don't lose count. By temporarily marking each source bar with 'x', the machine knows which bars it has already copied and which remain.",
        hint: "After the first shuttle: one 'x' in source, one '|' in destination. The second shuttle marks the second source '|' as 'x' and writes another '|' in the destination. Source: 'xx', destination: '||'.",
        answer: ".xx.||..",
        validator: function(userInput) {
            const t = userInput.replace(/\s+/g, '');
            const norm = t.toLowerCase();
            // Must have 2 x's and 2 bars in separate groups
            const xCount = (norm.match(/x/g) || []).length;
            const barGroups = t.match(/\|+/g);
            if (xCount === 2 && barGroups && barGroups.length === 1 && barGroups[0].length === 2) {
                return { correct: true, feedback: "Correct! After both shuttles: the source shows 'xx' (both bars marked) and the destination has '||' (two bars copied)." };
            }
            if (norm.includes('xx') && norm.includes('||')) {
                return { correct: true, feedback: "Correct! .xx.||.. shows both source bars marked and two bars in the copy area." };
            }
            return { correct: false, feedback: "After the second shuttle, the tape should be .xx.||.. -- both source bars are marked as 'x', and the destination area has two '|' bars." };
        }
    },
    {
        id: "T5.2",
        level: 5,
        question: "The copy machine, after shuttling all bars, restores the 'x' markers back to '|'. Given input 3 (.|||..), what is the final output tape after the copy machine halts?",
        type: "tape",
        theory: "After the shuttle phase, all source bars are marked as 'x' and the destination has N new bars. The final cleanup phase scans back through the source, replacing each 'x' with '|' to restore the original.",
        hint: "The copy machine duplicates the input. Input 3 becomes two groups of 3 on the tape, separated by a '.'.",
        answer: ".|||.|||..",
        validator: function(userInput) {
            const t = userInput.replace(/\s+/g, '');
            const groups = t.match(/\|+/g);
            if (groups && groups.length === 2 && groups[0].length === 3 && groups[1].length === 3) {
                return { correct: true, feedback: "Correct! The copy machine duplicates 3 to produce .|||.|||.. -- two groups of 3 bars." };
            }
            const barCount = _countBars(t);
            if (barCount === 6 && groups && groups.length === 2) {
                return { correct: false, feedback: "You have 6 bars in two groups, but each group should have exactly 3 bars (copy of the original)." };
            }
            return { correct: false, feedback: "The copy machine duplicates input 3 to produce .|||.|||.. -- the original 3 bars, a separator, then 3 more bars." };
        }
    },
    {
        id: "T5.3",
        level: 5,
        question: "A copy machine has these rules, but ONE rule is wrong. Find the incorrect rule and provide the corrected version.\n\nRules:\n1. (q0, ., ., q0, 1)      -- skip leading blank\n2. (q0, |, x, q1, 1)      -- mark source bar, go right\n3. (q1, |, |, q1, 1)      -- skip remaining source bars\n4. (q1, ., ., q2, 1)      -- cross separator\n5. (q2, |, |, q2, 1)      -- skip existing destination bars\n6. (q2, ., |, q3, -1)     -- write new bar in destination\n7. (q3, |, |, q3, -1)     -- return left over destination bars\n8. (q3, ., ., q4, -1)     -- cross separator going left\n9. (q4, |, |, q4, -1)     -- return left over source bars\n10. (q4, x, |, q0, 1)     -- WRONG: this restores 'x' too early!\n11. (q4, ., ., q5, 1)     -- all sources marked, begin restore\n12. (q5, x, |, q5, 1)     -- restore x markers to |\n13. (q5, ., ., qH, 0)     -- halt\n\nHint: Rule 10 restores the 'x' mark and re-enters q0, but what should happen when we encounter the marked 'x' while returning left?",
        type: "text",
        theory: "Debugging TMs requires careful reasoning about invariants. The copy machine's invariant during shuttling is: all bars to the left of the current position are marked 'x' (already copied), and all to the right are '|' (not yet copied). Prematurely restoring breaks this invariant.",
        hint: "If we restore 'x' back to '|' in rule 10 during the shuttle phase, the machine will lose track of which bars have been copied. The 'x' markers should only be restored in the final cleanup phase (rules 11-12).",
        answer: "Rule 10 should be: (q4, x, x, q0, 1). When returning left, hitting the 'x' marker means we've found our position -- we should leave the 'x' as is (it will be restored later in the cleanup phase) and move right to find the next unmarked '|' to shuttle.",
        validator: function(userInput) {
            const input = userInput.toLowerCase();
            // Must identify rule 10 and that x should stay as x (not be changed to |)
            const identifiesRule10 = /rule\s*10|rule\s*#?\s*10|tenth|10th|\b10\b/.test(input);
            const keepsX = /x\s*,?\s*x/.test(input) || /write\s*['"]?x['"]?/.test(input) || /leave.*x/.test(input) || /keep.*x/.test(input) || /unchanged/.test(input) || /should\s*(be|write|remain)\s*x/.test(input) || /x\s*to\s*x/.test(input) || /don'?t\s*restore/.test(input) || /not\s*restor/.test(input) || /preserv/.test(input);
            const mentionsEarlyRestore = /too\s*early|premature|prematurely|early|shouldn'?t\s*restore/.test(input);

            if (identifiesRule10 && (keepsX || mentionsEarlyRestore)) {
                return { correct: true, feedback: "Correct! Rule 10 should write 'x' instead of '|': (q4, x, x, q0, 1). The 'x' markers must be preserved during shuttling and only restored in the cleanup phase." };
            }
            if (keepsX && !identifiesRule10) {
                return { correct: false, feedback: "You correctly identified that 'x' should not be restored, but please specify which rule number is wrong (Rule 10)." };
            }
            return { correct: false, feedback: "Rule 10 is the problematic one. It writes '|' over the 'x' marker too early (during shuttling). The fix: change (q4, x, |, q0, 1) to (q4, x, x, q0, 1). Leave the marker as 'x' -- it gets restored in the cleanup phase (rules 11-12)." };
        }
    },

    // =====================================================================
    // LEVEL 6: Multiplication
    // =====================================================================
    {
        id: "T6.1",
        level: 6,
        question: "The tape is '.||.|||..' representing inputs 2 and 3. After multiplication (2 * 3), what should the output tape look like?",
        type: "tape",
        theory: "Regardless of the multiplication algorithm used internally, the final result of multiplying N by M is always N*M consecutive marks on the tape.",
        hint: "2 times 3 equals 6. The output is simply 6 consecutive '|' marks.",
        answer: ".||||||..",
        validator: function(userInput) {
            const t = userInput.replace(/\s+/g, '');
            const barCount = _countBars(t);
            if (barCount === 6) {
                const groups = t.match(/\|+/g);
                if (groups && groups.length === 1) {
                    return { correct: true, feedback: "Correct! 2 * 3 = 6, represented as six consecutive '|' marks." };
                }
                return { correct: false, feedback: "You have 6 bars, but they should all be in one contiguous group. The multiplication result is a single number." };
            }
            return { correct: false, feedback: "2 * 3 = 6. The output tape should have exactly 6 consecutive '|' marks: .||||||.." };
        }
    },
    {
        id: "T6.2",
        level: 6,
        question: "For the multiplication 3 * 4, how many '|' marks appear on the output tape?",
        type: "text",
        theory: "Unary multiplication maps directly to standard multiplication. The encoding may be different, but the mathematical operation is the same.",
        hint: "Multiplication in unary gives the same result as regular multiplication: 3 * 4 = ?",
        answer: "12",
        validator: function(userInput) {
            const nums = _extractNumbers(userInput);
            if (nums.includes(12)) {
                return { correct: true, feedback: "Correct! 3 * 4 = 12 bars on the output tape." };
            }
            return { correct: false, feedback: "3 * 4 = 12. The output tape would have 12 consecutive '|' marks." };
        }
    },
    {
        id: "T6.3",
        level: 6,
        question: "A multiplication machine uses the copy subroutine as a building block. It works in rounds: each round, it copies the second number (b) to the output area, then decrements the first number (a) by erasing one '|'. It repeats until 'a' reaches 0.\n\nGiven that the copy subroutine is already available as a 'black box' that copies b and appends it to the output, what additional high-level operations does the multiplication controller need to perform? Select all that apply.\n\n(A) Decrement 'a' by erasing one '|' from the first number\n(B) Detect when 'a' has reached 0 (no more '|' marks)\n(C) Reposition the head to the start of 'b' before each copy round\n(D) Sort the bars on the tape\n(E) Erase the separator between 'a' and 'b'",
        type: "multiple_choice",
        theory: "Complex TM programs are built from simpler subroutines. The multiplication machine uses the copy subroutine inside a loop, and the loop itself needs counter management and control flow.",
        hint: "Think about what a loop needs: a way to repeat (C gets back to the start), a counter (A decrements it), and a termination condition (B checks for zero).",
        answer: "A, B, C",
        validator: function(userInput) {
            const input = userInput.toUpperCase().replace(/[^A-E]/g, '');
            const selected = [...new Set(input.split(''))].sort().join('');
            if (selected === 'ABC') {
                return { correct: true, feedback: "Correct! The multiplication controller needs to: (A) decrement 'a', (B) detect when 'a' is zero, and (C) reposition to 'b' for each round. Sorting (D) and erasing the separator (E) are not needed." };
            }
            if (selected.includes('A') && selected.includes('B') && selected.includes('C') && (selected.includes('D') || selected.includes('E'))) {
                return { correct: false, feedback: "You correctly identified A, B, and C, but also selected extra options. D (sorting) is irrelevant to multiplication, and E (erasing the separator) is not part of the loop control." };
            }
            return { correct: false, feedback: "The correct answers are A, B, and C. The multiplication loop needs: (A) a decrement operation for the counter, (B) a zero-check to know when to stop, and (C) repositioning to copy 'b' again each round." };
        }
    },

    // =====================================================================
    // LEVEL 7: The Universal Machine
    // =====================================================================
    {
        id: "T7.1",
        level: 7,
        question: "We encode a TM rule using the following scheme: states are numbered (q0=1, q1=2, ..., qH=0), symbols are coded ('.'=1, '|'=2), directions (-1=1, 0=2, 1=3). A rule (state, read, write, newState, dir) is encoded as 5 numbers separated by '.' on the tape, and rules are separated by '..'.\n\nEncode the rule (q0, |, ., q1, 1) using this scheme.",
        type: "text",
        theory: "To encode a TM as data, we need a systematic way to represent states, symbols, and directions as numbers. Any consistent encoding works, as long as the UTM knows how to decode it.",
        hint: "Map each component: q0 maps to 1, '|' maps to 2, '.' maps to 1, q1 maps to 2, direction right (1) maps to 3.",
        answer: "1.2.1.2.3",
        validator: function(userInput) {
            const t = userInput.replace(/\s+/g, '');
            // Accept various separators
            const nums = t.replace(/[.,\-;: ]/g, '.').split('.').filter(Boolean).map(Number);
            if (nums.length === 5 && nums[0] === 1 && nums[1] === 2 && nums[2] === 1 && nums[3] === 2 && nums[4] === 3) {
                return { correct: true, feedback: "Correct! q0=1, |=2, .=1, q1=2, right=3 gives the encoding 1.2.1.2.3." };
            }
            return { correct: false, feedback: "Using the encoding: q0=1, q1=2, qH=0; '.'=1, '|'=2; left(-1)=1, stay(0)=2, right(1)=3. The rule (q0, |, ., q1, 1) encodes as: 1.2.1.2.3." };
        }
    },
    {
        id: "T7.2",
        level: 7,
        question: "A UTM is simulating a simple machine with one rule: (q0, ., |, q0, 1). The simulated machine starts on tape '....' in state q0. After the UTM executes 3 simulation cycles (each cycle simulates one step of the encoded machine), what does the simulated tape look like?",
        type: "tape",
        theory: "A UTM simulates the encoded machine by: (1) reading the current state and symbol of the simulated machine from its working area, (2) looking up the matching rule in the encoded description, (3) applying the rule's write/move/new-state to the simulated tape, and (4) repeating.",
        hint: "The encoded machine always writes '|' and moves right, regardless of what it reads. After 3 steps, it has written 3 bars starting from the leftmost position.",
        answer: "|||.",
        validator: function(userInput) {
            const t = userInput.replace(/\s+/g, '');
            const norm = _normalizeTape(t);
            // Should have 3 bars at the start
            if (/^\|{3}/.test(norm) || /^\|{3}/.test(t) || t === '|||.' || t === '|||..' || t === '.|||.' || t === '.|||..') {
                return { correct: true, feedback: "Correct! The simulated machine writes '|' at each position and moves right. After 3 steps: |||. (3 bars followed by blanks)." };
            }
            const barCount = _countBars(t);
            if (barCount === 3) {
                return { correct: true, feedback: "Correct! After 3 simulation cycles, 3 bars have been written." };
            }
            return { correct: false, feedback: "The rule (q0, ., |, q0, 1) writes '|' and moves right every step. After 3 steps, positions 0, 1, 2 each have '|', giving the tape |||. (with blanks after)." };
        }
    },
    {
        id: "T7.3",
        level: 7,
        question: "Which of the following statements about Universal Turing Machines are TRUE?\n\n(A) A UTM is more powerful than a regular TM -- it can compute things no regular TM can.\n(B) A UTM is a single, fixed machine whose rules never change.\n(C) A UTM can simulate itself if given its own description as input.\n(D) Every programming language is essentially a UTM.\n(E) A UTM needs an infinitely long description to handle all possible TMs.",
        type: "multiple_choice",
        theory: "Universality is a profound concept: a single finite machine can simulate any computation. Modern computers are essentially UTMs -- their hardware is fixed, but they can run any program.",
        hint: "A UTM has the same computational power as any individual TM -- no more, no less. But it achieves universality by being programmable through its input.",
        answer: "B, C, D",
        validator: function(userInput) {
            const input = userInput.toUpperCase().replace(/[^A-E]/g, '');
            const selected = [...new Set(input.split(''))].sort().join('');
            if (selected === 'BCD') {
                return { correct: true, feedback: "Correct! (B) A UTM has fixed rules. (C) A UTM can simulate itself (self-reference is possible). (D) Every Turing-complete language is essentially a UTM. (A) is false: UTMs compute exactly the same class as regular TMs. (E) is false: the UTM itself is finite." };
            }
            if (selected.includes('A')) {
                return { correct: false, feedback: "A is false: a UTM is NOT more powerful than a regular TM. It computes the same class of functions -- it's just more flexible because it's programmable. The correct answers are B, C, and D." };
            }
            if (selected.includes('E')) {
                return { correct: false, feedback: "E is false: the UTM itself has a fixed, finite description. It's the INPUT tape that can be arbitrarily long. The correct answers are B, C, and D." };
            }
            return { correct: false, feedback: "The correct answers are B, C, and D. (A) is false (same computational power). (E) is false (UTM is finite; only input is unbounded)." };
        }
    },

    // =====================================================================
    // LEVEL 8: The Halting Problem
    // =====================================================================
    {
        id: "T8.1",
        level: 8,
        question: "For each of the following machines, determine whether they HALT or LOOP FOREVER:\n\n(A) A machine with rules: (q0, ., ., q0, 1). Input tape: all blanks.\n(B) A machine with rules: (q0, |, ., qH, 0). Input tape: '.|..'.\n(C) A machine with rules: (q0, ., ., q1, 1), (q1, ., ., q0, -1). Input tape: '...'.",
        type: "text",
        theory: "Some machines halt, some don't. For specific machines with specific inputs, we can often determine halting by hand. The Halting Problem says we can't build a SINGLE machine that answers this for ALL machines.",
        hint: "A machine halts when it reaches a (state, symbol) pair with no matching rule. Check each machine: does it ever reach a configuration with no applicable rule?",
        answer: "(A) Loops forever, (B) Halts immediately, (C) Loops forever",
        validator: function(userInput) {
            const input = userInput.toLowerCase();

            // Parse answers for A, B, C
            // A: loops forever (rule q0,. exists and tape is all blanks)
            // B: halts (no rule for q0,., so it halts immediately at position 0)
            // C: loops forever (bounces between positions)
            let aCorrect = false, bCorrect = false, cCorrect = false;

            // Try to find answer for each part
            // Look for (A)...loop or (A)...halt patterns
            const partsA = input.match(/\(?\s*a\s*\)?[:\s]*([^(BC]*)/i);
            const partsB = input.match(/\(?\s*b\s*\)?[:\s]*([^(AC]*)/i);
            const partsC = input.match(/\(?\s*c\s*\)?[:\s]*([^(AB]*)/i);

            if (partsA) {
                aCorrect = /loop|forever|infinite|never\s*halt|doesn'?t\s*halt|does\s*not\s*halt/.test(partsA[1]);
            }
            if (partsB) {
                bCorrect = /halt|stop|terminat|immediate/.test(partsB[1]) && !/loop|forever|infinite|never/.test(partsB[1]);
            }
            if (partsC) {
                cCorrect = /loop|forever|infinite|never\s*halt|doesn'?t\s*halt|does\s*not\s*halt|oscillat|bounce/.test(partsC[1]);
            }

            // Fallback: if we can't parse by letter, check general content
            if (!partsA && !partsB && !partsC) {
                const loopCount = (input.match(/loop/g) || []).length;
                const haltCount = (input.match(/halt/g) || []).length;
                if (loopCount >= 2 && haltCount >= 1) {
                    aCorrect = bCorrect = cCorrect = true; // rough heuristic
                }
            }

            if (aCorrect && bCorrect && cCorrect) {
                return { correct: true, feedback: "Correct! (A) loops forever: rule (q0,.) keeps moving right on an infinite blank tape. (B) halts immediately: no rule for (q0,'.'), so it halts at position 0. (C) loops forever: bounces between positions 0 and 1 endlessly." };
            }

            const feedback = [];
            if (!aCorrect) feedback.push("(A) LOOPS FOREVER: the rule (q0, ., ., q0, 1) matches at every position on a blank tape.");
            if (!bCorrect) feedback.push("(B) HALTS: the only rule requires reading '|', but the machine starts on '.' with no matching rule, so it halts immediately.");
            if (!cCorrect) feedback.push("(C) LOOPS FOREVER: q0 reads '.' and moves right to q1, then q1 reads '.' and moves left to q0, oscillating forever.");
            return { correct: false, feedback: feedback.join(' ') };
        }
    },
    {
        id: "T8.2",
        level: 8,
        question: "Turing's proof of undecidability uses a diagonal argument. Suppose a halting decider H(M, x) exists that outputs 'halt' or 'loop'. We build a new machine D that takes input M and does: if H(M, M) = 'halt', then D loops forever; if H(M, M) = 'loop', then D halts.\n\nNow we ask: what happens when we run D(D)? Fill in the contradiction:\n- If D(D) halts, then H(D, D) must have returned ______, which means D should ______.\n- If D(D) loops, then H(D, D) must have returned ______, which means D should ______.",
        type: "text",
        theory: "The diagonal argument creates a machine that deliberately defies any would-be halting decider. By doing the opposite of what the decider predicts, it guarantees the decider must be wrong in at least one case.",
        hint: "Remember D's definition: it does the OPPOSITE of what H predicts. If H says 'halt', D loops. If H says 'loop', D halts. Now apply D to itself...",
        answer: "If D(D) halts, then H(D,D) returned 'loop', which means D should halt (contradiction: H was wrong). If D(D) loops, then H(D,D) returned 'halt', which means D should loop (contradiction: H was wrong).",
        validator: function(userInput) {
            const input = userInput.toLowerCase();

            // Key elements of the contradiction:
            // 1. If D(D) halts -> H returned "loop" -> D should halt (or: but D was defined to halt when H says loop, so H was wrong)
            // 2. If D(D) loops -> H returned "halt" -> D should loop (or: but D was defined to loop when H says halt, so H was wrong)
            const hasContradiction1 = /d\(d\)\s*(halt|terminat)/.test(input) && /h.*return\w*\s*['"]?loop/.test(input);
            const hasContradiction2 = /d\(d\)\s*(loop|doesn'?t halt|never halt)/.test(input) && /h.*return\w*\s*['"]?halt/.test(input);
            const mentionsContradiction = /contradict/.test(input);
            const mentionsOpposite = /opposite/.test(input);
            const mentionsBothCases = /both/.test(input) || (hasContradiction1 && hasContradiction2);

            // Accept if they capture the essential contradiction
            if (hasContradiction1 && hasContradiction2) {
                return { correct: true, feedback: "Correct! Both cases lead to contradiction: H must give the wrong answer. Therefore, no such halting decider H can exist." };
            }
            if (mentionsContradiction && (mentionsOpposite || mentionsBothCases)) {
                return { correct: true, feedback: "Correct! The self-referential construction ensures D always does the opposite of what H predicts, creating an unavoidable contradiction." };
            }
            // Looser check: mentions loop and halt in both directions
            if (/loop/.test(input) && /halt/.test(input) && /contradict|impossible|cannot exist|can'?t exist|paradox/.test(input)) {
                return { correct: true, feedback: "Correct! The contradiction proves that no halting decider H can exist." };
            }
            return { correct: false, feedback: "Fill in: If D(D) halts, H(D,D) must have returned 'loop' (because D halts when H says 'loop'), but D actually halted -- so H was wrong. If D(D) loops, H(D,D) must have returned 'halt' (because D loops when H says 'halt'), but D actually loops -- so H was wrong again. Both cases contradict H's correctness." };
        }
    },
    {
        id: "T8.3",
        level: 8,
        question: "Which of the following are consequences of the undecidability of the halting problem?\n\n(A) No compiler can detect all infinite loops in all programs.\n(B) There exist specific programs for which we can never prove whether they halt.\n(C) Mathematics is inconsistent.\n(D) It is impossible to verify any program's correctness.\n(E) No single algorithm can determine, for every possible program and input, whether the program terminates.",
        type: "multiple_choice",
        theory: "Undecidability constrains what algorithms can do in general, but it does not prevent us from analyzing specific programs. Many practical programs can be proved to halt (or not) using domain-specific techniques.",
        hint: "The halting problem is about the impossibility of a UNIVERSAL method. It does not say that individual cases are unsolvable, nor does it say mathematics is broken.",
        answer: "A, E",
        validator: function(userInput) {
            const input = userInput.toUpperCase().replace(/[^A-E]/g, '');
            const selected = [...new Set(input.split(''))].sort().join('');
            if (selected === 'AE') {
                return { correct: true, feedback: "Correct! (A) No compiler can catch ALL infinite loops (that would solve the halting problem). (E) No single algorithm works for ALL programs. (B) is subtle: individual cases may be provable. (C) is wrong: undecidability is not inconsistency. (D) is wrong: we can verify specific programs." };
            }
            if (selected.includes('C')) {
                return { correct: false, feedback: "C is wrong: undecidability does not mean mathematics is inconsistent. Incompleteness (Goedel) and undecidability (Turing) are about limitations, not contradictions. The correct answers are A and E." };
            }
            if (selected.includes('B')) {
                return { correct: false, feedback: "B is subtle but incorrect as stated. The halting problem says no single ALGORITHM can decide all cases, but individual specific programs can often be analyzed by humans or specialized proof techniques. The correct answers are A and E." };
            }
            if (selected.includes('D')) {
                return { correct: false, feedback: "D is false: we CAN verify specific programs' correctness. We just can't build a single universal verifier for ALL programs. The correct answers are A and E." };
            }
            return { correct: false, feedback: "The correct answers are A and E. Both express the impossibility of a universal algorithm for detecting termination." };
        }
    }
];


// ---------------------------------------------------------------------------
// TapeVisualizer
// ---------------------------------------------------------------------------

class TapeVisualizer {
    /**
     * @param {HTMLElement} containerElement - DOM element to render the tape into
     */
    constructor(containerElement) {
        this.container = containerElement;
        this.speed = 500; // ms per animation frame
        this._cells = [];
        this._headEl = null;
        this._stateEl = null;
        this._init();
    }

    /** Set up the DOM structure. */
    _init() {
        this.container.classList.add('tm-visualizer');

        // State display
        this._stateEl = document.createElement('div');
        this._stateEl.className = 'tm-state-display';
        this.container.appendChild(this._stateEl);

        // Tape container (scrollable)
        this._tapeContainer = document.createElement('div');
        this._tapeContainer.className = 'tm-tape-container';
        this.container.appendChild(this._tapeContainer);

        // Tape element
        this._tapeEl = document.createElement('div');
        this._tapeEl.className = 'tm-tape';
        this._tapeContainer.appendChild(this._tapeEl);

        // Head pointer
        this._headEl = document.createElement('div');
        this._headEl.className = 'tm-head';
        this._headEl.innerHTML = '<span class="tm-head-arrow">&#9650;</span>';
        this.container.appendChild(this._headEl);

        // Inject styles if not already present
        if (!document.getElementById('tm-visualizer-styles')) {
            const style = document.createElement('style');
            style.id = 'tm-visualizer-styles';
            style.textContent = `
                .tm-visualizer {
                    font-family: 'Courier New', monospace;
                    padding: 20px;
                    position: relative;
                }
                .tm-state-display {
                    text-align: center;
                    font-size: 1.3em;
                    font-weight: bold;
                    margin-bottom: 12px;
                    color: #e0e0e0;
                    min-height: 1.5em;
                }
                .tm-tape-container {
                    overflow-x: auto;
                    padding: 10px 0;
                    scrollbar-width: thin;
                }
                .tm-tape {
                    display: inline-flex;
                    gap: 0;
                    min-width: 100%;
                    justify-content: center;
                }
                .tm-cell {
                    width: 44px;
                    height: 44px;
                    border: 2px solid #555;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 1.5em;
                    font-weight: bold;
                    background: #1a1a2e;
                    color: #e0e0e0;
                    transition: background-color 0.3s ease, color 0.3s ease, transform 0.2s ease;
                    flex-shrink: 0;
                }
                .tm-cell:not(:first-child) {
                    border-left: none;
                }
                .tm-cell.tm-cell-active {
                    background: #e94560;
                    color: #fff;
                    transform: scale(1.1);
                    z-index: 2;
                    border-color: #e94560;
                }
                .tm-cell.tm-cell-highlight {
                    background: #0f3460;
                    color: #fff;
                }
                .tm-cell.tm-cell-written {
                    background: #16c79a;
                    color: #1a1a2e;
                    transition: background-color 0.1s ease;
                }
                .tm-cell.tm-cell-mark {
                    color: #ffd700;
                }
                .tm-cell.tm-cell-blank {
                    color: #666;
                }
                .tm-head {
                    text-align: center;
                    margin-top: 4px;
                    transition: margin-left 0.3s ease;
                    pointer-events: none;
                }
                .tm-head-arrow {
                    font-size: 1.3em;
                    color: #e94560;
                }
            `;
            document.head.appendChild(style);
        }
    }

    /**
     * Render the tape, head position, and current state.
     * @param {Array} tape - Array of '.' and '|' characters
     * @param {number} headPosition - Current head index
     * @param {string} currentState - Current state name
     */
    render(tape, headPosition, currentState) {
        // Update state display
        this._stateEl.textContent = `State: ${currentState}`;

        // Clear tape
        this._tapeEl.innerHTML = '';
        this._cells = [];

        // Build cells
        for (let i = 0; i < tape.length; i++) {
            const cell = document.createElement('div');
            cell.className = 'tm-cell';

            if (tape[i] === '|') {
                cell.classList.add('tm-cell-mark');
            } else {
                cell.classList.add('tm-cell-blank');
            }

            if (i === headPosition) {
                cell.classList.add('tm-cell-active');
            }

            cell.textContent = tape[i];
            cell.dataset.index = i;
            this._tapeEl.appendChild(cell);
            this._cells.push(cell);
        }

        // Scroll to keep head visible
        this._scrollToHead(headPosition);
    }

    /**
     * Animate a single step transition.
     * @param {string} fromState
     * @param {string} toState
     * @param {number} direction - -1, 0, or 1
     * @param {string} oldValue - value that was read
     * @param {string} newValue - value that was written
     */
    animateStep(fromState, toState, direction, oldValue, newValue) {
        // Find the currently active cell
        const activeCell = this._tapeEl.querySelector('.tm-cell-active');
        if (!activeCell) return;

        const idx = parseInt(activeCell.dataset.index, 10);

        // Flash the written value
        if (oldValue !== newValue) {
            activeCell.classList.add('tm-cell-written');
            activeCell.textContent = newValue;
            setTimeout(() => {
                activeCell.classList.remove('tm-cell-written');
            }, this.speed * 0.6);
        }

        // Update state display with transition info
        this._stateEl.textContent = `${fromState} \u2192 ${toState}  |  Read: ${oldValue}  Write: ${newValue}  Move: ${direction === 1 ? 'R' : direction === -1 ? 'L' : 'S'}`;
    }

    /**
     * Highlight a specific position on the tape.
     * @param {number} position
     */
    highlight(position) {
        // Remove all existing highlights
        this._cells.forEach(c => c.classList.remove('tm-cell-highlight'));

        if (position >= 0 && position < this._cells.length) {
            this._cells[position].classList.add('tm-cell-highlight');
        }
    }

    /**
     * Set animation speed.
     * @param {number} speed - Milliseconds per step
     */
    setSpeed(speed) {
        this.speed = speed;
    }

    /** Scroll the tape container so the head is visible. */
    _scrollToHead(headPosition) {
        if (this._cells[headPosition]) {
            this._cells[headPosition].scrollIntoView({
                behavior: 'smooth',
                block: 'nearest',
                inline: 'center'
            });
        }
    }
}


// ---------------------------------------------------------------------------
// RuleEditor
// ---------------------------------------------------------------------------

class RuleEditor {
    /**
     * @param {HTMLElement} containerElement - DOM element for the rule editor
     */
    constructor(containerElement) {
        this.container = containerElement;
        this._rules = [];
        this._init();
    }

    /** Build the editor DOM. */
    _init() {
        this.container.classList.add('tm-rule-editor');

        // Inject styles if not already present
        if (!document.getElementById('tm-rule-editor-styles')) {
            const style = document.createElement('style');
            style.id = 'tm-rule-editor-styles';
            style.textContent = `
                .tm-rule-editor {
                    font-family: 'Courier New', monospace;
                    padding: 16px;
                }
                .tm-rule-editor h3 {
                    color: #e0e0e0;
                    margin-top: 0;
                }
                .tm-rule-table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-bottom: 12px;
                }
                .tm-rule-table th {
                    background: #0f3460;
                    color: #e0e0e0;
                    padding: 8px 6px;
                    text-align: center;
                    font-size: 0.85em;
                }
                .tm-rule-table td {
                    padding: 4px;
                    text-align: center;
                }
                .tm-rule-table tr:nth-child(even) td {
                    background: rgba(255,255,255,0.03);
                }
                .tm-rule-table input, .tm-rule-table select {
                    width: 60px;
                    padding: 4px 6px;
                    background: #1a1a2e;
                    color: #e0e0e0;
                    border: 1px solid #555;
                    border-radius: 3px;
                    text-align: center;
                    font-family: inherit;
                    font-size: 0.95em;
                }
                .tm-rule-table select {
                    width: 72px;
                }
                .tm-rule-table input:focus, .tm-rule-table select:focus {
                    border-color: #e94560;
                    outline: none;
                }
                .tm-rule-btn {
                    padding: 6px 14px;
                    border: none;
                    border-radius: 4px;
                    cursor: pointer;
                    font-family: inherit;
                    font-size: 0.9em;
                    margin-right: 6px;
                    transition: background 0.2s;
                }
                .tm-rule-btn-add {
                    background: #16c79a;
                    color: #1a1a2e;
                }
                .tm-rule-btn-add:hover { background: #1dd1a1; }
                .tm-rule-btn-remove {
                    background: #e94560;
                    color: #fff;
                    padding: 4px 10px;
                    font-size: 0.8em;
                }
                .tm-rule-btn-remove:hover { background: #ff6b81; }
                .tm-rule-validation {
                    margin-top: 8px;
                    padding: 8px;
                    border-radius: 4px;
                    font-size: 0.9em;
                }
                .tm-rule-validation.valid {
                    background: rgba(22,199,154,0.15);
                    color: #16c79a;
                    border: 1px solid #16c79a;
                }
                .tm-rule-validation.invalid {
                    background: rgba(233,69,96,0.15);
                    color: #e94560;
                    border: 1px solid #e94560;
                }
            `;
            document.head.appendChild(style);
        }

        // Header
        const header = document.createElement('h3');
        header.textContent = 'Rule Editor';
        this.container.appendChild(header);

        // Table
        this._tableEl = document.createElement('table');
        this._tableEl.className = 'tm-rule-table';
        this._tableEl.innerHTML = `
            <thead>
                <tr>
                    <th>State</th>
                    <th>Read</th>
                    <th>Write</th>
                    <th>Next State</th>
                    <th>Direction</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        `;
        this.container.appendChild(this._tableEl);
        this._tbody = this._tableEl.querySelector('tbody');

        // Add button
        const addBtn = document.createElement('button');
        addBtn.className = 'tm-rule-btn tm-rule-btn-add';
        addBtn.textContent = '+ Add Rule';
        addBtn.addEventListener('click', () => this._addRow());
        this.container.appendChild(addBtn);

        // Validation message area
        this._validationEl = document.createElement('div');
        this._validationEl.className = 'tm-rule-validation';
        this._validationEl.style.display = 'none';
        this.container.appendChild(this._validationEl);
    }

    /** Add an empty row to the editor. */
    _addRow(state, read, write, nextState, dir) {
        const tr = document.createElement('tr');

        const stateVal = state !== undefined ? state : '';
        const readVal = read !== undefined ? read : '.';
        const writeVal = write !== undefined ? write : '.';
        const nextVal = nextState !== undefined ? nextState : '';
        const dirVal = dir !== undefined ? dir : 1;

        tr.innerHTML = `
            <td><input type="text" class="rule-state" value="${stateVal}" placeholder="state"></td>
            <td>
                <select class="rule-read">
                    <option value="." ${readVal === '.' ? 'selected' : ''}>. (blank)</option>
                    <option value="|" ${readVal === '|' ? 'selected' : ''}>| (mark)</option>
                </select>
            </td>
            <td>
                <select class="rule-write">
                    <option value="." ${writeVal === '.' ? 'selected' : ''}>. (blank)</option>
                    <option value="|" ${writeVal === '|' ? 'selected' : ''}>| (mark)</option>
                </select>
            </td>
            <td><input type="text" class="rule-next-state" value="${nextVal}" placeholder="next"></td>
            <td>
                <select class="rule-dir">
                    <option value="-1" ${dirVal === -1 ? 'selected' : ''}>Left (-1)</option>
                    <option value="0" ${dirVal === 0 ? 'selected' : ''}>Stay (0)</option>
                    <option value="1" ${dirVal === 1 ? 'selected' : ''}>Right (1)</option>
                </select>
            </td>
            <td><button class="tm-rule-btn tm-rule-btn-remove">X</button></td>
        `;

        tr.querySelector('.tm-rule-btn-remove').addEventListener('click', () => {
            tr.remove();
        });

        this._tbody.appendChild(tr);
    }

    /**
     * Get all user-defined rules as an array of rule objects.
     * @returns {Array}
     */
    getRules() {
        const rows = this._tbody.querySelectorAll('tr');
        const rules = [];
        rows.forEach(row => {
            const state = row.querySelector('.rule-state').value.trim();
            const read = row.querySelector('.rule-read').value;
            const write = row.querySelector('.rule-write').value;
            const nextState = row.querySelector('.rule-next-state').value.trim();
            const dir = parseInt(row.querySelector('.rule-dir').value, 10);

            if (state) {
                rules.push(makeRule(state, read, write, nextState, dir));
            }
        });
        return rules;
    }

    /**
     * Pre-populate the editor with a set of rules.
     * @param {Array} rules
     */
    setRules(rules) {
        this._tbody.innerHTML = '';
        rules.forEach(r => {
            this._addRow(r.state, r.read, r.write, r.nextState, r.dir);
        });
    }

    /**
     * Validate the current rules.
     * @returns {{valid: boolean, errors: string[]}}
     */
    validate() {
        const rules = this.getRules();
        const errors = [];

        if (rules.length === 0) {
            errors.push('No rules defined.');
        }

        // Check for duplicate (state, read) pairs
        const seen = new Set();
        rules.forEach((r, i) => {
            const key = `${r.state}:${r.read}`;
            if (seen.has(key)) {
                errors.push(`Duplicate rule for state "${r.state}" reading "${r.read}" (rule ${i + 1}).`);
            }
            seen.add(key);

            if (!r.state) {
                errors.push(`Rule ${i + 1}: state name is empty.`);
            }
            if (!r.nextState && r.nextState !== '0') {
                errors.push(`Rule ${i + 1}: next state is empty.`);
            }
            if (r.read !== '.' && r.read !== '|') {
                errors.push(`Rule ${i + 1}: read symbol must be '.' or '|'.`);
            }
            if (r.write !== '.' && r.write !== '|') {
                errors.push(`Rule ${i + 1}: write symbol must be '.' or '|'.`);
            }
            if (![- 1, 0, 1].includes(r.dir)) {
                errors.push(`Rule ${i + 1}: direction must be -1, 0, or 1.`);
            }
        });

        const result = {
            valid: errors.length === 0,
            errors: errors
        };

        // Display validation result
        if (result.valid) {
            this._validationEl.className = 'tm-rule-validation valid';
            this._validationEl.textContent = 'All rules are valid.';
        } else {
            this._validationEl.className = 'tm-rule-validation invalid';
            this._validationEl.innerHTML = errors.map(e => `<div>${e}</div>`).join('');
        }
        this._validationEl.style.display = 'block';

        return result;
    }

    /**
     * Add a single rule programmatically.
     */
    addRule(state, readSymbol, writeSymbol, newState, direction) {
        this._addRow(state, readSymbol, writeSymbol, newState, direction);
    }

    /**
     * Remove a rule by index.
     * @param {number} index
     */
    removeRule(index) {
        const rows = this._tbody.querySelectorAll('tr');
        if (index >= 0 && index < rows.length) {
            rows[index].remove();
        }
    }
}


// ---------------------------------------------------------------------------
// Utility: parseTape / encodeTape
// ---------------------------------------------------------------------------

/**
 * Parse a tape string into an array of numbers.
 * e.g. ".|||.||.." => [3, 2]
 */
function parseTape(tapeStr) {
    if (Array.isArray(tapeStr)) tapeStr = tapeStr.join('');
    const matches = tapeStr.match(/\|+/g);
    return matches ? matches.map(m => m.length) : [];
}

/**
 * Encode an array of numbers into a tape string.
 * e.g. [3, 2] => ".|||.||.."
 */
function encodeTape(numbers) {
    if (!numbers || numbers.length === 0) return '..';
    return '.' + numbers.map(n => '|'.repeat(n)).join('.') + '..';
}


// ---------------------------------------------------------------------------
// Export to window globals
// ---------------------------------------------------------------------------

window.TuringMachine = TuringMachine;
window.TapeVisualizer = TapeVisualizer;
window.RuleEditor = RuleEditor;
window.TURING_LEVELS = TURING_LEVELS;
window.makeRule = makeRule;
window.parseTape = parseTape;
window.encodeTape = encodeTape;

// Pre-built machine factories
window.createTapeReaderMachine = createTapeReaderMachine;
window.createStatesDemo = createStatesDemo;
window.createSuccessorMachine = createSuccessorMachine;
window.createAdditionMachine = createAdditionMachine;
window.createCopyMachine = createCopyMachine;
window.createMultiplicationMachine = createMultiplicationMachine;
window.createUniversalMachineDemo = createUniversalMachineDemo;
window.createHaltingProblemDemo = createHaltingProblemDemo;
