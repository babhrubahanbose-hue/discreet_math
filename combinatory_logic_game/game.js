// ============================================================
//  Combinatory Logic Game Engine
//  Implements: SK reduction, Church encodings, bracket abstraction,
//  game state management, XP system, hint system, localStorage
// ============================================================

'use strict';

// ============================================================
//  COMBINATORY LOGIC REDUCER
// ============================================================

class CLTerm {
  constructor(type, value, left, right) {
    this.type = type;   // 'atom' | 'app'
    this.value = value; // string (atom name) or null
    this.left = left;   // CLTerm (for app) or null
    this.right = right; // CLTerm (for app) or null
  }

  static atom(name) {
    return new CLTerm('atom', name, null, null);
  }

  static app(left, right) {
    return new CLTerm('app', null, left, right);
  }

  clone() {
    if (this.type === 'atom') return CLTerm.atom(this.value);
    return CLTerm.app(this.left.clone(), this.right.clone());
  }

  toString() {
    if (this.type === 'atom') return this.value;
    const leftStr = this.left.toString();
    const rightStr = this.right.type === 'app'
      ? `(${this.right.toString()})`
      : this.right.toString();
    // Left-associative: don't wrap left side unless needed
    const leftFmt = this.left.type === 'atom' ? leftStr : `(${leftStr})`;
    if (this.left.type === 'atom') {
      return `${leftStr} ${rightStr}`;
    }
    return `(${leftStr}) ${rightStr}`;
  }

  toStringCompact() {
    if (this.type === 'atom') return this.value;
    const l = this.left.toStringCompact();
    const r = this.right.type === 'app'
      ? `(${this.right.toStringCompact()})`
      : this.right.toStringCompact();
    return `${l} ${r}`;
  }

  // Count atoms (measure of term size)
  size() {
    if (this.type === 'atom') return 1;
    return this.left.size() + this.right.size();
  }

  // Structural equality
  equals(other) {
    if (this.type !== other.type) return false;
    if (this.type === 'atom') return this.value === other.value;
    return this.left.equals(other.left) && this.right.equals(other.right);
  }
}

// ============================================================
//  PARSER: string -> CLTerm
// ============================================================

class CLParser {
  constructor(input) {
    this.input = input.trim();
    this.pos = 0;
  }

  static parse(input) {
    const parser = new CLParser(input);
    const term = parser.parseExpr();
    if (parser.pos < parser.input.length) {
      throw new Error(`Parse error at position ${parser.pos}: unexpected '${parser.input[parser.pos]}'`);
    }
    return term;
  }

  peek() {
    this.skipWhitespace();
    return this.pos < this.input.length ? this.input[this.pos] : null;
  }

  skipWhitespace() {
    while (this.pos < this.input.length && /\s/.test(this.input[this.pos])) {
      this.pos++;
    }
  }

  // Parse an application (left-associative sequence of atoms/parens)
  parseExpr() {
    let term = this.parseAtomOrParen();
    if (!term) throw new Error(`Parse error: expected term at position ${this.pos}`);

    while (true) {
      this.skipWhitespace();
      if (this.pos >= this.input.length || this.input[this.pos] === ')') break;
      const next = this.parseAtomOrParen();
      if (!next) break;
      term = CLTerm.app(term, next);
    }
    return term;
  }

  parseAtomOrParen() {
    this.skipWhitespace();
    if (this.pos >= this.input.length) return null;

    if (this.input[this.pos] === '(') {
      this.pos++; // consume '('
      const inner = this.parseExpr();
      this.skipWhitespace();
      if (this.pos >= this.input.length || this.input[this.pos] !== ')') {
        throw new Error(`Parse error: expected ')' at position ${this.pos}`);
      }
      this.pos++; // consume ')'
      return inner;
    }

    // Parse identifier: letters, digits, underscore, apostrophe
    let name = '';
    while (this.pos < this.input.length && /[A-Za-z0-9_'Θθ]/.test(this.input[this.pos])) {
      name += this.input[this.pos++];
    }
    if (name.length === 0) return null;
    return CLTerm.atom(name);
  }
}

// ============================================================
//  REDUCER: SK reduction engine
// ============================================================

class CLReducer {
  constructor(maxSteps = 1000) {
    this.maxSteps = maxSteps;
    this.steps = [];
    this.stepCount = 0;
  }

  // Collect spine: the list of arguments in (((f a1) a2) ... an)
  // Returns {head, args}
  collectSpine(term) {
    const args = [];
    let t = term;
    while (t.type === 'app') {
      args.unshift(t.right);
      t = t.left;
    }
    return { head: t, args };
  }

