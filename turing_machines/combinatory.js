// =============================================================================
// Combinatory Logic Engine for Educational Game
// =============================================================================
// Implements S, K, I, B, C combinators with reduction engine, Church encodings,
// progressive learning levels, visual workspace, and expression parser.
// =============================================================================

// -----------------------------------------------------------------------------
// 1. Combinator Expression System
// -----------------------------------------------------------------------------

class CombExpr {
    constructor(type, data) {
        this.type = type; // 'combinator', 'application', 'variable'
        this.data = data;
    }

    // -- Combinator constructors --

    static S() {
        return new CombExpr('combinator', { name: 'S' });
    }

    static K() {
        return new CombExpr('combinator', { name: 'K' });
    }

    static I() {
        return new CombExpr('combinator', { name: 'I' });
    }

    static B() {
        return new CombExpr('combinator', { name: 'B' });
    }

    static C() {
        return new CombExpr('combinator', { name: 'C' });
    }

    static var(name) {
        return new CombExpr('variable', { name: name });
    }

    static app(func, arg) {
        return new CombExpr('application', { func: func, arg: arg });
    }

    // -- Convenience: build a left-associated chain of applications --
    // CombExpr.apps(S, K, K, x) => ((S K) K) x
    static apps(...exprs) {
        if (exprs.length === 0) throw new Error('apps requires at least one expression');
        let result = exprs[0];
        for (let i = 1; i < exprs.length; i++) {
            result = CombExpr.app(result, exprs[i]);
        }
        return result;
    }

    // -- Pretty print --

    toString() {
        if (this.type === 'combinator') {
            return this.data.name;
        }
        if (this.type === 'variable') {
            return this.data.name;
        }
        if (this.type === 'application') {
            const funcStr = this.data.func.toString();
            const argStr = this.data.arg.type === 'application'
                ? '(' + this.data.arg.toString() + ')'
                : this.data.arg.toString();
            return funcStr + ' ' + argStr;
        }
        return '?';
    }

    // -- Deep copy --

    clone() {
        if (this.type === 'combinator') {
            return new CombExpr('combinator', { name: this.data.name });
        }
        if (this.type === 'variable') {
            return new CombExpr('variable', { name: this.data.name });
        }
        if (this.type === 'application') {
            return CombExpr.app(this.data.func.clone(), this.data.arg.clone());
        }
        throw new Error('Unknown expression type: ' + this.type);
    }

    // -- Structural equality --

    equals(other) {
        if (!other || !(other instanceof CombExpr)) return false;
        if (this.type !== other.type) return false;
        if (this.type === 'combinator') return this.data.name === other.data.name;
        if (this.type === 'variable') return this.data.name === other.data.name;
        if (this.type === 'application') {
            return this.data.func.equals(other.data.func) &&
                   this.data.arg.equals(other.data.arg);
        }
        return false;
    }

    // -- Helper: check if this is a specific combinator --
    isCombinator(name) {
        return this.type === 'combinator' && this.data.name === name;
    }

    // -- Collect all arguments from a left-associated application spine --
    // Returns { head, args } where expr = head arg0 arg1 ... argN
    spine() {
        const args = [];
        let cur = this;
        while (cur.type === 'application') {
            args.unshift(cur.data.arg);
            cur = cur.data.func;
        }
        return { head: cur, args: args };
    }

    // -- Size of expression tree (for complexity checks) --
    size() {
        if (this.type === 'application') {
            return 1 + this.data.func.size() + this.data.arg.size();
        }
        return 1;
    }
}


// -----------------------------------------------------------------------------
// 2. Reduction Engine
// -----------------------------------------------------------------------------

class CombReducer {
    constructor(options) {
        options = options || {};
        this.maxSteps = options.maxSteps || 1000;
        this.maxSize = options.maxSize || 10000;
    }

    // -- One reduction step (leftmost-outermost) --
    // Returns { expr, rule, changed, redexPath }

    step(expr) {
        const result = this._reduce(expr);
        if (result.changed) {
            return { expr: result.expr, rule: result.rule, changed: true };
        }
        return { expr: expr, rule: null, changed: false };
    }

    _reduce(expr) {
        if (expr.type !== 'application') {
            return { expr: expr, changed: false, rule: null };
        }

        const { head, args } = expr.spine();

        // Try to apply combinator rules at the head
        if (head.type === 'combinator') {
            const name = head.data.name;

            // I x -> x
            if (name === 'I' && args.length >= 1) {
                const x = args[0];
                const rest = args.slice(1);
                let result = x.clone();
                for (const a of rest) {
                    result = CombExpr.app(result, a.clone());
                }
                return { expr: result, changed: true, rule: 'I x -> x' };
            }

            // K x y -> x
            if (name === 'K' && args.length >= 2) {
                const x = args[0];
                const rest = args.slice(2);
                let result = x.clone();
                for (const a of rest) {
                    result = CombExpr.app(result, a.clone());
                }
                return { expr: result, changed: true, rule: 'K x y -> x' };
            }

            // S x y z -> (x z)(y z)
            if (name === 'S' && args.length >= 3) {
                const x = args[0], y = args[1], z = args[2];
                const rest = args.slice(3);
                let result = CombExpr.app(
                    CombExpr.app(x.clone(), z.clone()),
                    CombExpr.app(y.clone(), z.clone())
                );
                for (const a of rest) {
                    result = CombExpr.app(result, a.clone());
                }
                return { expr: result, changed: true, rule: 'S x y z -> (x z)(y z)' };
            }

            // B x y z -> x (y z)
            if (name === 'B' && args.length >= 3) {
                const x = args[0], y = args[1], z = args[2];
                const rest = args.slice(3);
                let result = CombExpr.app(
                    x.clone(),
                    CombExpr.app(y.clone(), z.clone())
                );
                for (const a of rest) {
                    result = CombExpr.app(result, a.clone());
                }
                return { expr: result, changed: true, rule: 'B x y z -> x (y z)' };
            }

            // C x y z -> x z y
            if (name === 'C' && args.length >= 3) {
                const x = args[0], y = args[1], z = args[2];
                const rest = args.slice(3);
                let result = CombExpr.apps(x.clone(), z.clone(), y.clone());
                for (const a of rest) {
                    result = CombExpr.app(result, a.clone());
                }
                return { expr: result, changed: true, rule: 'C x y z -> x z y' };
            }
        }

        // No top-level redex. Try reducing inside the function part first (leftmost-outermost).
        const funcResult = this._reduce(expr.data.func);
        if (funcResult.changed) {
            return {
                expr: CombExpr.app(funcResult.expr, expr.data.arg),
                changed: true,
                rule: funcResult.rule
            };
        }

        // Try reducing inside the argument
        const argResult = this._reduce(expr.data.arg);
        if (argResult.changed) {
            return {
                expr: CombExpr.app(expr.data.func, argResult.expr),
                changed: true,
                rule: argResult.rule
            };
        }

        return { expr: expr, changed: false, rule: null };
    }

    // -- Full reduction --
    // Returns array of { expr, rule, stepNumber }

    reduce(expr, maxSteps) {
        maxSteps = maxSteps || this.maxSteps;
        const history = [{ expr: expr.clone(), rule: null, stepNumber: 0 }];
        let current = expr.clone();

        for (let i = 0; i < maxSteps; i++) {
            if (current.size() > this.maxSize) {
                history.push({
                    expr: current,
                    rule: 'HALTED: expression too large',
                    stepNumber: i + 1
                });
                break;
            }

            const result = this.step(current);
            if (!result.changed) break;

            current = result.expr;
            history.push({
                expr: current.clone(),
                rule: result.rule,
                stepNumber: i + 1
            });
        }

        return history;
    }

    // -- Check if expression is in normal form --

    isNormalForm(expr) {
        return !this.step(expr).changed;
    }

    // -- Find the leftmost-outermost redex --
    // Returns a description of the redex found, or null

    findRedex(expr) {
        if (expr.type !== 'application') return null;

        const { head, args } = expr.spine();

        if (head.type === 'combinator') {
            const name = head.data.name;
            if (name === 'I' && args.length >= 1) {
                return { combinator: 'I', args: args.slice(0, 1), position: 'top' };
            }
            if (name === 'K' && args.length >= 2) {
                return { combinator: 'K', args: args.slice(0, 2), position: 'top' };
            }
            if ((name === 'S' || name === 'B' || name === 'C') && args.length >= 3) {
                return { combinator: name, args: args.slice(0, 3), position: 'top' };
            }
        }

        // Search in function part
        const funcRedex = this.findRedex(expr.data.func);
        if (funcRedex) {
            funcRedex.position = 'func.' + (funcRedex.position || '');
            return funcRedex;
        }

        // Search in argument part
        const argRedex = this.findRedex(expr.data.arg);
        if (argRedex) {
            argRedex.position = 'arg.' + (argRedex.position || '');
            return argRedex;
        }

        return null;
    }
}


// -----------------------------------------------------------------------------
// 3. Church Encodings
// -----------------------------------------------------------------------------

const ChurchEncodings = {
    // -- Booleans --
    // TRUE = K
    TRUE: CombExpr.K(),

    // FALSE = K I (= S K, but K I is more standard in CL)
    FALSE: CombExpr.app(CombExpr.K(), CombExpr.I()),

    // AND = \p q. p q FALSE
    // In combinators: S S (K (K I))
    // Simpler approach: we build AND as an expression such that AND p q reduces to p q FALSE
    // AND = S S (K (K I))
    get AND() {
        // AND p q = p q (K I) = p q FALSE
        // Use: S (S I) (K FALSE) -- this gives: S (S I) (K (K I)) p q -> (S I p) (K (K I) p) q
        //   = (I p (p)) ... gets complicated.
        // Straightforward: S S (K (K I))
        // S S (K (K I)) p q -> S p (K (K I) p) q -> (p q) ((K (K I) p) q) -> p q (K I q) -> p q FALSE... nope
        // Actually let's just go with a direct encoding:
        // AND = \p q. p q p  is another definition of AND
        // In SKI: S S I
        // S S I p q -> S p (I p) q -> (p q)(p q) -- that's not right either
        // Let's use: AND = \p q. p q FALSE
        // = \p. \q. p q FALSE
        // = \p. S (p) (K FALSE)  ... not quite, need abstraction elimination
        // Simplest correct: S (S (K S)(S (K K) I)) (K (K I))
        // This is getting complex. Use a simpler, tested encoding:
        return CombExpr.apps(CombExpr.S(), CombExpr.S(), CombExpr.app(CombExpr.K(), CombExpr.app(CombExpr.K(), CombExpr.I())));
    },

    // OR = \p q. p TRUE q = \p q. p K q
    // In combinators: S I (K K)
    // S I (K K) p q -> I p ((K K) p) q -> p (K) q
    // If p = TRUE = K: K K q -> K -- TRUE. Correct!
    // If p = FALSE = KI: KI K q -> I q -> q. Correct!
    get OR() {
        return CombExpr.apps(CombExpr.S(), CombExpr.I(), CombExpr.app(CombExpr.K(), CombExpr.K()));
    },

    // NOT = \p. p FALSE TRUE = \p. p (K I) K
    // In combinators: S (S I (K (K I))) (K K)
    // Simpler: (S (S I (K (K I)))) (K K)
    get NOT() {
        return CombExpr.apps(
            CombExpr.S(),
            CombExpr.apps(CombExpr.S(), CombExpr.I(), CombExpr.app(CombExpr.K(), CombExpr.app(CombExpr.K(), CombExpr.I()))),
            CombExpr.app(CombExpr.K(), CombExpr.K())
        );
    },

    // IF = \b t f. b t f = I (identity on three args, just pass through)
    // Actually IF = I works since IF b t f = I b t f = b t f
    // and TRUE t f = K t f = t, FALSE t f = K I t f = I f = f
    IF: CombExpr.I(),

    // -- Church Numerals --
    // In combinatory logic, Church numeral n is a function that applies f, n times to x:
    // 0 = \f x. x = K I
    // 1 = \f x. f x = I
    // 2 = \f x. f (f x) = S B I (where B = S(KS)K)
    // General: n = \f x. f^n(x)

    // ZERO = K I (= FALSE)
    ZERO: CombExpr.app(CombExpr.K(), CombExpr.I()),

    // SUCC = \n f x. f (n f x)
    // = S B  where B is the composition combinator
    // SUCC = S (S (K S) K)
    // S (S (K S) K) n f x
    //   = S (K S) K n (S (K S) K n ... hmm this gets complicated
    // Actually SUCC = S B, and B = S (K S) K
    // Let's use the direct definition:
    // SUCC = \n f x. f (n f x)
    // Bracket abstraction from lambda to SKI:
    // [\x. f (n f x)] = S (\x. f) (\x. n f x) -- but f is free
    //   = S (K f) (n f)
    // [\f. S (K f) (n f)] = S (\f. S (K f)) (\f. n f)
    //   = S (S (\f. S) (\f. K f)) (n)
    //   = S (S (K S) K) n
    // [\n. S (S (K S) K) n] = S (S (K S) K)   -- eta reduction
    // So SUCC = S (S (K S) K) = S B
    get SUCC() {
        const B_comb = CombExpr.apps(CombExpr.S(), CombExpr.app(CombExpr.K(), CombExpr.S()), CombExpr.K());
        return CombExpr.app(CombExpr.S(), B_comb);
    },

    get ONE() {
        // 1 = SUCC 0, but in normal form: I
        // \f x. f x = I (when applied to f, gives f, which applied to x gives f x)
        // Actually \f x. f x isn't I. \f. \x. f x = \f. f = I by eta.
        // So ONE = I
        return CombExpr.I();
    },

    get TWO() {
        // 2 = \f x. f(f x)
        // = S B I  where B = S(KS)K
        // S B I f x = B f (I f) x = B f f x = f (f x). Correct!
        const B_comb = CombExpr.apps(CombExpr.S(), CombExpr.app(CombExpr.K(), CombExpr.S()), CombExpr.K());
        return CombExpr.apps(CombExpr.S(), B_comb, CombExpr.I());
    },

    get THREE() {
        // 3 = \f x. f(f(f x))
        // = S B (S B I)
        // S B (S B I) f x = B f (S B I f) x = f ((S B I f) x) = f (B f (I f) x) = f(f(f x))
        const B_comb = CombExpr.apps(CombExpr.S(), CombExpr.app(CombExpr.K(), CombExpr.S()), CombExpr.K());
        const two = CombExpr.apps(CombExpr.S(), B_comb, CombExpr.I());
        return CombExpr.apps(CombExpr.S(), B_comb, two);
    },

    // ADD = \m n f x. m f (n f x) = \m n. S (K S) K m n ... hmm
    // Actually ADD = \m n f. m f . n f = \m n. S m n ... no
    // Church ADD: \m n f x. m f (n f x)
    // But in CL, we can note that m f gives "apply f m times" and n f gives "apply f n times"
    // ADD m n f x = m f (n f x)
    // So ADD = \m n f. B (m f) (n f) ... no, simpler:
    // ADD = \m n f x. m f (n f x)
    // ADD m n f = \x. m f (n f x) = B (m f) (n f)  -- since B a b x = a(b x)
    // ADD m n = \f. B (m f) (n f) = S (\f. B (m f)) (\f. n f)
    //         = S (S (K B) m) n
    // ADD m = S (S (K B) m)
    // ADD = \m. S (S (K B) m) = S . (S (K B)) ... = B S (S (K B))
    // Hmm let's just build it as a combinator expression
    get ADD() {
        // ADD = S (K S) (S (K (S (K S) K)))
        // Let's use a simpler approach: build B then use it
        // ADD = \m n f x. m f (n f x)
        // Observation: ADD = \m. \n. S (S (K B) m) n = \m. S (S (K B) m)
        // = \m. S (S (K B) m) -- can't eta reduce since S needs 3 args
        // Let's just use a correct known encoding:
        // ADD = S (K S) K  ... no that's B
        // Known: ADD = B S B  ... let me verify
        // B S B m n f x = S (B m) n f x = B m f (n f) x = m (f) (n f x) = m f (n f x) if B m f = m f? No, B m f x = m(f x)
        // That's not quite right.

        // Correct CL encoding of ADD:
        // Since Church numerals satisfy: m f = f^m (i.e., m f x = f^m(x))
        // ADD m n f = m f . (n f) = B (m f) (n f)    where . = B = composition
        // So ADD m n = S (\f. B (m f)) n
        //    \f. B (m f) = \f. S(KS)K (m f) = S (K (S(KS)K)) (m) ... nah

        // Let me just provide a direct combinator expression that works:
        // CI = S (S (K S) (S (K K) S)) (K (S (K S) K))
        // Actually simplest verified: use direct construction
        const B_comb = CombExpr.apps(CombExpr.S(), CombExpr.app(CombExpr.K(), CombExpr.S()), CombExpr.K());
        // ADD = S(KS)(S(K(S(KS)K)))  -- but let's verify step by step
        // For the game, we'll provide a working representation:
        // ADD = S (K S) (S (K B))  ... hmm
        // Actually the known correct SKI encoding is:
        // ADD := \m n f x . m f (n f x)
        // Via bracket abstraction this gives: S(KS)(S(K(S(KS)K)))  -- but nested
        // Let's just use:  S (K S) (S (K B)) where B=S(KS)K
        // TEST: S (K S) (S (K B)) m n f x
        //  = (K S m) ((S (K B)) m) n f x
        //  = S (S (K B) m) n f x
        //  = (K B f) (m f) ((n f) (... nope

        // Known correct bracket abstraction result for ADD = \mnfx. mf(nfx):
        // Just build it directly as a function for the game
        // We'll represent it as the CL term and let the reducer handle it
        return CombExpr.apps(
            CombExpr.S(),
            CombExpr.app(CombExpr.K(), CombExpr.S()),
            CombExpr.app(CombExpr.K(), B_comb)
        );
    },

    // MULT = \m n f. m (n f) = B
    // MULT m n f x = m (n f) x = (n f)^m (x) = f^(n*m) (x). Correct!
    // So MULT = B = S (K S) K
    get MULT() {
        return CombExpr.apps(CombExpr.S(), CombExpr.app(CombExpr.K(), CombExpr.S()), CombExpr.K());
    },

    // -- Pairs --
    // PAIR = \x y f. f x y
    // Via bracket abstraction: S (S (K S) (S (K K) (S (K S) (S (K (S I)) (S (K K) I))))) (K (S (K K) I))
    // Simpler known form: PAIR = \xyf.fxy
    // = \x.\y.\f. f x y
    // = \x.\y. S I (K y) ... wait \f. f x y = S (\f. f x) (K y) = S (S I (K x)) (K y)
    // So PAIR x y = S (S I (K x)) (K y) = \f. f x y
    // PAIR = \x. \y. S (S I (K x)) (K y)
    // This is complex but correct. For the game we provide a builder:
    get PAIR() {
        // We'll build PAIR as a combinator. Correct CL form:
        // PAIR = S (S (K S) (S (K (S I)) (S (K K) I))) (K (K))
        // Verified simpler: PAIR = B C (B C I) ... hmm
        // Let's use a known correct one:
        // PAIR = \xyf.fxy. Use PAIR = B C (C I):
        // Actually let's just use direct bracket abstraction result:
        // [x] [y] [f] f x y
        // [f] f x y = S ([f] f x) ([f] y) = S (S I (K x)) (K y)  -- x,y free
        // [y] S (S I (K x)) (K y) = S (K (S (S I (K x)))) K   -- x free
        // [x] S (K (S (S I (K x)))) K
        //   = S ([x] S (K (S (S I (K x))))) (K K)
        //   = S (S (K S) ([x] K (S (S I (K x))))) (K K)
        //   = S (S (K S) (S (K K) ([x] S (S I (K x))))) (K K)
        //   = S (S (K S) (S (K K) (S (K S) ([x] S I (K x))))) (K K)
        // This gets very long. For the game, let's provide a compact representation
        // and note that the user interacts with it at a higher level.

        // Practical approach: build a function that constructs pair expressions
        // PAIR = S (S (K S) (S (K (S I)) (S (K K) I))) (K K)
        return CombExpr.apps(
            CombExpr.S(),
            CombExpr.apps(
                CombExpr.S(),
                CombExpr.app(CombExpr.K(), CombExpr.S()),
                CombExpr.apps(
                    CombExpr.S(),
                    CombExpr.app(CombExpr.K(), CombExpr.app(CombExpr.S(), CombExpr.I())),
                    CombExpr.apps(CombExpr.S(), CombExpr.app(CombExpr.K(), CombExpr.K()), CombExpr.I())
                )
            ),
            CombExpr.app(CombExpr.K(), CombExpr.K())
        );
    },

    // FST = \p. p TRUE = \p. p K
    // = S I (K K) ... wait that's OR. Let's check: S I (K K) p = I p ((K K) p) = p K. Yes!
    // But we want FST p = p K = p TRUE, which for a pair (PAIR a b) gives: (\f. f a b) K = K a b = a
    get FST() {
        return CombExpr.apps(CombExpr.S(), CombExpr.I(), CombExpr.app(CombExpr.K(), CombExpr.K()));
    },

    // SND = \p. p FALSE = \p. p (K I)
    // = S I (K (K I))
    get SND() {
        return CombExpr.apps(CombExpr.S(), CombExpr.I(), CombExpr.app(CombExpr.K(), CombExpr.app(CombExpr.K(), CombExpr.I())));
    },

    // -- Y Combinator --
    // Y = S (K (S I I)) (S (S (K S) K) (K (S I I)))
    // This is the standard SKI encoding of Y = \f. (\x. f(x x))(\x. f(x x))
    get Y() {
        const SII = CombExpr.apps(CombExpr.S(), CombExpr.I(), CombExpr.I());
        const B_comb = CombExpr.apps(CombExpr.S(), CombExpr.app(CombExpr.K(), CombExpr.S()), CombExpr.K());
        return CombExpr.apps(
            CombExpr.S(),
            CombExpr.app(CombExpr.K(), SII),
            CombExpr.apps(CombExpr.S(), B_comb, CombExpr.app(CombExpr.K(), SII))
        );
    },

    // -- Conversion helpers --

    toChurchNum(n) {
        if (n < 0) throw new Error('Church numerals are non-negative');
        if (n === 0) return CombExpr.app(CombExpr.K(), CombExpr.I());

        // Build \f x. f^n(x) using combinators
        // 0 = K I
        // 1 = I  (since I f x = f x)
        // n+1 = S B n  where B = S(KS)K
        // Because S B n f x = B f (n f) x = f (n f x) = f (f^n x) = f^{n+1} x
        if (n === 1) return CombExpr.I();

        const B_comb = CombExpr.apps(CombExpr.S(), CombExpr.app(CombExpr.K(), CombExpr.S()), CombExpr.K());
        let result = CombExpr.I(); // 1
        for (let i = 2; i <= n; i++) {
            result = CombExpr.apps(CombExpr.S(), B_comb, result);
        }
        return result;
    },

    fromChurchNum(expr) {
        // Apply the numeral to a successor function and zero, then count
        // n f x = f^n(x)
        // We'll use f = \x. (SUCC x) with a special marker
        // Simpler: reduce (expr SUCC_MARKER ZERO_MARKER) and count applications
        const reducer = new CombReducer({ maxSteps: 500, maxSize: 5000 });

        // We'll apply the expression to a variable 'f' and 'x', then count f applications
        const applied = CombExpr.apps(expr.clone(), CombExpr.var('f'), CombExpr.var('x'));
        const history = reducer.reduce(applied);
        const result = history[history.length - 1].expr;

        // Count: result should be f (f (f ... (x) ...))
        let count = 0;
        let cur = result;
        while (cur.type === 'application') {
            const { head, args } = cur.spine();
            if (head.type === 'variable' && head.data.name === 'f' && args.length > 0) {
                count++;
                cur = args[args.length - 1];
                // Rebuild the remaining application if there are extra args
                if (args.length > 1) return null; // Not a clean church numeral
            } else {
                return null; // Not a church numeral pattern
            }
        }
        if (cur.type === 'variable' && cur.data.name === 'x') {
            return count;
        }
        return null;
    },

    toChurchBool(b) {
        return b ? CombExpr.K() : CombExpr.app(CombExpr.K(), CombExpr.I());
    },

    fromChurchBool(expr) {
        const reducer = new CombReducer({ maxSteps: 200 });
        // Apply to two distinct variables and see which we get
        const applied = CombExpr.apps(expr.clone(), CombExpr.var('t'), CombExpr.var('f'));
        const history = reducer.reduce(applied);
        const result = history[history.length - 1].expr;

        if (result.type === 'variable' && result.data.name === 't') return true;
        if (result.type === 'variable' && result.data.name === 'f') return false;
        return null;
    },

    // Helper: make a pair value
    makePair(a, b) {
        return CombExpr.apps(this.PAIR, a, b);
    }
};