  // Try to reduce one step (leftmost outermost = normal order)
  // Returns new term if reduced, null if no redex found
  reduceOneStep(term) {
    if (term.type === 'atom') return null;

    // Try to reduce at the top level first (outermost)
    const { head, args } = this.collectSpine(term);

    if (head.type === 'atom') {
      const name = head.value;

      // K x y -> x  (need 2 args)
      if (name === 'K' && args.length >= 2) {
        const [x, y, ...rest] = args;
        let result = x.clone();
        for (const r of rest) result = CLTerm.app(result, r.clone());
        return { term: result, rule: `K x y → x (discards y)` };
      }

      // S x y z -> x z (y z)  (need 3 args)
      if (name === 'S' && args.length >= 3) {
        const [x, y, z, ...rest] = args;
        let result = CLTerm.app(
          CLTerm.app(x.clone(), z.clone()),
          CLTerm.app(y.clone(), z.clone())
        );
        for (const r of rest) result = CLTerm.app(result, r.clone());
        return { term: result, rule: `S x y z → x z (y z)` };
      }

      // I x -> x  (need 1 arg) — treated as primitive for display
      if (name === 'I' && args.length >= 1) {
        const [x, ...rest] = args;
        let result = x.clone();
        for (const r of rest) result = CLTerm.app(result, r.clone());
        return { term: result, rule: `I x → x (identity)` };
      }

      // B f g x -> f (g x)  (need 3 args)
      if (name === 'B' && args.length >= 3) {
        const [f, g, x, ...rest] = args;
        let result = CLTerm.app(f.clone(), CLTerm.app(g.clone(), x.clone()));
        for (const r of rest) result = CLTerm.app(result, r.clone());
        return { term: result, rule: `B f g x → f (g x) (composition)` };
      }

      // C f x y -> f y x  (need 3 args)
      if (name === 'C' && args.length >= 3) {
        const [f, x, y, ...rest] = args;
        let result = CLTerm.app(CLTerm.app(f.clone(), y.clone()), x.clone());
        for (const r of rest) result = CLTerm.app(result, r.clone());
        return { term: result, rule: `C f x y → f y x (flip)` };
      }

      // W f x -> f x x  (need 2 args)
      if (name === 'W' && args.length >= 2) {
        const [f, x, ...rest] = args;
        let result = CLTerm.app(CLTerm.app(f.clone(), x.clone()), x.clone());
        for (const r of rest) result = CLTerm.app(result, r.clone());
        return { term: result, rule: `W f x → f x x (duplicate)` };
      }
    }

    // Try to reduce leftmost in the left subtree
    const leftReduced = this.reduceOneStep(term.left);
    if (leftReduced) {
      return {
        term: CLTerm.app(leftReduced.term, term.right.clone()),
        rule: leftReduced.rule
      };
    }

    // Try to reduce in the right subtree
    const rightReduced = this.reduceOneStep(term.right);
    if (rightReduced) {
      return {
        term: CLTerm.app(term.left.clone(), rightReduced.term),
        rule: rightReduced.rule
      };
    }

    return null;
  }

  // Normalize a term, recording all steps
  normalize(term, maxSteps = null) {
    const limit = maxSteps || this.maxSteps;
    this.steps = [{ term: term.clone(), rule: 'initial' }];
    this.stepCount = 0;

    let current = term.clone();

    for (let i = 0; i < limit; i++) {
      const result = this.reduceOneStep(current);
      if (!result) break; // Normal form reached

      current = result.term;
      this.stepCount++;
      this.steps.push({ term: current.clone(), rule: result.rule });

      if (i >= limit - 1) {
        this.steps.push({ term: current.clone(), rule: '(reduction limit reached)' });
        break;
      }
    }

    return current;
  }

  // Normalize with step-by-step strings for display
  normalizeWithStrings(input) {
    let term;
    try {
      term = CLParser.parse(input);
    } catch (e) {
      return { error: e.message, steps: [] };
    }

    const normal = this.normalize(term);
    const stepStrings = this.steps.map((s, i) => ({
      index: i,
      expr: s.term.toStringCompact(),
      rule: s.rule
    }));

    return {
      normal: normal.toStringCompact(),
      steps: stepStrings,
      stepCount: this.stepCount
    };
  }
}

// ============================================================
//  BRACKET ABSTRACTION
// ============================================================

class BracketAbstractor {
  // Naive bracket abstraction (all variables abstract to S and K)
  // [x].M
  abstract(varName, term) {
    if (term.type === 'atom') {
      if (term.value === varName) {
        // [x].x = I
        return CLTerm.atom('I');
      } else {
        // [x].c = K c
        return CLTerm.app(CLTerm.atom('K'), term.clone());
      }
    }

    // [x].(M N)
    const M = term.left;
    const N = term.right;
    const mFree = this.isFree(varName, M);
    const nFree = this.isFree(varName, N);

    if (!mFree && !nFree) {
      // [x].(M N) = K (M N) when x not in M or N
      return CLTerm.app(CLTerm.atom('K'), term.clone());
    }

    if (!mFree && nFree) {
      // [x].(M N) = B M ([x].N)  (eta optimization)
      return CLTerm.app(
        CLTerm.app(CLTerm.atom('B'), M.clone()),
        this.abstract(varName, N)
      );
    }

    if (mFree && !nFree) {
      // [x].(M N) = C ([x].M) N
      return CLTerm.app(
        CLTerm.app(CLTerm.atom('C'), this.abstract(varName, M)),
        N.clone()
      );
    }

    // Both free: S ([x].M) ([x].N)
    return CLTerm.app(
      CLTerm.app(CLTerm.atom('S'), this.abstract(varName, M)),
      this.abstract(varName, N)
    );
  }

  isFree(varName, term) {
    if (term.type === 'atom') return term.value === varName;
    return this.isFree(varName, term.left) || this.isFree(varName, term.right);
  }

  // Translate a lambda-like expression string to combinators
  // Supports: λx.M or \x.M  syntax
  translateLambda(input) {
    // For demo purposes, handle simple cases
    // Real implementation would need a full parser
    return this.abstract('x', CLParser.parse(input));
  }
}

// ============================================================
//  CHURCH ENCODING HELPERS
// ============================================================

class ChurchEncodings {
  // Build Church numeral n as a CLTerm
  // n = λf.λx. f^n(x)
  // In SK: 0 = K I, 1 = I, 2 = S (S (KS) K) I, ...
  // We use a representation as nested S/K applications
  static numeral(n) {
    // We use the fact that n f x = f^n x
    // Build using SUCC = S (S (K S) K) applied n times to ZERO
    let term = ChurchEncodings.ZERO();
    for (let i = 0; i < n; i++) {
      term = CLTerm.app(ChurchEncodings.SUCC(), term);
    }
    return term;
  }