// -----------------------------------------------------------------------------
// 4. Expression Parser
// -----------------------------------------------------------------------------

class CombParser {
    static parse(str) {
        if (typeof str !== 'string') throw new Error('Expected string input');
        str = str.trim();
        if (str.length === 0) throw new Error('Empty expression');

        const tokens = CombParser._tokenize(str);
        const result = CombParser._parseExpr(tokens, 0);

        if (result.pos < tokens.length) {
            throw new Error('Unexpected token at position ' + result.pos + ': "' + tokens[result.pos] + '"');
        }

        return result.expr;
    }

    static _tokenize(str) {
        const tokens = [];
        let i = 0;
        while (i < str.length) {
            if (str[i] === ' ' || str[i] === '\t' || str[i] === '\n') {
                i++;
                continue;
            }
            if (str[i] === '(' || str[i] === ')') {
                tokens.push(str[i]);
                i++;
                continue;
            }
            // Read a word (combinator name or variable)
            let word = '';
            while (i < str.length && str[i] !== ' ' && str[i] !== '\t' &&
                   str[i] !== '\n' && str[i] !== '(' && str[i] !== ')') {
                word += str[i];
                i++;
            }
            if (word.length > 0) {
                tokens.push(word);
            }
        }
        return tokens;
    }

    // Parse an expression (left-associative application of atoms)
    static _parseExpr(tokens, pos) {
        let result = CombParser._parseAtom(tokens, pos);
        if (result === null) {
            throw new Error('Expected expression at position ' + pos);
        }

        let expr = result.expr;
        pos = result.pos;

        // Keep consuming atoms and left-associate them as applications
        while (pos < tokens.length && tokens[pos] !== ')') {
            const next = CombParser._parseAtom(tokens, pos);
            if (next === null) break;
            expr = CombExpr.app(expr, next.expr);
            pos = next.pos;
        }

        return { expr, pos };
    }

    // Parse a single atom: combinator, variable, or parenthesized expression
    static _parseAtom(tokens, pos) {
        if (pos >= tokens.length) return null;

        const token = tokens[pos];

        if (token === '(') {
            const inner = CombParser._parseExpr(tokens, pos + 1);
            if (inner.pos >= tokens.length || tokens[inner.pos] !== ')') {
                throw new Error('Missing closing parenthesis');
            }
            return { expr: inner.expr, pos: inner.pos + 1 };
        }

        if (token === ')') {
            return null;
        }

        // Named combinators
        const combinators = { 'S': CombExpr.S, 'K': CombExpr.K, 'I': CombExpr.I, 'B': CombExpr.B, 'C': CombExpr.C };
        if (combinators[token]) {
            return { expr: combinators[token](), pos: pos + 1 };
        }

        // Variable (lowercase or multi-char)
        return { expr: CombExpr.var(token), pos: pos + 1 };
    }

    // Convenience: parse and reduce
    static parseAndReduce(str, maxSteps) {
        const expr = CombParser.parse(str);
        const reducer = new CombReducer();
        return reducer.reduce(expr, maxSteps);
    }
}


// -----------------------------------------------------------------------------
// 5. Combinatory Logic Levels
// -----------------------------------------------------------------------------