  static ZERO() {
    // K I
    return CLTerm.app(CLTerm.atom('K'), CLTerm.atom('I'));
  }

  static SUCC() {
    // S (S (K S) K)
    return CLTerm.app(
      CLTerm.atom('S'),
      CLTerm.app(
        CLTerm.app(CLTerm.atom('S'), CLTerm.app(CLTerm.atom('K'), CLTerm.atom('S'))),
        CLTerm.atom('K')
      )
    );
  }

  static TRUE() { return CLTerm.atom('K'); }
  static FALSE() { return CLTerm.app(CLTerm.atom('K'), CLTerm.atom('I')); }

  // Evaluate a Church numeral by applying to a counter
  // Returns the count or 'diverged'
  static evaluateNumeral(term, maxSteps = 500) {
    // Apply term to SUCC-like and ZERO-like
    // Apply term to a "add1" and 0
    const reducer = new CLReducer(maxSteps);
    // We can't easily evaluate without a runtime, so we return the normal form
    const normal = reducer.normalize(term);
    return normal.toStringCompact();
  }
}

// ============================================================
//  GAME STATE MANAGER
// ============================================================

class GameState {
  constructor() {
    this.storageKey = 'cl_game_state';
    this.state = this.load();
  }

  defaultState() {
    return {
      version: 2,
      currentLevel: 1,
      totalXP: 0,
      completedLevels: [],
      levelProgress: {}, // levelId -> { completedProblems: [], xpEarned: int }
      hintsUsed: {},     // problemId -> count
      achievements: [],
      lastPlayed: new Date().toISOString(),
      settings: {
        showStepByStep: true,
        animationSpeed: 'normal',
        theme: 'dark'
      }
    };
  }

  load() {
    try {
      const saved = localStorage.getItem(this.storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        // Migrate old versions
        if (!parsed.version || parsed.version < 2) {
          return this.defaultState();
        }
        return parsed;
      }
    } catch (e) {
      console.warn('Failed to load game state:', e);
    }
    return this.defaultState();
  }

  save() {
    try {
      this.state.lastPlayed = new Date().toISOString();
      localStorage.setItem(this.storageKey, JSON.stringify(this.state));
    } catch (e) {
      console.warn('Failed to save game state:', e);
    }
  }

  getLevelProgress(levelId) {
    if (!this.state.levelProgress[levelId]) {
      this.state.levelProgress[levelId] = {
        completedProblems: [],
        xpEarned: 0,
        unlocked: levelId === 1,
        completed: false
      };
    }
    return this.state.levelProgress[levelId];
  }

  isLevelUnlocked(levelId) {
    if (levelId === 1) return true;
    const prevLevel = this.getLevelProgress(levelId - 1);
    return prevLevel.completed;
  }

  isProblemCompleted(problemId) {
    const levelId = parseInt(problemId.split('-')[0]);
    const progress = this.getLevelProgress(levelId);
    return progress.completedProblems.includes(problemId);
  }

  completeProblem(problemId, xp) {
    const levelId = parseInt(problemId.split('-')[0]);
    const progress = this.getLevelProgress(levelId);

    if (!progress.completedProblems.includes(problemId)) {
      progress.completedProblems.push(problemId);
      progress.xpEarned += xp;
      this.state.totalXP += xp;
    }
    this.save();
  }

  completeLevel(levelId, totalProblems) {
    const progress = this.getLevelProgress(levelId);
    if (progress.completedProblems.length >= totalProblems) {
      progress.completed = true;
      const nextProgress = this.getLevelProgress(levelId + 1);
      nextProgress.unlocked = true;

      if (!this.state.completedLevels.includes(levelId)) {
        this.state.completedLevels.push(levelId);
        this.checkAchievements(levelId);
      }
    }
    this.save();
  }

  checkAchievements(levelId) {
    const achievements = [
      { id: 'first_level', name: 'Beginner Combinator', condition: () => this.state.completedLevels.length >= 1, desc: 'Complete your first level' },
      { id: 'boolean_master', name: 'Boolean Master', condition: () => this.state.completedLevels.includes(3), desc: 'Master Church booleans' },
      { id: 'recursion_wizard', name: 'Recursion Wizard', condition: () => this.state.completedLevels.includes(7), desc: 'Understand the Y combinator' },
      { id: 'half_way', name: 'Half-Way There', condition: () => this.state.completedLevels.length >= 6, desc: 'Complete 6 levels' },
      { id: 'sk_master', name: 'SK Master', condition: () => this.state.completedLevels.includes(9), desc: 'Understand completeness of SK' },
      { id: 'full_course', name: 'Combinator Grandmaster', condition: () => this.state.completedLevels.length >= 12, desc: 'Complete all 12 levels' }
    ];

    for (const ach of achievements) {
      if (!this.state.achievements.includes(ach.id) && ach.condition()) {
        this.state.achievements.push(ach.id);
        return { newAchievement: ach };
      }
    }
    return null;
  }

  useHint(problemId) {
    if (!this.state.hintsUsed[problemId]) {
      this.state.hintsUsed[problemId] = 0;
    }
    this.state.hintsUsed[problemId]++;
    this.save();
    return this.state.hintsUsed[problemId];
  }

  getHintCount(problemId) {
    return this.state.hintsUsed[problemId] || 0;
  }

  reset() {
    this.state = this.defaultState();
    this.save();
  }

  getStats() {
    return {
      totalXP: this.state.totalXP,
      levelsCompleted: this.state.completedLevels.length,
      achievements: this.state.achievements.length,
      lastPlayed: this.state.lastPlayed
    };
  }
}

// ============================================================
//  UI RENDERER
// ============================================================

class GameUI {
  constructor(gameState, levels) {
    this.state = gameState;
    this.levels = levels;
    this.reducer = new CLReducer(500);
    this.abstractor = new BracketAbstractor();
    this.currentLevel = null;
    this.currentProblemIndex = 0;
    this.animating = false;
  }

  // ---- Main Navigation ----

  showLevelSelect() {
    const main = document.getElementById('main-content');
    main.innerHTML = '';

    const header = this.createElement('div', 'level-select-header');
    header.innerHTML = `
      <h1 class="game-title">Combinatory Logic</h1>
      <p class="game-subtitle">An Interactive Journey into the Foundations of Computation</p>
      <div class="xp-display">
        <span class="xp-icon">⚡</span>
        <span id="total-xp">${this.state.state.totalXP}</span> XP
      </div>
    `;
    main.appendChild(header);

    const grid = this.createElement('div', 'level-grid');

    for (const level of this.levels) {
      const card = this.createLevelCard(level);
      grid.appendChild(card);
    }
    main.appendChild(grid);

    // Stats panel
    const stats = this.createStatsPanel();
    main.appendChild(stats);

    // REPL section
    const repl = this.createREPL();
    main.appendChild(repl);
  }

  createLevelCard(level) {
    const unlocked = this.state.isLevelUnlocked(level.id);
    const progress = this.state.getLevelProgress(level.id);
    const totalProblems = level.problems.length;
    const completed = progress.completedProblems.length;
    const isComplete = progress.completed;
    const pct = totalProblems > 0 ? Math.round((completed / totalProblems) * 100) : 0;

    const card = this.createElement('div', `level-card ${unlocked ? 'unlocked' : 'locked'} ${isComplete ? 'complete' : ''}`);
    card.setAttribute('data-level', level.id);

    card.innerHTML = `
      <div class="level-number">${level.id}</div>
      <div class="level-info">
        <h3 class="level-title">${unlocked ? level.title : '???'}</h3>
        <p class="level-subtitle">${unlocked ? level.subtitle : 'Complete previous level to unlock'}</p>
        ${unlocked ? `
          <div class="level-progress-bar">
            <div class="level-progress-fill" style="width:${pct}%"></div>
          </div>
          <div class="level-progress-text">${completed}/${totalProblems} problems · ${progress.xpEarned} XP</div>
        ` : ''}
      </div>
      <div class="level-status">
        ${isComplete ? '<span class="status-complete">✓</span>' : unlocked ? '<span class="status-unlocked">▶</span>' : '<span class="status-locked">🔒</span>'}
      </div>
    `;

    if (unlocked) {
      card.addEventListener('click', () => this.openLevel(level.id));
    }

    return card;
  }

  openLevel(levelId) {
    this.currentLevel = this.levels.find(l => l.id === levelId);
    if (!this.currentLevel) return;

    const main = document.getElementById('main-content');
    main.innerHTML = '';

    const container = this.createElement('div', 'level-container');

    // Header
    const header = this.createElement('div', 'level-header');
    header.innerHTML = `
      <button class="btn btn-back" id="back-btn">← Back</button>
      <div class="level-header-info">
        <div class="level-badge">Level ${this.currentLevel.id}</div>
        <h2>${this.currentLevel.title}</h2>
        <p>${this.currentLevel.subtitle}</p>
      </div>
      <div class="level-xp-reward">🏆 ${this.currentLevel.xpReward} XP</div>
    `;
    container.appendChild(header);

    // Tabs
    const tabs = this.createElement('div', 'tabs');
    tabs.innerHTML = `
      <button class="tab active" data-tab="theory">Theory</button>
      <button class="tab" data-tab="problems">Problems</button>
      <button class="tab" data-tab="sandbox">Sandbox</button>
    `;
    container.appendChild(tabs);

    // Content panes
    const panes = this.createElement('div', 'tab-panes');

    // Theory pane
    const theoryPane = this.createElement('div', 'tab-pane active');
    theoryPane.id = 'pane-theory';
    theoryPane.appendChild(this.renderTheory(this.currentLevel));
    panes.appendChild(theoryPane);

    // Problems pane
    const problemsPane = this.createElement('div', 'tab-pane');
    problemsPane.id = 'pane-problems';
    problemsPane.appendChild(this.renderProblems(this.currentLevel));
    panes.appendChild(problemsPane);

    // Sandbox pane
    const sandboxPane = this.createElement('div', 'tab-pane');
    sandboxPane.id = 'pane-sandbox';
    sandboxPane.appendChild(this.renderSandbox());
    panes.appendChild(sandboxPane);

    container.appendChild(panes);
    main.appendChild(container);

    // Event listeners
    document.getElementById('back-btn').addEventListener('click', () => this.showLevelSelect());

    tabs.querySelectorAll('.tab').forEach(tab => {
      tab.addEventListener('click', (e) => {
        const tabName = e.target.dataset.tab;
        tabs.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        e.target.classList.add('active');
        panes.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
        document.getElementById(`pane-${tabName}`).classList.add('active');
      });
    });
  }