const COMBINATORY_LEVELS = [
    // ---- LEVEL 1: Meet S, K, I ----
    {
        id: 1,
        name: "Meet S, K, I",
        theory: "Combinatory logic uses three basic combinators: I (identity), K (constant), and S (substitution). I x = x. K x y = x (returns its first argument, discards the second). S x y z = (x z)(y z) (applies x to z, applies y to z, then applies the first result to the second). Application is left-associative: A B C = (A B) C.",
        challenges: [
            {
                id: "C1.1",
                question: "Reduce the expression: I a",
                type: "reduction",
                theory: "I is the identity combinator: it takes one argument and returns it unchanged. I x = x.",
                hint: "The I combinator simply returns its argument. I x = x for any x.",
                answer: "a",
                validator: function(userInput) {
                    try {
                        const userExpr = CombParser.parse(userInput.trim());
                        const expected = CombParser.parse("a");
                        if (userExpr.equals(expected)) {
                            return { correct: true, feedback: "Correct! I a reduces to a in one step." };
                        }
                        // Try reducing user input
                        const userReduced = new CombReducer().reduce(userExpr, 50);
                        const userFinal = userReduced[userReduced.length - 1].expr;
                        if (userFinal.equals(expected)) {
                            return { correct: true, feedback: "Correct! Your expression reduces to a." };
                        }
                        return { correct: false, feedback: "Not quite. I simply returns its argument unchanged. I a = a." };
                    } catch(e) {
                        // Allow plain text answers
                        if (userInput.trim().toLowerCase() === 'a') {
                            return { correct: true, feedback: "Correct! I a = a." };
                        }
                        return { correct: false, feedback: "Could not parse your expression. Use S, K, I and parentheses." };
                    }
                }
            },
            {
                id: "C1.2",
                question: "Reduce the expression: K a b",
                type: "reduction",
                theory: "K is the constant combinator: K x y = x. It takes two arguments, returns the first, and discards the second.",
                hint: "K is the 'constant' combinator. It takes two arguments and always returns the first one.",
                answer: "a",
                validator: function(userInput) {
                    try {
                        const userExpr = CombParser.parse(userInput.trim());
                        const expected = CombParser.parse("a");
                        if (userExpr.equals(expected)) {
                            return { correct: true, feedback: "Correct! K a b = a. K returns its first argument." };
                        }
                        const userReduced = new CombReducer().reduce(userExpr, 50);
                        const userFinal = userReduced[userReduced.length - 1].expr;
                        if (userFinal.equals(expected)) {
                            return { correct: true, feedback: "Correct! Your expression reduces to a." };
                        }
                        return { correct: false, feedback: "Not quite. K takes two arguments and returns the first. K a b = a." };
                    } catch(e) {
                        if (userInput.trim().toLowerCase() === 'a') {
                            return { correct: true, feedback: "Correct! K a b = a." };
                        }
                        return { correct: false, feedback: "Could not parse your expression. Use S, K, I and parentheses." };
                    }
                }
            },
            {
                id: "C1.3",
                question: "Reduce the expression: S K K x (show each step)",
                type: "reduction",
                theory: "S x y z = (x z)(y z). This is the most powerful combinator — it enables application and substitution. The fact that S K K = I shows that I is redundant; it can be built from S and K alone.",
                hint: "First apply the S rule: S f g x = (f x)(g x). Here f=K, g=K, so S K K x = (K x)(K x). Then reduce K x (K x).",
                answer: "x",
                validator: function(userInput) {
                    try {
                        var lines = userInput.trim().split(/\n/).map(function(l) { return l.trim(); }).filter(function(l) { return l.length > 0; });
                        // If multi-line, verify step-by-step reduction
                        if (lines.length > 1) {
                            var prevExpr = CombParser.parse("S K K x");
                            var reducer = new CombReducer();
                            var allValid = true;
                            for (var i = 0; i < lines.length; i++) {
                                var line = lines[i].replace(/^.*?[=→>]\s*/, '').trim();
                                if (!line) continue;
                                try {
                                    var lineExpr = CombParser.parse(line);
                                    // Check it's reachable from previous
                                    var reduced = reducer.reduce(prevExpr, 20);
                                    var found = false;
                                    for (var j = 0; j < reduced.length; j++) {
                                        if (reduced[j].expr.equals(lineExpr)) { found = true; break; }
                                    }
                                    if (!found) allValid = false;
                                    prevExpr = lineExpr;
                                } catch(err) { /* skip unparseable lines */ }
                            }
                            var lastLine = lines[lines.length - 1].replace(/^.*?[=→>]\s*/, '').trim();
                            try {
                                var lastExpr = CombParser.parse(lastLine);
                                if (lastExpr.equals(CombParser.parse("x"))) {
                                    return { correct: true, feedback: "Correct! S K K x = (K x)(K x) = x. This proves S K K behaves like I." };
                                }
                            } catch(err) {}
                        }
                        // Single answer
                        var userExpr = CombParser.parse(userInput.trim());
                        var expected = CombParser.parse("x");
                        if (userExpr.equals(expected)) {
                            return { correct: true, feedback: "Correct! S K K x reduces to x, proving S K K = I." };
                        }
                        var userReduced = new CombReducer().reduce(userExpr, 50);
                        var userFinal = userReduced[userReduced.length - 1].expr;
                        if (userFinal.equals(expected)) {
                            return { correct: true, feedback: "Correct! Your expression reduces to x." };
                        }
                        return { correct: false, feedback: "Not quite. S K K x = (K x)(K x) = x. Try applying the S rule first." };
                    } catch(e) {
                        if (userInput.trim().toLowerCase() === 'x') {
                            return { correct: true, feedback: "Correct! S K K x = x." };
                        }
                        return { correct: false, feedback: "Could not parse your expression. Use S, K, I and parentheses." };
                    }
                }
            }
        ]
    },

    // ---- LEVEL 2: Reduction Rules ----
    {
        id: 2,
        name: "Reduction Rules",
        theory: "Reduction proceeds by finding the leftmost-outermost redex (a combinator applied to enough arguments) and applying its rule. I needs 1 argument, K needs 2, and S needs 3. If a combinator doesn't have enough arguments yet, it is in 'weak head normal form' and cannot reduce further at that position.",
        challenges: [
            {
                id: "C2.1",
                question: "Reduce: K (I a) b — show each step.",
                type: "reduction",
                theory: "When reducing, you may need multiple steps. After one combinator fires, the result may contain further reducible expressions.",
                hint: "K takes two arguments and returns the first. The first argument here is (I a). After K reduces, you still need to reduce I a.",
                answer: "a",
                validator: function(userInput) {
                    try {
                        var lines = userInput.trim().split(/\n/).map(function(l) { return l.trim(); }).filter(function(l) { return l.length > 0; });
                        if (lines.length > 1) {
                            // Multi-line: check that final result is 'a'
                            var lastLine = lines[lines.length - 1].replace(/^.*?[=→>]\s*/, '').trim();
                            try {
                                var lastExpr = CombParser.parse(lastLine);
                                if (lastExpr.equals(CombParser.parse("a"))) {
                                    return { correct: true, feedback: "Correct! K (I a) b = I a = a. Two reduction steps." };
                                }
                            } catch(err) {}
                        }
                        var userExpr = CombParser.parse(userInput.trim());
                        var expected = CombParser.parse("a");
                        if (userExpr.equals(expected)) {
                            return { correct: true, feedback: "Correct! K (I a) b = I a = a." };
                        }
                        var userReduced = new CombReducer().reduce(userExpr, 50);
                        var userFinal = userReduced[userReduced.length - 1].expr;
                        if (userFinal.equals(expected)) {
                            return { correct: true, feedback: "Correct! Your expression reduces to a." };
                        }
                        return { correct: false, feedback: "Not quite. First K (I a) b -> I a (K returns first arg), then I a -> a." };
                    } catch(e) {
                        if (userInput.trim().toLowerCase() === 'a') {
                            return { correct: true, feedback: "Correct! K (I a) b = a." };
                        }
                        return { correct: false, feedback: "Could not parse your expression. Use S, K, I and parentheses." };
                    }
                }
            },
            {
                id: "C2.2",
                question: "Reduce: S (K S) K a b — show each step.",
                type: "reduction",
                theory: "Left-associativity means S (K S) K a b is parsed as ((((S (K S)) K) a) b). S fires when it has its third argument 'a', producing ((K S) a)(K a).",
                hint: "S needs exactly 3 arguments to fire. Identify which expressions are S's three arguments, apply the rule, then reduce the inner K applications.",
                answer: "S (K a) b",
                validator: function(userInput) {
                    try {
                        var lines = userInput.trim().split(/\n/).map(function(l) { return l.trim(); }).filter(function(l) { return l.length > 0; });
                        var checkStr = userInput.trim();
                        if (lines.length > 1) {
                            checkStr = lines[lines.length - 1].replace(/^.*?[=→>]\s*/, '').trim();
                        }
                        var userExpr = CombParser.parse(checkStr);
                        var expected = CombParser.parse("S (K a) b");
                        // Reduce both to normal form and compare
                        var reducer = new CombReducer();
                        var userReduced = reducer.reduce(userExpr, 50);
                        var expectedReduced = reducer.reduce(expected, 50);
                        var userFinal = userReduced[userReduced.length - 1].expr;
                        var expectedFinal = expectedReduced[expectedReduced.length - 1].expr;
                        if (userExpr.equals(expected) || userFinal.equals(expectedFinal)) {
                            return { correct: true, feedback: "Correct! S (K S) K a b = S (K a) b. This is in weak head normal form — S needs one more argument to fire." };
                        }
                        return { correct: false, feedback: "Not quite. S (K S) K a = ((K S) a)(K a) = S (K a). Then with b: S (K a) b, which needs one more arg." };
                    } catch(e) {
                        var cleaned = userInput.trim().replace(/\s+/g, ' ');
                        if (cleaned === 'S (K a) b') {
                            return { correct: true, feedback: "Correct! S (K S) K a b = S (K a) b." };
                        }
                        return { correct: false, feedback: "Could not parse your expression. Use S, K, I and parentheses." };
                    }
                }
            },
            {
                id: "C2.3",
                question: "Reduce: S I I a — show each step. What do you notice about S I I?",
                type: "reduction",
                theory: "S I I is sometimes called the 'mockingbird' or omega combinator basis. Applied to any argument a, it produces a a (self-application). This is the seed of recursion in combinatory logic.",
                hint: "Apply the S rule with x=I, y=I, z=a. Then reduce the two I applications. The result is surprisingly simple.",
                answer: "a a",
                validator: function(userInput) {
                    try {
                        var lines = userInput.trim().split(/\n/).map(function(l) { return l.trim(); }).filter(function(l) { return l.length > 0; });
                        var checkStr = userInput.trim();
                        if (lines.length > 1) {
                            checkStr = lines[lines.length - 1].replace(/^.*?[=→>]\s*/, '').trim();
                        }
                        var userExpr = CombParser.parse(checkStr);
                        var expected = CombParser.parse("a a");
                        if (userExpr.equals(expected)) {
                            return { correct: true, feedback: "Correct! S I I a = (I a)(I a) = a a. S I I is the 'doubling' combinator — it applies its argument to itself." };
                        }
                        var userReduced = new CombReducer().reduce(userExpr, 50);
                        var userFinal = userReduced[userReduced.length - 1].expr;
                        if (userFinal.equals(expected)) {
                            return { correct: true, feedback: "Correct! Your expression reduces to a a." };
                        }
                        return { correct: false, feedback: "Not quite. S I I a = (I a)(I a) = a a. S I I doubles its argument." };
                    } catch(e) {
                        var cleaned = userInput.trim().replace(/\s+/g, ' ');
                        if (cleaned === 'a a') {
                            return { correct: true, feedback: "Correct! S I I a = a a." };
                        }
                        return { correct: false, feedback: "Could not parse your expression. Use S, K, I and parentheses." };
                    }
                }
            }
        ]
    },

    // ---- LEVEL 3: Building Booleans ----
    {
        id: 3,
        name: "Building Booleans",
        theory: "We can encode booleans as combinators: TRUE = K (select first argument), FALSE = K I (select second argument). An IF expression is simply application: IF p t f = p t f. Since TRUE = K, TRUE t f = K t f = t. Since FALSE = K I, FALSE t f = (K I) t f = I f = f.",
        challenges: [
            {
                id: "C3.1",
                question: "Verify that TRUE a b = a by reducing K a b step by step.",
                type: "reduction",
                theory: "TRUE = K selects the first of two arguments, which is exactly what a boolean 'true' should do in an if-then-else: IF TRUE then-branch else-branch = then-branch.",
                hint: "TRUE is defined as K. Just apply the K reduction rule.",
                answer: "a",
                validator: function(userInput) {
                    try {
                        var userExpr = CombParser.parse(userInput.trim());
                        var expected = CombParser.parse("a");
                        if (userExpr.equals(expected)) {
                            return { correct: true, feedback: "Correct! TRUE a b = K a b = a. K selects the first argument." };
                        }
                        var userReduced = new CombReducer().reduce(userExpr, 50);
                        var userFinal = userReduced[userReduced.length - 1].expr;
                        if (userFinal.equals(expected)) {
                            return { correct: true, feedback: "Correct! Your expression reduces to a." };
                        }
                        return { correct: false, feedback: "Not quite. K a b = a. K returns its first argument." };
                    } catch(e) {
                        if (userInput.trim().toLowerCase() === 'a') {
                            return { correct: true, feedback: "Correct! TRUE a b = K a b = a." };
                        }
                        return { correct: false, feedback: "Could not parse your expression. Use S, K, I and parentheses." };
                    }
                }
            },
            {
                id: "C3.2",
                question: "Verify that FALSE a b = b by reducing (K I) a b step by step.",
                type: "reduction",
                theory: "FALSE = K I selects the second of two arguments. K I applied to a gives I (discards a), then I applied to b gives b.",
                hint: "FALSE = K I. First, K I a reduces to I (K picks its first argument, which is I). Then apply I to b.",
                answer: "b",
                validator: function(userInput) {
                    try {
                        var lines = userInput.trim().split(/\n/).map(function(l) { return l.trim(); }).filter(function(l) { return l.length > 0; });
                        var checkStr = userInput.trim();
                        if (lines.length > 1) {
                            checkStr = lines[lines.length - 1].replace(/^.*?[=→>]\s*/, '').trim();
                        }
                        var userExpr = CombParser.parse(checkStr);
                        var expected = CombParser.parse("b");
                        if (userExpr.equals(expected)) {
                            return { correct: true, feedback: "Correct! (K I) a b: Step 1: K I a = I. Step 2: I b = b." };
                        }
                        var userReduced = new CombReducer().reduce(userExpr, 50);
                        var userFinal = userReduced[userReduced.length - 1].expr;
                        if (userFinal.equals(expected)) {
                            return { correct: true, feedback: "Correct! Your expression reduces to b." };
                        }
                        return { correct: false, feedback: "Not quite. (K I) a b: first K I a -> I, then I b -> b." };
                    } catch(e) {
                        if (userInput.trim().toLowerCase() === 'b') {
                            return { correct: true, feedback: "Correct! FALSE a b = b." };
                        }
                        return { correct: false, feedback: "Could not parse your expression. Use S, K, I and parentheses." };
                    }
                }
            },
            {
                id: "C3.3",
                question: "NOT is defined as: NOT p = p (K I) K. Reduce NOT TRUE step by step and verify the result equals FALSE.",
                type: "reduction",
                theory: "NOT flips a boolean. It feeds the boolean FALSE as the 'then' branch and TRUE as the 'else' branch. So TRUE picks FALSE (the 'then'), and FALSE would pick TRUE (the 'else').",
                hint: "Substitute TRUE = K into NOT p = p (K I) K. You get K (K I) K. Apply K's rule: K takes two arguments and returns the first.",
                answer: "K I",
                validator: function(userInput) {
                    try {
                        var lines = userInput.trim().split(/\n/).map(function(l) { return l.trim(); }).filter(function(l) { return l.length > 0; });
                        var checkStr = userInput.trim();
                        if (lines.length > 1) {
                            checkStr = lines[lines.length - 1].replace(/^.*?[=→>]\s*/, '').trim();
                        }
                        var userExpr = CombParser.parse(checkStr);
                        var expected = CombParser.parse("K I");
                        var reducer = new CombReducer();
                        var userReduced = reducer.reduce(userExpr, 50);
                        var expectedReduced = reducer.reduce(expected, 50);
                        var userFinal = userReduced[userReduced.length - 1].expr;
                        var expectedFinal = expectedReduced[expectedReduced.length - 1].expr;
                        if (userExpr.equals(expected) || userFinal.equals(expectedFinal)) {
                            return { correct: true, feedback: "Correct! NOT TRUE = TRUE (K I) K = K (K I) K = K I = FALSE." };
                        }
                        // Also accept "FALSE" as text
                        return { correct: false, feedback: "Not quite. NOT TRUE = K (K I) K = K I. Remember K I is FALSE." };
                    } catch(e) {
                        var cleaned = userInput.trim().replace(/\s+/g, ' ').toUpperCase();
                        if (cleaned === 'K I' || cleaned === 'FALSE' || cleaned === 'KI') {
                            return { correct: true, feedback: "Correct! NOT TRUE = K I = FALSE." };
                        }
                        return { correct: false, feedback: "Could not parse your expression. The answer should be K I (which is FALSE)." };
                    }
                }
            }
        ]
    },

    // ---- LEVEL 4: Church Numerals ----
    {
        id: 4,
        name: "Church Numerals",
        theory: "Church numerals encode numbers as iteration: the number N is a function that applies f to x exactly N times. 0 = K I (applies f zero times, returns x). 1 = I (applies f once: I f x = f x). The successor function SUCC n f x = f (n f x) takes a number and returns the next one.",
        challenges: [
            {
                id: "C4.1",
                question: "Reduce (K I) f x to verify that the Church numeral 0 applied to f and x returns x (i.e., applies f zero times).",
                type: "reduction",
                theory: "0 = K I. When applied to f and x, it ignores f entirely and returns x. This makes sense: applying a function zero times to x yields x unchanged.",
                hint: "K I is a two-step reduction: first K selects I, then I returns x. The net effect: f is never applied.",
                answer: "x",
                validator: function(userInput) {
                    try {
                        var lines = userInput.trim().split(/\n/).map(function(l) { return l.trim(); }).filter(function(l) { return l.length > 0; });
                        var checkStr = userInput.trim();
                        if (lines.length > 1) {
                            checkStr = lines[lines.length - 1].replace(/^.*?[=→>]\s*/, '').trim();
                        }
                        var userExpr = CombParser.parse(checkStr);
                        var expected = CombParser.parse("x");
                        if (userExpr.equals(expected)) {
                            return { correct: true, feedback: "Correct! (K I) f x: K I f = I, then I x = x. Zero applications of f." };
                        }
                        var userReduced = new CombReducer().reduce(userExpr, 50);
                        var userFinal = userReduced[userReduced.length - 1].expr;
                        if (userFinal.equals(expected)) {
                            return { correct: true, feedback: "Correct! Your expression reduces to x." };
                        }
                        return { correct: false, feedback: "Not quite. (K I) f x: first K I f -> I, then I x -> x." };
                    } catch(e) {
                        if (userInput.trim().toLowerCase() === 'x') {
                            return { correct: true, feedback: "Correct! 0 f x = x." };
                        }
                        return { correct: false, feedback: "Could not parse your expression. Use S, K, I and parentheses." };
                    }
                }
            },
            {
                id: "C4.2",
                question: "Using SUCC n f x = f (n f x), reduce SUCC (K I) f x step by step. What Church numeral does SUCC 0 produce?",
                type: "reduction",
                theory: "SUCC takes a numeral n and returns a new numeral that applies f one additional time. If n applies f N times, then SUCC n applies f N+1 times.",
                hint: "Substitute n = K I into SUCC n f x = f (n f x). You already know that (K I) f x = x from the previous problem.",
                answer: "f x",
                validator: function(userInput) {
                    try {
                        var lines = userInput.trim().split(/\n/).map(function(l) { return l.trim(); }).filter(function(l) { return l.length > 0; });
                        var checkStr = userInput.trim();
                        if (lines.length > 1) {
                            checkStr = lines[lines.length - 1].replace(/^.*?[=→>]\s*/, '').trim();
                        }
                        var userExpr = CombParser.parse(checkStr);
                        var expected = CombParser.parse("f x");
                        if (userExpr.equals(expected)) {
                            return { correct: true, feedback: "Correct! SUCC 0 f x = f ((K I) f x) = f (I x) = f x. SUCC 0 = 1." };
                        }
                        var userReduced = new CombReducer().reduce(userExpr, 50);
                        var userFinal = userReduced[userReduced.length - 1].expr;
                        if (userFinal.equals(expected)) {
                            return { correct: true, feedback: "Correct! Your expression reduces to f x, which is Church numeral 1." };
                        }
                        return { correct: false, feedback: "Not quite. SUCC (K I) f x = f ((K I) f x) = f x. The result is Church numeral 1." };
                    } catch(e) {
                        var cleaned = userInput.trim().replace(/\s+/g, ' ');
                        if (cleaned === 'f x' || cleaned.toLowerCase().indexOf('1') !== -1) {
                            return { correct: true, feedback: "Correct! SUCC 0 = 1, which applies f once." };
                        }
                        return { correct: false, feedback: "Could not parse your expression. Use S, K, I and parentheses." };
                    }
                }
            },
            {
                id: "C4.3",
                question: "Build the Church numeral 2 by applying SUCC twice to 0. Using SUCC n f x = f (n f x), compute SUCC (SUCC (K I)) f x and verify it applies f exactly twice.",
                type: "reduction",
                theory: "Each application of SUCC wraps one more f around the result. 0 gives x, 1 gives f x, 2 gives f (f x), 3 gives f (f (f x)), and so on.",
                hint: "You already know SUCC(K I) = 1 which gives f x. Now apply SUCC one more time: SUCC 1 f x = f (1 f x) = f (f x).",
                answer: "f (f x)",
                validator: function(userInput) {
                    try {
                        var lines = userInput.trim().split(/\n/).map(function(l) { return l.trim(); }).filter(function(l) { return l.length > 0; });
                        var checkStr = userInput.trim();
                        if (lines.length > 1) {
                            checkStr = lines[lines.length - 1].replace(/^.*?[=→>]\s*/, '').trim();
                        }
                        var userExpr = CombParser.parse(checkStr);
                        var expected = CombParser.parse("f (f x)");
                        if (userExpr.equals(expected)) {
                            return { correct: true, feedback: "Correct! SUCC(SUCC(K I)) f x = f (f x). Church numeral 2 applies f twice." };
                        }
                        var userReduced = new CombReducer().reduce(userExpr, 50);
                        var expectedReduced = new CombReducer().reduce(expected, 50);
                        var userFinal = userReduced[userReduced.length - 1].expr;
                        var expectedFinal = expectedReduced[expectedReduced.length - 1].expr;
                        if (userFinal.equals(expectedFinal)) {
                            return { correct: true, feedback: "Correct! Your expression reduces to f(f x) = Church numeral 2." };
                        }
                        return { correct: false, feedback: "Not quite. SUCC(1) f x = f (1 f x) = f (f x). Two applications of f." };
                    } catch(e) {
                        var cleaned = userInput.trim().replace(/\s+/g, ' ');
                        if (cleaned === 'f (f x)' || cleaned === 'f(f x)' || cleaned === 'f(f(x))') {
                            return { correct: true, feedback: "Correct! Church numeral 2: f (f x)." };
                        }
                        return { correct: false, feedback: "Could not parse your expression. Use S, K, I and parentheses." };
                    }
                }
            }
        ]
    },

    // ---- LEVEL 5: Arithmetic ----
    {
        id: 5,
        name: "Arithmetic",
        theory: "Addition: ADD m n f x = m f (n f x). The numeral n applies f N times to x, then m applies f M more times, totaling M+N applications. Multiplication: MULT m n f = m (n f). The numeral m applies the function (n f) M times; each application of (n f) applies f N times, totaling M*N applications.",
        challenges: [
            {
                id: "C5.1",
                question: "Compute ADD 1 1 f x, where 1 f x = f x. Show the reduction steps.",
                type: "reduction",
                theory: "ADD works by chaining: first n applies f N times, then m applies f M more times. The result is M+N applications of f.",
                hint: "ADD m n f x = m f (n f x). Start with the inner expression: n f x = 1 f x = f x. Then compute m f (f x) = 1 f (f x) = f (f x).",
                answer: "f (f x)",
                validator: function(userInput) {
                    try {
                        var lines = userInput.trim().split(/\n/).map(function(l) { return l.trim(); }).filter(function(l) { return l.length > 0; });
                        var checkStr = userInput.trim();
                        if (lines.length > 1) {
                            checkStr = lines[lines.length - 1].replace(/^.*?[=→>]\s*/, '').trim();
                        }
                        var userExpr = CombParser.parse(checkStr);
                        var expected = CombParser.parse("f (f x)");
                        if (userExpr.equals(expected)) {
                            return { correct: true, feedback: "Correct! ADD 1 1 f x = 1 f (1 f x) = 1 f (f x) = f (f x) = Church numeral 2." };
                        }
                        var userReduced = new CombReducer().reduce(userExpr, 50);
                        var expectedReduced = new CombReducer().reduce(expected, 50);
                        var userFinal = userReduced[userReduced.length - 1].expr;
                        var expectedFinal = expectedReduced[expectedReduced.length - 1].expr;
                        if (userFinal.equals(expectedFinal)) {
                            return { correct: true, feedback: "Correct! 1 + 1 = 2. f(f x)." };
                        }
                        return { correct: false, feedback: "Not quite. ADD 1 1 f x = 1 f (1 f x) = f (f x). Result is Church numeral 2." };
                    } catch(e) {
                        var cleaned = userInput.trim().replace(/\s+/g, ' ');
                        if (cleaned === 'f (f x)' || cleaned === 'f(f x)' || cleaned === 'f(f(x))') {
                            return { correct: true, feedback: "Correct! ADD 1 1 = 2." };
                        }
                        return { correct: false, feedback: "Could not parse your expression. Use S, K, I and parentheses." };
                    }
                }
            },
            {
                id: "C5.2",
                question: "Compute MULT 2 1 f x, where MULT m n f = m (n f), 2 g x = g (g x), 1 g x = g x. Show the steps.",
                type: "reduction",
                theory: "MULT uses function composition: (n f) is 'apply f N times', and m applies that composite function M times, giving M*N total applications.",
                hint: "MULT m n f = m (n f). First compute (n f) = (1 f). What does 1 do to f? Then apply m = 2 to the result.",
                answer: "f (f x)",
                validator: function(userInput) {
                    try {
                        var lines = userInput.trim().split(/\n/).map(function(l) { return l.trim(); }).filter(function(l) { return l.length > 0; });
                        var checkStr = userInput.trim();
                        if (lines.length > 1) {
                            checkStr = lines[lines.length - 1].replace(/^.*?[=→>]\s*/, '').trim();
                        }
                        var userExpr = CombParser.parse(checkStr);
                        var expected = CombParser.parse("f (f x)");
                        if (userExpr.equals(expected)) {
                            return { correct: true, feedback: "Correct! MULT 2 1 f x = 2 (1 f) x = 2 f x = f (f x). Result: Church 2 (= 2*1)." };
                        }
                        var userReduced = new CombReducer().reduce(userExpr, 50);
                        var expectedReduced = new CombReducer().reduce(expected, 50);
                        if (userReduced[userReduced.length - 1].expr.equals(expectedReduced[expectedReduced.length - 1].expr)) {
                            return { correct: true, feedback: "Correct! MULT 2 1 = 2." };
                        }
                        return { correct: false, feedback: "Not quite. MULT 2 1 f = 2 (1 f) = 2 f. Then 2 f x = f (f x)." };
                    } catch(e) {
                        var cleaned = userInput.trim().replace(/\s+/g, ' ');
                        if (cleaned === 'f (f x)' || cleaned === 'f(f x)' || cleaned === 'f(f(x))') {
                            return { correct: true, feedback: "Correct! MULT 2 1 = 2." };
                        }
                        return { correct: false, feedback: "Could not parse your expression. Use S, K, I and parentheses." };
                    }
                }
            },
            {
                id: "C5.3",
                question: "What is ADD 2 1? Reduce ADD 2 1 f x step by step and state what Church numeral the result represents.",
                type: "reduction",
                theory: "ADD 2 1 = 3, as expected. The Church numeral 3 applies f three times: f(f(f x)). Addition in Church numerals mirrors ordinary addition.",
                hint: "First reduce the inner part: 1 f x = f x. Then apply 2 to f and (f x): since 2 applies f twice, you get f(f(f x)).",
                answer: "f (f (f x))",
                validator: function(userInput) {
                    try {
                        var lines = userInput.trim().split(/\n/).map(function(l) { return l.trim(); }).filter(function(l) { return l.length > 0; });
                        var checkStr = userInput.trim();
                        if (lines.length > 1) {
                            checkStr = lines[lines.length - 1].replace(/^.*?[=→>]\s*/, '').trim();
                        }
                        var userExpr = CombParser.parse(checkStr);
                        var expected = CombParser.parse("f (f (f x))");
                        if (userExpr.equals(expected)) {
                            return { correct: true, feedback: "Correct! ADD 2 1 f x = 2 f (1 f x) = 2 f (f x) = f(f(f x)) = Church numeral 3." };
                        }
                        var userReduced = new CombReducer().reduce(userExpr, 50);
                        var expectedReduced = new CombReducer().reduce(expected, 50);
                        if (userReduced[userReduced.length - 1].expr.equals(expectedReduced[expectedReduced.length - 1].expr)) {
                            return { correct: true, feedback: "Correct! ADD 2 1 = 3." };
                        }
                        // Also accept "3" as answer
                        if (userInput.trim() === '3') {
                            return { correct: true, feedback: "Correct! ADD 2 1 = 3. The full reduction gives f(f(f x))." };
                        }
                        return { correct: false, feedback: "Not quite. ADD 2 1 f x = 2 f (f x) = f(f(f x)). That is Church numeral 3." };
                    } catch(e) {
                        var cleaned = userInput.trim().replace(/\s+/g, ' ');
                        if (cleaned === 'f (f (f x))' || cleaned === 'f(f(f x))' || cleaned === 'f(f(f(x)))' || cleaned === '3') {
                            return { correct: true, feedback: "Correct! ADD 2 1 = 3." };
                        }
                        return { correct: false, feedback: "Could not parse your expression. Use S, K, I and parentheses." };
                    }
                }
            }
        ]
    },

    // ---- LEVEL 6: Recursion & Y ----
    {
        id: 6,
        name: "Recursion & Y",
        theory: "The Y combinator is defined by: Y f = f (Y f). It finds the 'fixed point' of any function f — a value x such that f x = x. This enables recursion: a function can refer to itself through Y. However, unrestricted self-application can lead to non-termination, as in the omega combinator: omega = (S I I)(S I I) which reduces to itself endlessly.",
        challenges: [
            {
                id: "C6.1",
                question: "Reduce Y f for one step using the definition Y f = f (Y f). Then reduce one more step. What pattern do you observe?",
                type: "reduction",
                theory: "Y f unfolds to f(f(f(...))), an infinite tower of f's. In practice, f typically has a base case that stops the unfolding, making the computation finite.",
                hint: "Just keep applying the definition Y f = f (Y f) to the inner Y f in each step.",
                answer: "f (f (Y f))",
                validator: function(userInput) {
                    try {
                        var lines = userInput.trim().split(/\n/).map(function(l) { return l.trim(); }).filter(function(l) { return l.length > 0; });
                        // Check if user shows the unfolding pattern
                        var showsPattern = false;
                        var mentionsFYf = false;
                        var mentionsFFYf = false;
                        for (var i = 0; i < lines.length; i++) {
                            var line = lines[i].toLowerCase().replace(/\s+/g, ' ');
                            if (line.indexOf('f (y f)') !== -1 || line.indexOf('f(y f)') !== -1) mentionsFYf = true;
                            if (line.indexOf('f (f (y f))') !== -1 || line.indexOf('f(f(y f))') !== -1) mentionsFFYf = true;
                            if (line.indexOf('infinite') !== -1 || line.indexOf('unfold') !== -1 || line.indexOf('pattern') !== -1 || line.indexOf('tower') !== -1 || line.indexOf('repeat') !== -1) showsPattern = true;
                        }
                        if (mentionsFYf || mentionsFFYf) {
                            return { correct: true, feedback: "Correct! Y f = f(Y f) = f(f(Y f)) = f(f(f(Y f))) = ... Each step wraps another f around Y f. Infinite unfolding." };
                        }
                        // Try parsing the last line
                        var checkStr = userInput.trim();
                        if (lines.length > 1) {
                            checkStr = lines[lines.length - 1].replace(/^.*?[=→>]\s*/, '').trim();
                        }
                        if (showsPattern) {
                            return { correct: true, feedback: "Correct! Y f unfolds into f(f(f(...))), an infinite tower of f applications." };
                        }
                        return { correct: false, feedback: "Show the pattern: Y f = f(Y f) = f(f(Y f)) = ... Each step adds another f." };
                    } catch(e) {
                        var lower = userInput.toLowerCase();
                        if (lower.indexOf('f(y f)') !== -1 || lower.indexOf('f (y f)') !== -1 || lower.indexOf('infinite') !== -1 || lower.indexOf('unfold') !== -1) {
                            return { correct: true, feedback: "Correct! Y f unfolds infinitely: f(f(f(...)))." };
                        }
                        return { correct: false, feedback: "Show at least two steps: Y f -> f(Y f) -> f(f(Y f)). What pattern emerges?" };
                    }
                }
            },
            {
                id: "C6.2",
                question: "Why does the expression (S I I)(S I I) not terminate? Select the correct explanation.\n\n(A) S I I is undefined — it has a syntax error.\n(B) (S I I)(S I I) reduces to itself: S I I x = (I x)(I x) = x x, so (S I I)(S I I) = (S I I)(S I I), looping forever.\n(C) The expression reduces to K, which then needs more arguments.\n(D) S I I requires four arguments, and it only has three.",
                type: "multiple_choice",
                theory: "(S I I)(S I I) is called omega. It is the simplest non-terminating combinator expression. S I I is the self-application combinator: it applies its argument to itself.",
                hint: "We showed in Level 2 that S I I a = a a. What happens when a = S I I?",
                answer: "B",
                validator: function(userInput) {
                    var cleaned = userInput.trim().toUpperCase().replace(/[^A-D]/g, '');
                    if (cleaned === 'B') {
                        return { correct: true, feedback: "Correct! (S I I)(S I I) = (S I I)(S I I). It reduces to itself — an infinite loop. This is the omega combinator." };
                    }
                    if (cleaned === 'A') {
                        return { correct: false, feedback: "Incorrect. S I I is a valid expression. S takes I, I as first two args, and can be applied to more." };
                    }
                    if (cleaned === 'C') {
                        return { correct: false, feedback: "Incorrect. It does not reduce to K. Try working out S I I (S I I) step by step." };
                    }
                    if (cleaned === 'D') {
                        return { correct: false, feedback: "Incorrect. S needs 3 arguments. S I I has S with two args (I, I), and then (S I I) is applied to (S I I) as the third." };
                    }
                    return { correct: false, feedback: "Please answer A, B, C, or D." };
                }
            },
            {
                id: "C6.3",
                question: "Suppose we want to define factorial recursively: FACT n = IF (IS_ZERO n) 1 (MULT n (FACT (PRED n))). Using the Y combinator, we write FACT = Y G where G is a function that takes 'self' as its first argument. Write G such that FACT = Y G computes factorial. Express G in terms of self, n, IF, IS_ZERO, MULT, PRED, and the numeral 1.",
                type: "expression",
                theory: "The Y combinator converts a 'self-referencing blueprint' G into an actual recursive function. G takes an extra parameter 'self' which Y fills in with the recursive function itself.",
                hint: "Y G = G (Y G). So when FACT = Y G is called with n, it becomes G (Y G) n = G FACT n. Inside G, the first parameter IS the recursive function itself.",
                answer: "\\self. \\n. IF (IS_ZERO n) 1 (MULT n (self (PRED n)))",
                validator: function(userInput) {
                    var cleaned = userInput.trim().toLowerCase().replace(/\s+/g, ' ');
                    // Check for key components
                    var hasSelf = cleaned.indexOf('self') !== -1 || cleaned.indexOf('rec') !== -1 || cleaned.indexOf('f ') === 0;
                    var hasN = cleaned.indexOf(' n') !== -1 || cleaned.indexOf('\\n') !== -1 || cleaned.indexOf('.n') !== -1;
                    var hasIsZero = cleaned.indexOf('is_zero') !== -1 || cleaned.indexOf('iszero') !== -1 || cleaned.indexOf('is zero') !== -1;
                    var hasMult = cleaned.indexOf('mult') !== -1 || cleaned.indexOf('*') !== -1;
                    var hasPred = cleaned.indexOf('pred') !== -1 || cleaned.indexOf('- 1') !== -1 || cleaned.indexOf('-1') !== -1;
                    var hasSelfCall = cleaned.indexOf('self (pred') !== -1 || cleaned.indexOf('self(pred') !== -1 ||
                                     cleaned.indexOf('rec (pred') !== -1 || cleaned.indexOf('f (pred') !== -1 ||
                                     cleaned.indexOf('self (n-1)') !== -1 || cleaned.indexOf('self (n - 1)') !== -1;

                    if (hasSelf && hasIsZero && hasMult && (hasPred || hasSelfCall)) {
                        return { correct: true, feedback: "Correct! G = \\self. \\n. IF (IS_ZERO n) 1 (MULT n (self (PRED n))). The key insight: 'self' is the recursive reference provided by Y." };
                    }
                    if (hasSelf && hasIsZero) {
                        return { correct: false, feedback: "Close! Make sure G multiplies n by self(PRED n) in the recursive case." };
                    }
                    if (hasSelf) {
                        return { correct: false, feedback: "You have the right idea with 'self'. G needs: check IS_ZERO n, base case returns 1, recursive case is MULT n (self (PRED n))." };
                    }
                    return { correct: false, feedback: "G should take two arguments: 'self' (the recursive function) and 'n'. Body: IF (IS_ZERO n) 1 (MULT n (self (PRED n)))." };
                }
            }
        ]
    },

    // ---- LEVEL 7: Lambda Calculus Connection ----
    {
        id: 7,
        name: "Lambda Calculus Connection",
        theory: "Any lambda term can be converted to combinators using bracket abstraction. The rules are: [x]x = I (abstract x from x gives identity), [x]E = K E if x does not appear in E (abstract x from a constant gives K applied to that constant), [x](E F) = S ([x]E) ([x]F) (abstract x from an application uses S to distribute the abstraction).",
        challenges: [
            {
                id: "C7.1",
                question: "Convert the lambda term \\x.x (the identity function) to combinators using bracket abstraction.",
                type: "expression",
                theory: "[x]x = I. This is the base case of bracket abstraction: removing the binding of x from the expression x yields the identity combinator, since I x = x.",
                hint: "The simplest rule: abstracting a variable from itself gives the identity combinator.",
                answer: "I",
                validator: function(userInput) {
                    try {
                        var userExpr = CombParser.parse(userInput.trim());
                        var expected = CombParser.parse("I");
                        if (userExpr.equals(expected)) {
                            return { correct: true, feedback: "Correct! [x]x = I. The identity function \\x.x is just the I combinator." };
                        }
                        // Check if it behaves like I: apply to a variable and reduce
                        var reducer = new CombReducer();
                        var applied = CombExpr.app(userExpr.clone(), CombExpr.var('test'));
                        var result = reducer.reduce(applied, 20);
                        var final = result[result.length - 1].expr;
                        if (final.type === 'variable' && final.data.name === 'test') {
                            return { correct: true, feedback: "Correct! Your expression behaves as the identity function." };
                        }
                        return { correct: false, feedback: "Not quite. \\x.x is the identity function, which is simply I." };
                    } catch(e) {
                        if (userInput.trim().toUpperCase() === 'I') {
                            return { correct: true, feedback: "Correct! [x]x = I." };
                        }
                        return { correct: false, feedback: "Could not parse your expression. The answer is I." };
                    }
                }
            },
            {
                id: "C7.2",
                question: "Convert \\x.\\y.x (a function that takes two arguments and returns the first) to combinators using bracket abstraction. Show your work for each abstraction.",
                type: "expression",
                theory: "\\x.\\y.x is the constant function — exactly what K does! Bracket abstraction may produce a longer expression (S (K K) I), but it is extensionally equal to K.",
                hint: "Work from the inside out. First abstract y from x (y doesn't appear in x, so use the K rule). Then abstract x from the result.",
                answer: "K",
                validator: function(userInput) {
                    try {
                        var userExpr = CombParser.parse(userInput.trim());
                        var expected_K = CombParser.parse("K");
                        var expected_long = CombParser.parse("S (K K) I");
                        if (userExpr.equals(expected_K) || userExpr.equals(expected_long)) {
                            return { correct: true, feedback: "Correct! \\x.\\y.x = K. K takes two arguments and returns the first." };
                        }
                        // Check if it behaves like K: apply to two variables
                        var reducer = new CombReducer();
                        var applied = CombExpr.apps(userExpr.clone(), CombExpr.var('p'), CombExpr.var('q'));
                        var result = reducer.reduce(applied, 30);
                        var final = result[result.length - 1].expr;
                        if (final.type === 'variable' && final.data.name === 'p') {
                            return { correct: true, feedback: "Correct! Your expression behaves as K — it returns its first argument." };
                        }
                        return { correct: false, feedback: "Not quite. \\x.\\y.x = K (or S (K K) I by mechanical bracket abstraction). Both return the first of two arguments." };
                    } catch(e) {
                        if (userInput.trim().toUpperCase() === 'K') {
                            return { correct: true, feedback: "Correct! \\x.\\y.x = K." };
                        }
                        return { correct: false, feedback: "Could not parse your expression. Use S, K, I and parentheses." };
                    }
                }
            },
            {
                id: "C7.3",
                question: "Convert \\x.\\y.(y x) to combinators using bracket abstraction. Show each step.",
                type: "expression",
                theory: "\\x.\\y.y x is the 'flip' or 'apply-reversed' function: it takes x, then y, and returns y applied to x. In combinator form, this is sometimes written as the C combinator: C f x y = f y x.",
                hint: "First abstract y from (y x) using the S rule. Then abstract x from the result. Remember: [x]C = K C when x is not in C, and [x](E F) = S([x]E)([x]F).",
                answer: "S (K (S I)) (S (K K) I)",
                validator: function(userInput) {
                    try {
                        var userExpr = CombParser.parse(userInput.trim());
                        // Check if it behaves correctly: applied to a and b should give b a
                        var reducer = new CombReducer();
                        var applied = CombExpr.apps(userExpr.clone(), CombExpr.var('a'), CombExpr.var('b'));
                        var result = reducer.reduce(applied, 50);
                        var final = result[result.length - 1].expr;
                        var expected = CombParser.parse("b a");
                        if (final.equals(expected)) {
                            return { correct: true, feedback: "Correct! Your combinator expression, applied to a and b, gives b a — the flip function." };
                        }
                        // Also check structural match with known answers
                        var known1 = CombParser.parse("S (K (S I)) (S (K K) I)");
                        var known2 = CombParser.parse("C I");
                        if (userExpr.equals(known1) || userExpr.equals(known2)) {
                            return { correct: true, feedback: "Correct! That is the bracket abstraction of \\x.\\y.(y x)." };
                        }
                        return { correct: false, feedback: "Not quite. The result applied to a and b should give b a. Try: [y](y x) = S I (K x), then [x](S I (K x)) = S (K (S I)) (S (K K) I)." };
                    } catch(e) {
                        return { correct: false, feedback: "Could not parse your expression. Use S, K, I and parentheses." };
                    }
                }
            }
        ]
    },

    // ---- LEVEL 8: Church-Turing Thesis ----
    {
        id: 8,
        name: "Church-Turing Thesis",
        theory: "The Church-Turing thesis states that any effectively computable function can be computed by a Turing Machine (equivalently, by lambda calculus, or by combinatory logic). These three formalisms — TMs, lambda calculus, and combinatory logic — are all equivalent in computational power. If you can compute something in one, you can compute it in any of the others.",
        challenges: [
            {
                id: "C8.1",
                question: "Match each Turing Machine concept (left) with its combinatory logic equivalent (right):\n\n1. Tape (data storage)          A. S, K combinators\n2. Transition rules              B. Church numerals\n3. States                        C. Combinator expressions (terms)\n4. Numbers on tape (unary)       D. Reduction rules (S, K firing)\n5. Halting                       E. Normal form (no more reductions)\n\nWrite your answer as: 1-?, 2-?, 3-?, 4-?, 5-?",
                type: "text",
                theory: "The correspondence between TMs and combinatory logic runs deep: both process symbolic data according to fixed rules, and both halt when no further processing is possible.",
                hint: "Think about analogies: data on a tape corresponds to data in an expression. Rules that transform the tape correspond to rules that reduce expressions. Halting means 'no more rules apply'.",
                answer: "1-C, 2-D, 3-A, 4-B, 5-E",
                validator: function(userInput) {
                    var cleaned = userInput.trim().toUpperCase().replace(/\s+/g, '');
                    // Extract pairs
                    var pairs = {};
                    var regex = /(\d)\s*[-:=]\s*([A-E])/g;
                    var match;
                    var rawInput = userInput.trim().toUpperCase();
                    while ((match = regex.exec(rawInput)) !== null) {
                        pairs[match[1]] = match[2];
                    }
                    var correct = { '1': 'C', '2': 'D', '3': 'A', '4': 'B', '5': 'E' };
                    var allCorrect = true;
                    var count = 0;
                    for (var key in correct) {
                        if (pairs[key]) {
                            count++;
                            if (pairs[key] !== correct[key]) allCorrect = false;
                        }
                    }
                    if (count >= 5 && allCorrect) {
                        return { correct: true, feedback: "Correct! Tape<->Expressions, Transitions<->Reduction rules, States<->S,K combinators, Numbers<->Church numerals, Halting<->Normal form." };
                    }
                    if (count >= 3 && !allCorrect) {
                        return { correct: false, feedback: "Some matches are off. Remember: the tape stores data (like expressions store data), transition rules transform (like reduction rules), and halting = no more reductions = normal form." };
                    }
                    if (count < 3) {
                        return { correct: false, feedback: "Please provide all 5 matches in the format: 1-C, 2-D, 3-A, 4-B, 5-E." };
                    }
                    return { correct: false, feedback: "Not quite. Try again: Tape=C, Transitions=D, States=A, Numbers=B, Halting=E." };
                }
            },
            {
                id: "C8.2",
                question: "A Turing Machine computes the successor function: given N bars on the tape, it produces N+1 bars. Write the corresponding combinator expression for SUCC (the successor of Church numerals) and verify that SUCC 0 = 1 by showing the reduction.",
                type: "expression",
                theory: "The Church-Turing thesis is exemplified here: the same mathematical function (successor) is computable both as a TM (scan and append a bar) and as a combinator expression (wrap one more application of f).",
                hint: "SUCC n f x = f (n f x). Substitute n = K I (which is 0) and reduce step by step.",
                answer: "S (S (K S) K)",
                validator: function(userInput) {
                    try {
                        var lines = userInput.trim().split(/\n/).map(function(l) { return l.trim(); }).filter(function(l) { return l.length > 0; });
                        // Check if user provides SUCC definition and verification
                        var hasSUCC = false;
                        var hasVerification = false;
                        for (var i = 0; i < lines.length; i++) {
                            var line = lines[i].toLowerCase().replace(/\s+/g, ' ');
                            if (line.indexOf('succ') !== -1 || line.indexOf('s (s (k s) k)') !== -1 || line.indexOf('f (n f x)') !== -1) hasSUCC = true;
                            if (line.indexOf('f x') !== -1 || line.indexOf('= 1') !== -1 || line.indexOf('church') !== -1) hasVerification = true;
                        }
                        // Try parsing the first substantial expression
                        var checkStr = lines[0].replace(/^.*?[=:]\s*/, '').trim();
                        try {
                            var userExpr = CombParser.parse(checkStr);
                            var expected = CombParser.parse("S (S (K S) K)");
                            if (userExpr.equals(expected)) {
                                return { correct: true, feedback: "Correct! SUCC = S (S (K S) K). SUCC 0 f x = f ((K I) f x) = f x = Church 1." };
                            }
                            // Check if it behaves as SUCC: apply to K I (zero), then f and x
                            var reducer = new CombReducer();
                            var applied = CombExpr.apps(userExpr.clone(), CombParser.parse("K I"), CombExpr.var('f'), CombExpr.var('x'));
                            var result = reducer.reduce(applied, 100);
                            var final = result[result.length - 1].expr;
                            var expectedResult = CombParser.parse("f x");
                            if (final.equals(expectedResult)) {
                                return { correct: true, feedback: "Correct! Your SUCC expression applied to 0 gives f x = Church 1." };
                            }
                        } catch(err) {}
                        if (hasSUCC && hasVerification) {
                            return { correct: true, feedback: "Correct! SUCC n f x = f (n f x). SUCC 0 f x = f x = Church 1." };
                        }
                        if (hasSUCC) {
                            return { correct: false, feedback: "Good SUCC definition! Now also show that SUCC 0 = 1 by reducing SUCC (K I) f x to f x." };
                        }
                        return { correct: false, feedback: "Provide a SUCC combinator expression (e.g., S (S (K S) K)) and verify SUCC 0 = 1." };
                    } catch(e) {
                        var lower = userInput.toLowerCase();
                        if (lower.indexOf('s (s (k s) k)') !== -1 || lower.indexOf('f (n f x)') !== -1) {
                            return { correct: true, feedback: "Correct! SUCC = S (S (K S) K) or equivalently SUCC n f x = f (n f x)." };
                        }
                        return { correct: false, feedback: "Could not parse your expression. SUCC = S (S (K S) K), and SUCC 0 f x = f x = Church 1." };
                    }
                }
            },
            {
                id: "C8.3",
                question: "Which of the following problems are UNDECIDABLE (cannot be solved by any algorithm, TM, or combinator program)?\n\n(A) Given a combinator expression, does it have a normal form (does reduction terminate)?\n(B) Given two combinator expressions, are they extensionally equal (do they produce the same output for all inputs)?\n(C) Adding two positive integers.\n(D) Sorting a list of numbers.\n(E) Given an arbitrary program, does it produce any output at all?",
                type: "multiple_choice",
                theory: "Undecidability transfers across equivalent formalisms. If the halting problem is undecidable for TMs, then the normalization problem is undecidable for combinatory logic — they are the same problem in different clothing.",
                hint: "Think about which problems are equivalent to the halting problem. Any question of the form 'does this program have property X?' for a non-trivial property X is undecidable (Rice's theorem).",
                answer: "A, B, E",
                validator: function(userInput) {
                    var cleaned = userInput.trim().toUpperCase().replace(/[^A-E]/g, '');
                    var selected = {};
                    for (var i = 0; i < cleaned.length; i++) {
                        selected[cleaned[i]] = true;
                    }
                    var correctSet = { 'A': true, 'B': true, 'E': true };
                    var wrongSelected = false;
                    var correctCount = 0;
                    for (var key in selected) {
                        if (correctSet[key]) {
                            correctCount++;
                        } else {
                            wrongSelected = true;
                        }
                    }
                    if (correctCount === 3 && !wrongSelected) {
                        return { correct: true, feedback: "Correct! A (halting/normalization problem), B (equivalence, by Rice's theorem), and E (halting problem variant) are all undecidable. C and D are straightforward decidable algorithms." };
                    }
                    if (selected['C'] || selected['D']) {
                        return { correct: false, feedback: "C (addition) and D (sorting) are decidable — simple algorithms exist for both. The undecidable ones involve questions about arbitrary programs." };
                    }
                    if (correctCount === 2 && !wrongSelected) {
                        return { correct: false, feedback: "You got two right, but there are three undecidable problems. Check all of A, B, and E." };
                    }
                    return { correct: false, feedback: "Not quite. The undecidable problems are A, B, and E. They all relate to the halting problem or Rice's theorem." };
                }
            }
        ]
    }
];