  renderTheory(level) {
    const container = this.createElement('div', 'theory-container');

    for (const section of level.theory.sections) {
      const sec = this.createElement('div', 'theory-section');
      const h = this.createElement('h3', 'theory-heading');
      h.textContent = section.heading;
      sec.appendChild(h);

      // Convert content to HTML — handle math notation
      const content = this.createElement('div', 'theory-content');
      content.innerHTML = this.formatTheoryContent(section.content);
      sec.appendChild(content);
      container.appendChild(sec);
    }

    return container;
  }

  formatTheoryContent(text) {
    // Convert code-like expressions to styled spans
    return text
      .replace(/\n/g, '<br>')
      .replace(/  (.*?)(?=<br>|$)/g, '<span class="theory-indent">  $1</span>')
      .replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>')
      // Highlight combinator names
      .replace(/\b(S|K|I|B|C|W|Y|Θ|T|F)\b(?!\w)/g, '<span class="combinator-name">$1</span>')
      // Highlight reduction arrows
      .replace(/→\*/g, '<span class="reduction-arrow">→*</span>')
      .replace(/→/g, '<span class="reduction-arrow">→</span>')
      // Highlight definitions
      .replace(/\b(where|let|in|if|then|else)\b/g, '<span class="keyword">$1</span>');
  }

  renderProblems(level) {
    const container = this.createElement('div', 'problems-container');

    const progress = this.state.getLevelProgress(level.id);
    const totalXP = level.problems.reduce((s, p) => s + p.xp, 0);

    const progressHeader = this.createElement('div', 'problems-header');
    progressHeader.innerHTML = `
      <div class="problems-progress">
        <span>${progress.completedProblems.length} / ${level.problems.length} completed</span>
        <div class="problems-progress-bar">
          <div class="problems-progress-fill" style="width:${progress.completedProblems.length / level.problems.length * 100}%"></div>
        </div>
      </div>
      <div class="problems-xp-total">Total: ${totalXP} XP</div>
    `;
    container.appendChild(progressHeader);

    for (let i = 0; i < level.problems.length; i++) {
      const problem = level.problems[i];
      const problemEl = this.renderProblem(problem, i + 1);
      container.appendChild(problemEl);
    }

    return container;
  }

  renderProblem(problem, num) {
    const isCompleted = this.state.isProblemCompleted(problem.id);
    const wrapper = this.createElement('div', `problem-card ${isCompleted ? 'problem-completed' : ''}`);
    wrapper.id = `problem-${problem.id}`;

    const header = this.createElement('div', 'problem-header');
    header.innerHTML = `
      <div class="problem-num">Problem ${num}</div>
      <div class="problem-type-badge">${problem.type.replace('_', ' ')}</div>
      <div class="problem-xp-badge">+${problem.xp} XP</div>
      ${isCompleted ? '<div class="problem-check">✓</div>' : ''}
    `;
    wrapper.appendChild(header);

    const body = this.createElement('div', 'problem-body');
    const qEl = this.createElement('p', 'problem-question');
    qEl.textContent = problem.question;
    body.appendChild(qEl);

    // Render input based on type
    if (problem.type === 'multiple_choice') {
      body.appendChild(this.renderMultipleChoice(problem));
    } else if (problem.type === 'fill_blank') {
      body.appendChild(this.renderFillBlank(problem));
    } else if (problem.type === 'reduction') {
      body.appendChild(this.renderReduction(problem));
    }

    // Hint button
    const hintSection = this.createElement('div', 'hint-section');
    const hintBtn = this.createElement('button', 'btn btn-hint');
    hintBtn.textContent = `Hint (${this.state.getHintCount(problem.id)} used)`;
    hintSection.appendChild(hintBtn);

    const hintBox = this.createElement('div', 'hint-box hidden');
    hintBox.innerHTML = `<strong>Hint:</strong> ${this.getHint(problem)}`;
    hintSection.appendChild(hintBox);

    hintBtn.addEventListener('click', () => {
      this.state.useHint(problem.id);
      hintBtn.textContent = `Hint (${this.state.getHintCount(problem.id)} used)`;
      hintBox.classList.toggle('hidden');
    });

    body.appendChild(hintSection);

    // Feedback area
    const feedback = this.createElement('div', 'problem-feedback hidden');
    feedback.id = `feedback-${problem.id}`;
    body.appendChild(feedback);

    wrapper.appendChild(body);
    return wrapper;
  }

  renderMultipleChoice(problem) {
    const container = this.createElement('div', 'mc-container');
    const isCompleted = this.state.isProblemCompleted(problem.id);

    problem.choices.forEach((choice, i) => {
      const btn = this.createElement('button', `mc-choice ${isCompleted && i === problem.correct ? 'mc-correct' : ''}`);
      btn.innerHTML = `<span class="choice-letter">${String.fromCharCode(65 + i)}</span> ${choice}`;

      if (!isCompleted) {
        btn.addEventListener('click', () => {
          // Clear previous selections
          container.querySelectorAll('.mc-choice').forEach(b => {
            b.classList.remove('mc-selected', 'mc-wrong', 'mc-correct');
          });

          if (i === problem.correct) {
            btn.classList.add('mc-correct');
            this.showFeedback(problem, true);
          } else {
            btn.classList.add('mc-wrong');
            container.querySelectorAll('.mc-choice')[problem.correct].classList.add('mc-correct');
            this.showFeedback(problem, false);
          }
        });
      }

      container.appendChild(btn);
    });

    return container;
  }

  renderFillBlank(problem) {
    const container = this.createElement('div', 'fill-blank-container');
    const isCompleted = this.state.isProblemCompleted(problem.id);

    const input = this.createElement('input', 'fill-blank-input');
    input.type = 'text';
    input.placeholder = 'Type your answer...';
    input.disabled = isCompleted;
    if (isCompleted) input.value = problem.answer;

    const submitBtn = this.createElement('button', 'btn btn-submit');
    submitBtn.textContent = 'Submit';
    submitBtn.disabled = isCompleted;

    submitBtn.addEventListener('click', () => {
      const val = input.value.trim();
      const correct = val.toLowerCase() === problem.answer.toLowerCase();
      this.showFeedback(problem, correct);
      if (correct) {
        input.classList.add('input-correct');
        submitBtn.disabled = true;
      } else {
        input.classList.add('input-wrong');
        setTimeout(() => {
          input.classList.remove('input-wrong');
          input.value = '';
        }, 800);
      }
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submitBtn.click();
    });

    container.appendChild(input);
    container.appendChild(submitBtn);
    return container;
  }

  renderReduction(problem) {
    const container = this.createElement('div', 'reduction-container');
    const isCompleted = this.state.isProblemCompleted(problem.id);

    // Show the initial expression
    const exprDisplay = this.createElement('div', 'expr-display');
    exprDisplay.innerHTML = `
      <div class="expr-label">Expression to reduce:</div>
      <div class="expr-term">${problem.initialExpr}</div>
    `;
    container.appendChild(exprDisplay);

    // Step-by-step reduction display
    const stepsContainer = this.createElement('div', 'reduction-steps');

    const stepBtn = this.createElement('button', 'btn btn-step');
    stepBtn.textContent = 'Reduce Step by Step';
    stepBtn.disabled = isCompleted;

    const fullReduceBtn = this.createElement('button', 'btn btn-full-reduce');
    fullReduceBtn.textContent = 'Normalize Fully';
    fullReduceBtn.disabled = isCompleted;

    const btns = this.createElement('div', 'reduction-btns');
    btns.appendChild(stepBtn);
    btns.appendChild(fullReduceBtn);
    container.appendChild(btns);
    container.appendChild(stepsContainer);

    let reductionDone = false;
    let stepIndex = 0;
    let allSteps = null;

    const initReduction = () => {
      if (!allSteps) {
        const result = this.reducer.normalizeWithStrings(problem.initialExpr);
        if (result.error) {
          stepsContainer.innerHTML = `<div class="error">Parse error: ${result.error}</div>`;
          return false;
        }
        allSteps = result.steps;
        stepIndex = 0;
        stepsContainer.innerHTML = '';
        const step0 = this.createElement('div', 'reduction-step step-initial');
        step0.innerHTML = `<span class="step-num">0</span><span class="step-expr">${allSteps[0].expr}</span><span class="step-rule">initial</span>`;
        stepsContainer.appendChild(step0);
      }
      return true;
    };

    stepBtn.addEventListener('click', () => {
      if (!initReduction()) return;

      if (stepIndex >= allSteps.length - 1) {
        // Reached normal form
        reductionDone = true;
        const expectedMatch = allSteps[allSteps.length - 1].expr === problem.expectedNormal;
        this.showFeedback(problem, expectedMatch);
        stepBtn.disabled = true;
        fullReduceBtn.disabled = true;
        return;
      }

      stepIndex++;
      const step = allSteps[stepIndex];
      const stepEl = this.createElement('div', `reduction-step step-new`);
      stepEl.innerHTML = `<span class="step-num">${stepIndex}</span><span class="step-expr">${step.expr}</span><span class="step-rule">${step.rule}</span>`;
      stepsContainer.appendChild(stepEl);
      stepsContainer.scrollTop = stepsContainer.scrollHeight;

      if (stepIndex >= allSteps.length - 1) {
        const expectedMatch = step.expr === problem.expectedNormal;
        this.showFeedback(problem, expectedMatch);
        stepBtn.disabled = true;
        fullReduceBtn.disabled = true;
      }
    });

    fullReduceBtn.addEventListener('click', () => {
      if (!initReduction()) return;

      stepsContainer.innerHTML = '';
      allSteps.forEach((step, i) => {
        const stepEl = this.createElement('div', `reduction-step ${i === allSteps.length - 1 ? 'step-final' : ''}`);
        stepEl.innerHTML = `<span class="step-num">${i}</span><span class="step-expr">${step.expr}</span><span class="step-rule">${step.rule}</span>`;
        stepsContainer.appendChild(stepEl);
      });

      const finalExpr = allSteps[allSteps.length - 1].expr;
      const correct = finalExpr === problem.expectedNormal;
      this.showFeedback(problem, correct);
      stepBtn.disabled = true;
      fullReduceBtn.disabled = true;
      stepsContainer.scrollTop = stepsContainer.scrollHeight;
    });

    if (isCompleted) {
      // Show the steps for completed problems
      const result = this.reducer.normalizeWithStrings(problem.initialExpr);
      if (!result.error) {
        result.steps.forEach((step, i) => {
          const stepEl = this.createElement('div', `reduction-step ${i === result.steps.length - 1 ? 'step-final' : ''}`);
          stepEl.innerHTML = `<span class="step-num">${i}</span><span class="step-expr">${step.expr}</span><span class="step-rule">${step.rule}</span>`;
          stepsContainer.appendChild(stepEl);
        });
      }
    }

    return container;
  }