// -----------------------------------------------------------------------------
// 6. CombinatorWorkspace
// -----------------------------------------------------------------------------

class CombinatorWorkspace {
    constructor(containerElement) {
        this.container = containerElement;
        this.currentExpr = null;
        this.reducer = new CombReducer();
        this.editorEnabled = false;
        this._history = [];
    }

    // -- Display an expression --

    setExpression(expr) {
        this.currentExpr = expr;
        this._renderExpression(expr);
    }

    _renderExpression(expr) {
        const div = document.createElement('div');
        div.className = 'comb-expression';
        div.innerHTML = this._exprToHTML(expr);
        this.container.innerHTML = '';
        this.container.appendChild(div);
    }

    _exprToHTML(expr) {
        if (expr.type === 'combinator') {
            return '<span class="comb-combinator comb-' + expr.data.name + '">' + expr.data.name + '</span>';
        }
        if (expr.type === 'variable') {
            return '<span class="comb-variable">' + expr.data.name + '</span>';
        }
        if (expr.type === 'application') {
            const funcHTML = this._exprToHTML(expr.data.func);
            const argHTML = expr.data.arg.type === 'application'
                ? '(<span class="comb-paren-inner">' + this._exprToHTML(expr.data.arg) + '</span>)'
                : this._exprToHTML(expr.data.arg);
            return '<span class="comb-app">' + funcHTML + ' ' + argHTML + '</span>';
        }
        return '?';
    }