  showFeedback(problem, correct) {
    const feedback = document.getElementById(`feedback-${problem.id}`);
    if (!feedback) return;

    feedback.classList.remove('hidden', 'feedback-correct', 'feedback-wrong');
    feedback.classList.add(correct ? 'feedback-correct' : 'feedback-wrong');

    if (correct) {
      feedback.innerHTML = `
        <div class="feedback-header">
          <span class="feedback-icon">✓</span>
          <strong>Correct!</strong>
          <span class="xp-earned">+${problem.xp} XP</span>
        </div>
        <div class="feedback-explanation">${problem.explanation}</div>
      `;
      if (!this.state.isProblemCompleted(problem.id)) {
        this.state.completeProblem(problem.id, problem.xp);
        this.updateXPDisplay();
        document.getElementById(`problem-${problem.id}`)?.classList.add('problem-completed');

        // Check level completion
        const level = this.currentLevel;
        this.state.completeLevel(level.id, level.problems.length);
        this.updateProgressDisplay();

        // Show achievement notification if any
        const newAch = this.state.checkAchievements(level.id);
        if (newAch && newAch.newAchievement) {
          this.showAchievement(newAch.newAchievement);
        }
      }
    } else {
      feedback.innerHTML = `
        <div class="feedback-header">
          <span class="feedback-icon">✗</span>
          <strong>Not quite right.</strong>
        </div>
        <div class="feedback-explanation">Review the theory section and try again. ${problem.explanation}</div>
      `;
    }
  }

  getHint(problem) {
    if (problem.type === 'multiple_choice') {
      return `This is a multiple choice question about ${problem.question.substring(0, 40)}... Think about the reduction rules carefully.`;
    }
    if (problem.type === 'fill_blank') {
      const ans = problem.answer;
      return `The answer starts with '${ans[0]}' and has ${ans.length} character(s).`;
    }
    if (problem.type === 'reduction') {
      if (problem.steps && problem.steps.length > 0) {
        return `First step: ${problem.steps[0].rule}. Try pressing 'Reduce Step by Step'.`;
      }
      return `Try reducing the leftmost outermost redex first (normal order reduction).`;
    }
    return 'Review the theory section for this level.';
  }

  renderSandbox() {
    const container = this.createElement('div', 'sandbox-container');

    container.innerHTML = `
      <h3 class="sandbox-title">Combinator Sandbox</h3>
      <p class="sandbox-desc">Experiment with combinatory logic expressions. Try reducing SK, Church numerals, boolean operations, and more.</p>

      <div class="sandbox-input-area">
        <label class="sandbox-label">Enter a combinatory logic expression:</label>
        <div class="sandbox-row">
          <input type="text" id="sandbox-input" class="sandbox-input" placeholder="e.g. S K K x" value="S K K x">
          <button class="btn btn-reduce" id="sandbox-reduce">Reduce</button>
          <button class="btn btn-step" id="sandbox-step">Step</button>
          <button class="btn btn-clear" id="sandbox-clear">Clear</button>
        </div>
      </div>

      <div class="sandbox-examples">
        <span class="examples-label">Examples:</span>
        ${[
          'S K K x', 'K x y', 'S K S K', 'K (K x y) z',
          'S (K S) K f g x', 'S S (S K) f x'
        ].map(ex => `<button class="btn btn-example" data-expr="${ex}">${ex}</button>`).join('')}
      </div>

      <div class="sandbox-output" id="sandbox-output">
        <div class="output-placeholder">Results will appear here...</div>
      </div>
    `;

    setTimeout(() => {
      const input = document.getElementById('sandbox-input');
      const output = document.getElementById('sandbox-output');
      let currentSteps = null;
      let currentStepIdx = 0;

      const reduce = () => {
        const expr = input.value.trim();
        if (!expr) return;

        const result = this.reducer.normalizeWithStrings(expr);
        if (result.error) {
          output.innerHTML = `<div class="error">${result.error}</div>`;
          return;
        }

        currentSteps = result.steps;
        currentStepIdx = result.steps.length - 1;

        let html = `<div class="output-header">Reduced in ${result.stepCount} step(s)</div>`;
        html += `<div class="output-normal"><strong>Normal form:</strong> <span class="normal-form">${result.normal}</span></div>`;
        html += '<div class="output-steps">';
        result.steps.forEach((s, i) => {
          html += `<div class="output-step ${i === result.steps.length - 1 ? 'output-step-final' : ''}">
            <span class="step-num">${i}</span>
            <span class="step-expr">${s.expr}</span>
            <span class="step-rule">${s.rule}</span>
          </div>`;
        });
        html += '</div>';
        output.innerHTML = html;
      };

      const step = () => {
        const expr = input.value.trim();
        if (!expr) return;

        if (!currentSteps || currentStepIdx === 0) {
          const result = this.reducer.normalizeWithStrings(expr);
          if (result.error) { output.innerHTML = `<div class="error">${result.error}</div>`; return; }
          currentSteps = result.steps;
          currentStepIdx = 0;
          output.innerHTML = `<div class="output-steps" id="step-output"></div>`;
          const stepEl = document.createElement('div');
          stepEl.className = 'output-step';
          stepEl.innerHTML = `<span class="step-num">0</span><span class="step-expr">${currentSteps[0].expr}</span><span class="step-rule">initial</span>`;
          document.getElementById('step-output').appendChild(stepEl);
        } else if (currentStepIdx < currentSteps.length - 1) {
          currentStepIdx++;
          const step = currentSteps[currentStepIdx];
          const stepEl = document.createElement('div');
          stepEl.className = `output-step ${currentStepIdx === currentSteps.length - 1 ? 'output-step-final' : ''}`;
          stepEl.innerHTML = `<span class="step-num">${currentStepIdx}</span><span class="step-expr">${step.expr}</span><span class="step-rule">${step.rule}</span>`;
          document.getElementById('step-output').appendChild(stepEl);
          document.getElementById('step-output').scrollTop = 99999;
        }
      };

      document.getElementById('sandbox-reduce').addEventListener('click', reduce);
      document.getElementById('sandbox-step').addEventListener('click', step);
      document.getElementById('sandbox-clear').addEventListener('click', () => {
        input.value = '';
        output.innerHTML = '<div class="output-placeholder">Results will appear here...</div>';
        currentSteps = null;
      });

      document.querySelectorAll('.btn-example').forEach(btn => {
        btn.addEventListener('click', () => {
          input.value = btn.dataset.expr;
          currentSteps = null;
          reduce();
        });
      });

      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') reduce(); });

      // Trigger initial reduction
      reduce();
    }, 100);

    return container;
  }