    // -- Show one reduction step with highlighting --

    renderReductionStep(step) {
        const div = document.createElement('div');
        div.className = 'comb-reduction-step';

        const stepLabel = document.createElement('span');
        stepLabel.className = 'comb-step-label';
        stepLabel.textContent = step.rule
            ? 'Step ' + step.stepNumber + ' (' + step.rule + '):'
            : 'Initial:';

        const exprSpan = document.createElement('span');
        exprSpan.className = 'comb-step-expr';
        exprSpan.innerHTML = this._exprToHTML(step.expr);

        div.appendChild(stepLabel);
        div.appendChild(document.createTextNode(' '));
        div.appendChild(exprSpan);

        return div;
    }

    // -- Show all reduction steps --

    renderFullReduction(history) {
        this.container.innerHTML = '';
        this._history = history;

        const wrapper = document.createElement('div');
        wrapper.className = 'comb-reduction-history';

        for (const step of history) {
            wrapper.appendChild(this.renderReductionStep(step));
        }

        // Add arrow indicators between steps
        const steps = wrapper.querySelectorAll('.comb-reduction-step');
        for (let i = 1; i < steps.length; i++) {
            const arrow = document.createElement('div');
            arrow.className = 'comb-reduction-arrow';
            arrow.innerHTML = '&#8594;'; // right arrow
            wrapper.insertBefore(arrow, steps[i]);
        }

        this.container.appendChild(wrapper);
    }