  createStatsPanel() {
    const panel = this.createElement('div', 'stats-panel');
    const stats = this.state.getStats();

    panel.innerHTML = `
      <h3>Your Progress</h3>
      <div class="stats-grid">
        <div class="stat-item">
          <div class="stat-value">${stats.totalXP}</div>
          <div class="stat-label">Total XP</div>
        </div>
        <div class="stat-item">
          <div class="stat-value">${stats.levelsCompleted}/12</div>
          <div class="stat-label">Levels Done</div>
        </div>
        <div class="stat-item">
          <div class="stat-value">${stats.achievements}</div>
          <div class="stat-label">Achievements</div>
        </div>
      </div>
    `;

    return panel;
  }

  createREPL() {
    const repl = this.createElement('div', 'repl-widget');
    repl.innerHTML = `
      <h3 class="repl-title">Quick Reducer</h3>
      <div class="repl-row">
        <input type="text" id="repl-input" class="repl-input" placeholder="S K K x">
        <button class="btn btn-reduce" id="repl-go">Go</button>
      </div>
      <div id="repl-output" class="repl-output"></div>
    `;

    setTimeout(() => {
      const goBtn = document.getElementById('repl-go');
      const input = document.getElementById('repl-input');
      const output = document.getElementById('repl-output');

      if (!goBtn) return;

      const go = () => {
        const expr = input.value.trim();
        if (!expr) return;
        const reducer = new CLReducer(200);
        const result = reducer.normalizeWithStrings(expr);
        if (result.error) {
          output.innerHTML = `<span class="error">Error: ${result.error}</span>`;
        } else {
          output.innerHTML = `<span class="repl-normal">${result.normal}</span> <span class="repl-steps">(${result.stepCount} steps)</span>`;
        }
      };

      goBtn.addEventListener('click', go);
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    }, 100);

    return repl;
  }

  updateXPDisplay() {
    const xpEl = document.getElementById('total-xp');
    if (xpEl) xpEl.textContent = this.state.state.totalXP;
  }

  updateProgressDisplay() {
    // Update progress bars on level cards if visible
    if (this.currentLevel) {
      const progress = this.state.getLevelProgress(this.currentLevel.id);
      const totalProblems = this.currentLevel.problems.length;
      const pct = Math.round((progress.completedProblems.length / totalProblems) * 100);
      // Update any visible progress bars
    }
  }

  showAchievement(ach) {
    const toast = this.createElement('div', 'achievement-toast');
    toast.innerHTML = `
      <div class="achievement-icon">🏆</div>
      <div class="achievement-info">
        <div class="achievement-name">${ach.name}</div>
        <div class="achievement-desc">${ach.desc}</div>
      </div>
    `;
    document.body.appendChild(toast);
    setTimeout(() => toast.classList.add('toast-visible'), 100);
    setTimeout(() => {
      toast.classList.remove('toast-visible');
      setTimeout(() => toast.remove(), 500);
    }, 3000);
  }

  createElement(tag, className) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    return el;
  }
}

// ============================================================
//  MAIN GAME INITIALIZER
// ============================================================

class CombinatorGame {
  constructor() {
    this.state = new GameState();
    this.ui = null;
    this.levels = null;
  }

  async init() {
    try {
      // Load level data
      const response = await fetch('levels.json');
      if (!response.ok) throw new Error(`Failed to load levels: ${response.status}`);
      const data = await response.json();
      this.levels = data.levels;

      // Initialize UI
      this.ui = new GameUI(this.state, this.levels);
      this.ui.showLevelSelect();

      // Set up global keyboard shortcuts
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && this.ui.currentLevel) {
          this.ui.showLevelSelect();
        }
      });

      console.log('Combinatory Logic Game initialized successfully');
    } catch (e) {
      console.error('Failed to initialize game:', e);
      document.getElementById('main-content').innerHTML = `
        <div class="error-screen">
          <h2>Loading Error</h2>
          <p>${e.message}</p>
          <p>Make sure levels.json is in the same directory.</p>
        </div>
      `;
    }
  }
}

// ============================================================
//  EXPORTS & INITIALIZATION
// ============================================================

// Make key classes available globally for console experimentation
window.CLParser = CLParser;
window.CLReducer = CLReducer;
window.CLTerm = CLTerm;
window.BracketAbstractor = BracketAbstractor;
window.ChurchEncodings = ChurchEncodings;

// Initialize the game when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  window.game = new CombinatorGame();
  window.game.init();
});