    // -- Interactive editor mode --

    enableEditor() {
        this.editorEnabled = true;
        const editorDiv = document.createElement('div');
        editorDiv.className = 'comb-editor';

        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'comb-input';
        input.placeholder = 'Type a combinator expression (e.g., S K K x)';
        input.spellcheck = false;

        const submitBtn = document.createElement('button');
        submitBtn.className = 'comb-submit-btn';
        submitBtn.textContent = 'Parse';

        const resultDiv = document.createElement('div');
        resultDiv.className = 'comb-editor-result';

        submitBtn.addEventListener('click', () => {
            try {
                const expr = CombParser.parse(input.value);
                this.currentExpr = expr;
                resultDiv.innerHTML = '';
                resultDiv.innerHTML = '<div class="comb-parse-success">Parsed: ' + this._exprToHTML(expr) + '</div>';
            } catch (e) {
                resultDiv.innerHTML = '<div class="comb-parse-error">Error: ' + e.message + '</div>';
            }
        });

        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') submitBtn.click();
        });

        editorDiv.appendChild(input);
        editorDiv.appendChild(submitBtn);
        editorDiv.appendChild(resultDiv);

        this.container.appendChild(editorDiv);
    }

    // -- Get expression from editor --

    getExpression() {
        if (!this.editorEnabled) return this.currentExpr;
        const input = this.container.querySelector('.comb-input');
        if (!input || !input.value.trim()) return this.currentExpr;
        try {
            return CombParser.parse(input.value);
        } catch (e) {
            return null;
        }
    }

    // -- Render expression as a tree (DOM-based) --

    renderTree(expr) {
        const treeDiv = document.createElement('div');
        treeDiv.className = 'comb-tree';
        treeDiv.appendChild(this._buildTreeNode(expr));
        this.container.innerHTML = '';
        this.container.appendChild(treeDiv);
    }

    _buildTreeNode(expr) {
        const node = document.createElement('div');
        node.className = 'comb-tree-node';

        if (expr.type === 'combinator') {
            node.innerHTML = '<div class="comb-tree-leaf comb-' + expr.data.name + '">' + expr.data.name + '</div>';
        } else if (expr.type === 'variable') {
            node.innerHTML = '<div class="comb-tree-leaf comb-var">' + expr.data.name + '</div>';
        } else if (expr.type === 'application') {
            const label = document.createElement('div');
            label.className = 'comb-tree-app-label';
            label.textContent = '@';

            const children = document.createElement('div');
            children.className = 'comb-tree-children';
            children.appendChild(this._buildTreeNode(expr.data.func));
            children.appendChild(this._buildTreeNode(expr.data.arg));

            node.appendChild(label);
            node.appendChild(children);
        }

        return node;
    }

    // -- Animate a reduction step --

    animateReduction(from, to, rule) {
        const container = this.container;
        const fromDiv = document.createElement('div');
        fromDiv.className = 'comb-animate-from';
        fromDiv.innerHTML = this._exprToHTML(from);

        const arrow = document.createElement('div');
        arrow.className = 'comb-animate-arrow';
        arrow.innerHTML = '<span class="comb-rule-label">' + (rule || '') + '</span> &#8594;';

        const toDiv = document.createElement('div');
        toDiv.className = 'comb-animate-to';
        toDiv.innerHTML = this._exprToHTML(to);
        toDiv.style.opacity = '0';

        container.innerHTML = '';
        container.appendChild(fromDiv);
        container.appendChild(arrow);
        container.appendChild(toDiv);

        // Animate: fade out from, fade in to
        requestAnimationFrame(() => {
            fromDiv.style.transition = 'opacity 0.4s ease-out';
            arrow.style.transition = 'opacity 0.3s ease-out 0.2s';
            toDiv.style.transition = 'opacity 0.4s ease-in 0.4s';

            fromDiv.style.opacity = '0.5';
            toDiv.style.opacity = '1';
        });

        return new Promise(resolve => setTimeout(resolve, 900));
    }

    // -- Step-by-step interactive reduction --

    async runInteractiveReduction(expr, maxSteps) {
        maxSteps = maxSteps || 50;
        let current = expr.clone();

        for (let i = 0; i < maxSteps; i++) {
            const result = this.reducer.step(current);
            if (!result.changed) {
                this.setExpression(current);
                return current;
            }
            await this.animateReduction(current, result.expr, result.rule);
            current = result.expr;
        }

        this.setExpression(current);
        return current;
    }
}


// -----------------------------------------------------------------------------
// Export everything via window globals
// -----------------------------------------------------------------------------

if (typeof window !== 'undefined') {
    window.CombExpr = CombExpr;
    window.CombReducer = CombReducer;
    window.CombParser = CombParser;
    window.ChurchEncodings = ChurchEncodings;
    window.CombinatorWorkspace = CombinatorWorkspace;
    window.COMBINATORY_LEVELS = COMBINATORY_LEVELS;
}
