// ============================================================================
// game.js - Main Game Engine for Turing & Lambda: The Computation Game
// ============================================================================
// Ties together the Turing Machine track and the Combinatory Logic track.
// Expects turing.js to provide: TuringMachine, TapeVisualizer, RuleEditor, TURING_LEVELS
// Expects combinatory.js to provide: CombExpr, CombReducer, ChurchEncodings,
//   CombinatorWorkspace, CombParser, COMBINATORY_LEVELS
// ============================================================================

'use strict';

// ========================== ACHIEVEMENT DEFINITIONS ==========================

const ACHIEVEMENTS = [
    { id: 'first_step',     name: 'First Step',     desc: 'Complete your first level',                icon: '\u{1F3AF}' },
    { id: 'tape_master',    name: 'Tape Master',     desc: 'Complete all Turing levels',               icon: '\u{1F4FC}' },
    { id: 'lambda_lord',    name: 'Lambda Lord',     desc: 'Complete all Combinatory levels',           icon: '\u03BB'    },
    { id: 'speed_demon',    name: 'Speed Demon',     desc: 'Complete a level in under 60 seconds',     icon: '\u26A1'    },
    { id: 'no_hints',       name: 'No Hints Needed', desc: 'Complete a level without using hints',      icon: '\u{1F9E0}' },
    { id: 'church_turing',  name: 'Church-Turing',   desc: 'Complete both Level 8s',                   icon: '\u{1F3C6}' },
    { id: 'persistent',     name: 'Persistent',      desc: 'Use a hint and still succeed',             icon: '\u{1F4AA}' },
    { id: 'full_completion',name: 'Completionist',   desc: 'Complete all levels in both tracks',       icon: '\u2B50'    },
];

// ========================== PLAYER MANAGER ==========================

class PlayerManager {
    constructor() {
        this._playersKey = 'tm_game_players_registry';
        this._sessionKey = 'tm_game_current_session';
    }

    /** Get list of all registered players */
    getPlayers() {
        try {
            const raw = localStorage.getItem(this._playersKey);
            return raw ? JSON.parse(raw) : [];
        } catch (_) {
            return [];
        }
    }

    /** Save the players registry */
    _savePlayers(players) {
        try {
            localStorage.setItem(this._playersKey, JSON.stringify(players));
        } catch (_) {}
    }

    /** Check if a username exists */
    playerExists(username) {
        return this.getPlayers().some(p => p.username.toLowerCase() === username.toLowerCase());
    }

    /** Create a new player profile */
    createPlayer(username, avatar) {
        if (this.playerExists(username)) return null;
        const players = this.getPlayers();
        const player = {
            username: username,
            avatar: avatar || '\u{1F916}',
            createdAt: new Date().toISOString(),
        };
        players.push(player);
        this._savePlayers(players);
        return player;
    }

    /** Get player profile by username */
    getPlayer(username) {
        return this.getPlayers().find(p => p.username.toLowerCase() === username.toLowerCase()) || null;
    }

    /** Update player avatar */
    updateAvatar(username, avatar) {
        const players = this.getPlayers();
        const player = players.find(p => p.username.toLowerCase() === username.toLowerCase());
        if (player) {
            player.avatar = avatar;
            this._savePlayers(players);
        }
    }

    /** Delete a player and their save data */
    deletePlayer(username) {
        const players = this.getPlayers().filter(p => p.username.toLowerCase() !== username.toLowerCase());
        this._savePlayers(players);
        try {
            localStorage.removeItem(GameState.storageKeyFor(username));
        } catch (_) {}
    }

    /** Set the current session player */
    setCurrentSession(username) {
        try {
            if (username) {
                localStorage.setItem(this._sessionKey, username);
            } else {
                localStorage.removeItem(this._sessionKey);
            }
        } catch (_) {}
    }

    /** Get the current session player (if any) */
    getCurrentSession() {
        try {
            return localStorage.getItem(this._sessionKey) || null;
        } catch (_) {
            return null;
        }
    }

    /** Get summary stats for a player (reads their GameState) */
    getPlayerStats(username) {
        try {
            const raw = localStorage.getItem(GameState.storageKeyFor(username));
            if (!raw) return { xp: 0, turingCompleted: 0, combCompleted: 0 };
            const data = JSON.parse(raw);
            return {
                xp: (data.turingProgress?.xp || 0) + (data.combinatoryProgress?.xp || 0),
                turingCompleted: data.turingProgress?.completedLevels?.length || 0,
                combCompleted: data.combinatoryProgress?.completedLevels?.length || 0,
            };
        } catch (_) {
            return { xp: 0, turingCompleted: 0, combCompleted: 0 };
        }
    }
}

// ========================== GAME STATE ==========================

class GameState {
    constructor(playerUsername) {
        this._playerUsername = playerUsername || null;
        this.turingProgress = {
            currentLevel: 1,
            completedLevels: [],
            xp: 0,
            achievements: [],
        };
        this.combinatoryProgress = {
            currentLevel: 1,
            completedLevels: [],
            xp: 0,
            achievements: [],
        };
        this.globalAchievements = [];
        this.totalPlayTime = 0;
        this.tutorialCompleted = false;
        this.sessionStartTime = Date.now();
        this.load();
    }

    static storageKeyFor(username) {
        if (!username || username === '__guest__') {
            return 'turing_lambda_game_state';
        }
        return `tm_game_player_${username}`;
    }

    _storageKey() {
        return GameState.storageKeyFor(this._playerUsername);
    }

    save() {
        try {
            const data = {
                turingProgress: this.turingProgress,
                combinatoryProgress: this.combinatoryProgress,
                globalAchievements: this.globalAchievements,
                totalPlayTime: this.totalPlayTime,
                tutorialCompleted: this.tutorialCompleted,
                savedAt: new Date().toISOString(),
            };
            localStorage.setItem(this._storageKey(), JSON.stringify(data));
        } catch (_) {
            // localStorage may be unavailable
        }
    }

    load() {
        try {
            const raw = localStorage.getItem(this._storageKey());
            if (!raw) return;
            const data = JSON.parse(raw);
            if (data.turingProgress)      Object.assign(this.turingProgress, data.turingProgress);
            if (data.combinatoryProgress) Object.assign(this.combinatoryProgress, data.combinatoryProgress);
            if (data.globalAchievements)  this.globalAchievements = data.globalAchievements;
            if (data.totalPlayTime)       this.totalPlayTime = data.totalPlayTime;
            if (data.tutorialCompleted)   this.tutorialCompleted = data.tutorialCompleted;
        } catch (_) {
            // corrupted data - start fresh
        }
    }

    reset() {
        this.turingProgress = { currentLevel: 1, completedLevels: [], xp: 0, achievements: [] };
        this.combinatoryProgress = { currentLevel: 1, completedLevels: [], xp: 0, achievements: [] };
        this.globalAchievements = [];
        this.totalPlayTime = 0;
        this.tutorialCompleted = false;
        this.save();
    }

    _getProgress(track) {
        return track === 'turing' ? this.turingProgress : this.combinatoryProgress;
    }

    addXP(track, amount) {
        const p = this._getProgress(track);
        p.xp += amount;
        this.save();
        return p.xp;
    }

    completeLevel(track, levelId) {
        const p = this._getProgress(track);
        const lid = Number(levelId);
        if (!p.completedLevels.includes(lid)) {
            p.completedLevels.push(lid);
            p.completedLevels.sort((a, b) => a - b);
        }
        if (lid >= p.currentLevel) {
            p.currentLevel = lid + 1;
        }
        this.save();
    }

    isLevelUnlocked(track, levelId) {
        const p = this._getProgress(track);
        const lid = Number(levelId);
        return lid <= p.currentLevel;
    }

    isLevelCompleted(track, levelId) {
        const p = this._getProgress(track);
        return p.completedLevels.includes(Number(levelId));
    }

    getTotalXP() {
        return this.turingProgress.xp + this.combinatoryProgress.xp;
    }

    getCompletedCount(track) {
        return this._getProgress(track).completedLevels.length;
    }

    grantAchievement(achievementId) {
        if (!this.globalAchievements.includes(achievementId)) {
            this.globalAchievements.push(achievementId);
            this.save();
            return true;
        }
        return false;
    }

    hasAchievement(id) {
        return this.globalAchievements.includes(id);
    }
}

// ========================== CHALLENGE PANEL ==========================

class ChallengePanel {
    constructor(containerElement) {
        this.container = containerElement;
        this._currentStepIdx = 0;
        this._tutorialSteps = [];
        this._hintCount = 0;
        this._revealedHints = 0;
        this._onAnswer = null;
    }

    // ---------- Helpers ----------

    _clear() {
        const content = this.container.querySelector('#challenge-description') || this.container.querySelector('.panel-content');
        if (content) content.innerHTML = '';
        return content;
    }

    _setHeader(title, subtitle) {
        const titleEl = this.container.querySelector('#challenge-title') || this.container.querySelector('.panel-title');
        const subEl   = this.container.querySelector('.panel-level');
        if (titleEl) titleEl.textContent = title;
        if (subEl)   subEl.textContent   = subtitle;
    }

    _typingAnimation(element, text, speed = 18) {
        return new Promise((resolve) => {
            let idx = 0;
            element.textContent = '';
            const interval = setInterval(() => {
                element.textContent += text.charAt(idx);
                idx++;
                if (idx >= text.length) {
                    clearInterval(interval);
                    resolve();
                }
            }, speed);
        });
    }

    // ---------- Tutorial type ----------

    showTutorial(steps) {
        this._tutorialSteps = steps;
        this._currentStepIdx = 0;
        this._renderTutorialStep();
    }

    _renderTutorialStep() {
        const content = this._clear();
        if (!content) return;
        const step = this._tutorialSteps[this._currentStepIdx];
        if (!step) return;

        const stepCounter = document.createElement('div');
        stepCounter.className = 'tutorial-step-counter';
        stepCounter.textContent = `Step ${this._currentStepIdx + 1} of ${this._tutorialSteps.length}`;
        content.appendChild(stepCounter);

        const textEl = document.createElement('div');
        textEl.className = 'tutorial-text';
        content.appendChild(textEl);
        this._typingAnimation(textEl, step.text || step);

        if (step.highlight) {
            const highlight = document.createElement('div');
            highlight.className = 'definition-highlight';
            highlight.innerHTML = step.highlight;
            content.appendChild(highlight);
        }

        if (step.example) {
            const example = document.createElement('div');
            example.className = 'interactive-example';
            example.innerHTML = `<code>${step.example}</code>`;
            content.appendChild(example);
        }

        const nav = document.createElement('div');
        nav.className = 'tutorial-nav';

        if (this._currentStepIdx > 0) {
            const prevBtn = document.createElement('button');
            prevBtn.className = 'btn btn-secondary';
            prevBtn.textContent = 'Back';
            prevBtn.addEventListener('click', () => { this._currentStepIdx--; this._renderTutorialStep(); });
            nav.appendChild(prevBtn);
        }

        const nextBtn = document.createElement('button');
        nextBtn.className = 'btn btn-primary';
        if (this._currentStepIdx < this._tutorialSteps.length - 1) {
            nextBtn.textContent = 'Next';
            nextBtn.addEventListener('click', () => { this._currentStepIdx++; this._renderTutorialStep(); });
        } else {
            nextBtn.textContent = 'Got it!';
            nextBtn.addEventListener('click', () => {
                if (this._onTutorialComplete) this._onTutorialComplete();
            });
        }
        nav.appendChild(nextBtn);
        content.appendChild(nav);
    }

    nextStep() {
        if (this._currentStepIdx < this._tutorialSteps.length - 1) {
            this._currentStepIdx++;
            this._renderTutorialStep();
        }
    }

    // ---------- Prediction type ----------

    showPrediction(question, options) {
        const content = this._clear();
        if (!content) return;

        const qEl = document.createElement('div');
        qEl.className = 'prediction-question';
        content.appendChild(qEl);
        this._typingAnimation(qEl, question);

        const optsContainer = document.createElement('div');
        optsContainer.className = 'prediction-options';
        options.forEach((opt) => {
            const btn = document.createElement('button');
            btn.className = 'prediction-option';
            btn.textContent = opt.label || opt.text || opt;
            btn.addEventListener('click', () => {
                optsContainer.querySelectorAll('.prediction-option').forEach(b => b.classList.remove('selected'));
                btn.classList.add('selected');
                if (this._onAnswer) {
                    this._onAnswer(opt.value !== undefined ? opt.value : opt);
                }
            });
            optsContainer.appendChild(btn);
        });
        content.appendChild(optsContainer);
    }

    // ---------- Build type ----------

    showBuildChallenge(description, constraints, validator) {
        const content = this._clear();
        if (!content) return;

        const descEl = document.createElement('div');
        descEl.className = 'build-description';
        content.appendChild(descEl);
        this._typingAnimation(descEl, description);

        if (constraints && constraints.length) {
            const conBox = document.createElement('div');
            conBox.className = 'objective-box';
            conBox.innerHTML = '<span class="objective-label">Constraints</span>';
            const ul = document.createElement('ul');
            constraints.forEach(c => { const li = document.createElement('li'); li.textContent = c; ul.appendChild(li); });
            conBox.appendChild(ul);
            content.appendChild(conBox);
        }

        // Validator is saved for the engine to call when user submits code
        this._buildValidator = validator || null;
    }

    // ---------- Reduction type ----------

    showReductionChallenge(startExpr, targetExpr) {
        const content = this._clear();
        if (!content) return;

        const descEl = document.createElement('p');
        descEl.textContent = 'Reduce the expression step by step until you reach the target.';
        content.appendChild(descEl);

        const startBox = document.createElement('div');
        startBox.className = 'objective-box';
        startBox.innerHTML = `<span class="objective-label">Start</span><code>${startExpr}</code>`;
        content.appendChild(startBox);

        const targetBox = document.createElement('div');
        targetBox.className = 'objective-box';
        targetBox.innerHTML = `<span class="objective-label">Target</span><code>${targetExpr}</code>`;
        content.appendChild(targetBox);

        this._reductionTarget = targetExpr;
    }

    // ---------- Debug type ----------

    showDebugChallenge(brokenRules, expectedBehavior) {
        const content = this._clear();
        if (!content) return;

        const descEl = document.createElement('p');
        descEl.textContent = 'There is a bug in the rules below. Find and fix it!';
        content.appendChild(descEl);

        const brokenBox = document.createElement('div');
        brokenBox.className = 'objective-box';
        brokenBox.innerHTML = `<span class="objective-label">Broken Rules</span><pre>${brokenRules}</pre>`;
        content.appendChild(brokenBox);

        const expectedBox = document.createElement('div');
        expectedBox.className = 'objective-box';
        expectedBox.innerHTML = `<span class="objective-label">Expected Behavior</span><p>${expectedBehavior}</p>`;
        content.appendChild(expectedBox);
    }

    // ---------- Results & hints ----------

    showResult(correct, explanation) {
        const content = this.container.querySelector('#challenge-description') || this.container.querySelector('.panel-content');
        if (!content) return;

        // Remove any existing result
        const prev = content.querySelector('.challenge-result');
        if (prev) prev.remove();

        const resultEl = document.createElement('div');
        resultEl.className = `challenge-result ${correct ? 'correct' : 'incorrect'}`;
        resultEl.innerHTML = `
            <div class="result-icon">${correct ? '\u2713' : '\u2717'}</div>
            <div class="result-text">${correct ? 'Correct!' : 'Not quite...'}</div>
            <p class="result-explanation">${explanation || ''}</p>
        `;
        content.appendChild(resultEl);

        // Scroll to result
        resultEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    showHints(hints, revealedCount) {
        this._hintCount = hints.length;
        this._revealedHints = revealedCount;

        const hintBox = document.getElementById('hint-box');
        const hintToggle = document.getElementById('hint-toggle');
        if (!hintBox || !hintToggle) return;

        hintBox.classList.remove('collapsed');
        hintBox.innerHTML = '';
        hintBox.appendChild(hintToggle);

        for (let i = 0; i < revealedCount && i < hints.length; i++) {
            const p = document.createElement('p');
            p.className = 'hint-text';
            p.textContent = `Hint ${i + 1}: ${hints[i]}`;
            hintBox.appendChild(p);
        }

        if (revealedCount < hints.length) {
            hintToggle.textContent = `Show Hint (${revealedCount}/${hints.length})`;
            hintToggle.style.display = '';
        } else {
            hintToggle.style.display = 'none';
        }
    }
}

// ========================== SKILL TREE RENDERER ==========================

class SkillTree {
    constructor(containerElement) {
        this.container = containerElement;
    }

    render(turingLevels, combLevels, gameState) {
        // Total levels is always 8 per track (individual problems are grouped by level)
        const totalTuring = 8;
        const totalComb   = 8;

        // Update Turing nodes
        this._updateTrackNodes('turing', totalTuring, gameState);
        // Update Combinatory nodes
        this._updateTrackNodes('combinatory', totalComb, gameState);

        // Update progress bars
        this._updateProgressBar('.turing-track', gameState.getCompletedCount('turing'), totalTuring);
        this._updateProgressBar('.combinatory-track', gameState.getCompletedCount('combinatory'), totalComb);

        // Draw connecting lines
        this._drawLines('.turing-lines', '.turing-track .level-node');
        this._drawLines('.combinatory-lines', '.combinatory-track .level-node');

        // Update bridge glow if both level 8s complete
        const bridge = document.querySelector('.track-bridge');
        if (bridge) {
            const bothDone = gameState.isLevelCompleted('turing', 8) && gameState.isLevelCompleted('combinatory', 8);
            bridge.classList.toggle('bridge-active', bothDone);
        }
    }

    _updateTrackNodes(track, total, gameState) {
        const nodes = this.container.querySelectorAll(`.level-node[data-track="${track}"]`);
        nodes.forEach(node => {
            const level = Number(node.dataset.level);
            const completed = gameState.isLevelCompleted(track, level);
            const unlocked  = gameState.isLevelUnlocked(track, level);

            node.classList.remove('locked', 'unlocked', 'completed', 'current');
            if (completed) {
                node.classList.add('completed');
            } else if (unlocked) {
                node.classList.add('unlocked');
                // Mark the first unlocked-but-not-completed as current
                if (level === gameState._getProgress(track).currentLevel) {
                    node.classList.add('current');
                }
            } else {
                node.classList.add('locked');
            }
        });
    }

    _updateProgressBar(trackSelector, completed, total) {
        const track = this.container.querySelector(trackSelector);
        if (!track) return;
        const fill = track.querySelector('.progress-fill');
        const text = track.querySelector('.progress-text');
        const pct = total > 0 ? (completed / total) * 100 : 0;
        if (fill) fill.style.width = `${pct}%`;
        if (text) text.textContent = `${completed} / ${total}`;
    }

    _drawLines(svgSelector, nodeSelector) {
        const svg   = this.container.querySelector(svgSelector);
        const nodes = this.container.querySelectorAll(nodeSelector);
        if (!svg || nodes.length < 2) return;

        svg.innerHTML = '';
        const svgRect = svg.getBoundingClientRect();

        for (let i = 0; i < nodes.length - 1; i++) {
            const a = nodes[i].getBoundingClientRect();
            const b = nodes[i + 1].getBoundingClientRect();

            const x1 = a.left + a.width / 2 - svgRect.left;
            const y1 = a.bottom - svgRect.top;
            const x2 = b.left + b.width / 2 - svgRect.left;
            const y2 = b.top - svgRect.top;

            const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            line.setAttribute('x1', x1);
            line.setAttribute('y1', y1);
            line.setAttribute('x2', x2);
            line.setAttribute('y2', y2);
            line.setAttribute('stroke', 'var(--line-color, #334)');
            line.setAttribute('stroke-width', '2');
            line.setAttribute('stroke-dasharray', nodes[i + 1].classList.contains('locked') ? '6 4' : '0');
            svg.appendChild(line);
        }
    }

    animateUnlock(track, levelId) {
        const node = this.container.querySelector(`.level-node[data-track="${track}"][data-level="${levelId}"]`);
        if (!node) return;

        node.classList.remove('locked');
        node.classList.add('unlocked', 'unlock-animating');

        // Glow pulse
        node.style.animation = 'nodeUnlock 0.8s ease-out';
        setTimeout(() => {
            node.classList.remove('unlock-animating');
            node.style.animation = '';
        }, 800);
    }
}

// ========================== PARTICLE SYSTEM ==========================

class ParticleSystem {
    constructor() {
        this._canvas = null;
        this._ctx = null;
        this._particles = [];
        this._animId = null;
    }

    _ensureCanvas() {
        if (this._canvas) return;
        this._canvas = document.createElement('canvas');
        this._canvas.id = 'particle-canvas';
        this._canvas.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:10000;';
        document.body.appendChild(this._canvas);
        this._ctx = this._canvas.getContext('2d');
        this._resize();
        window.addEventListener('resize', () => this._resize());
    }

    _resize() {
        if (!this._canvas) return;
        this._canvas.width  = window.innerWidth;
        this._canvas.height = window.innerHeight;
    }

    confetti(x, y, count = 80) {
        this._ensureCanvas();
        const colors = ['#ff6b6b', '#feca57', '#48dbfb', '#ff9ff3', '#54a0ff', '#5f27cd', '#01a3a4', '#f368e0'];

        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5);
            const speed = 3 + Math.random() * 6;
            this._particles.push({
                x: x || window.innerWidth / 2,
                y: y || window.innerHeight / 3,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 2,
                gravity: 0.12 + Math.random() * 0.08,
                size: 4 + Math.random() * 6,
                color: colors[Math.floor(Math.random() * colors.length)],
                rotation: Math.random() * 360,
                rotationSpeed: (Math.random() - 0.5) * 15,
                life: 1,
                decay: 0.008 + Math.random() * 0.012,
                shape: Math.random() > 0.5 ? 'rect' : 'circle',
            });
        }
        if (!this._animId) this._animate();
    }

    burst(x, y, color = '#48dbfb', count = 30) {
        this._ensureCanvas();
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count;
            const speed = 2 + Math.random() * 4;
            this._particles.push({
                x, y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                gravity: 0.05,
                size: 2 + Math.random() * 3,
                color,
                rotation: 0,
                rotationSpeed: 0,
                life: 1,
                decay: 0.02 + Math.random() * 0.02,
                shape: 'circle',
            });
        }
        if (!this._animId) this._animate();
    }

    _animate() {
        if (!this._ctx) return;
        this._ctx.clearRect(0, 0, this._canvas.width, this._canvas.height);

        this._particles = this._particles.filter(p => p.life > 0);

        for (const p of this._particles) {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += p.gravity;
            p.vx *= 0.99;
            p.life -= p.decay;
            p.rotation += p.rotationSpeed;

            this._ctx.save();
            this._ctx.translate(p.x, p.y);
            this._ctx.rotate((p.rotation * Math.PI) / 180);
            this._ctx.globalAlpha = Math.max(0, p.life);
            this._ctx.fillStyle = p.color;

            if (p.shape === 'rect') {
                this._ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
            } else {
                this._ctx.beginPath();
                this._ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
                this._ctx.fill();
            }
            this._ctx.restore();
        }

        if (this._particles.length > 0) {
            this._animId = requestAnimationFrame(() => this._animate());
        } else {
            this._animId = null;
            this._ctx.clearRect(0, 0, this._canvas.width, this._canvas.height);
        }
    }
}

// ========================== GAME ENGINE ==========================

class GameEngine {
    constructor() {
        this.state = null; // Initialized after login
        this.currentPlayer = null; // { username, avatar, isGuest }
        this.playerManager = new PlayerManager();
        this.skillTree = null;
        this.challengePanel = null;
        this.particles = new ParticleSystem();

        // Play time tracking
        this._playTimeInterval = null;
        this._sessionStartTime = null;

        // Current level context
        this._currentTrack = null;
        this._currentLevelId = null;
        this._currentLevel = null;
        this._currentChallengeIdx = 0;
        this._currentProblemIdx = 0;
        this._solvedProblems = [];
        this._hintsUsed = false;
        this._hintRevealed = false;
        this._currentHintText = '';
        this._revealedHints = 0;
        this._levelStartTime = null;
        this._challengeStartTime = null;

        // External modules (set after their scripts load)
        this._turingMachine = null;
        this._tapeVisualizer = null;
        this._ruleEditor = null;
        this._combWorkspace = null;
        this._combReducer = null;
    }

    // ======================== INITIALIZATION ========================

    init() {
        // Bind login UI immediately
        this._bindLoginScreen();
        this._bindDashboard();

        // Check if there's a saved session
        const savedSession = this.playerManager.getCurrentSession();
        if (savedSession && this.playerManager.playerExists(savedSession)) {
            const player = this.playerManager.getPlayer(savedSession);
            this._loginPlayer(player.username, player.avatar, false);
        } else {
            // Show login screen and populate existing players
            this._showLoginScreen();
        }
    }

    /** Called after successful login to initialize the game */
    _initGame() {
        // Build SkillTree and ChallengePanel from DOM containers
        const trackView = document.getElementById('track-view');
        this.skillTree = new SkillTree(trackView || document.body);

        const challengeEl = document.getElementById('problem-statement');
        this.challengePanel = new ChallengePanel(challengeEl || document.createElement('div'));

        // Initial render
        this.showMainMenu();
        this._bindNavigation();
        this._bindKeyboard();
        this._bindLevelNodes();
        this._bindEditorButtons();
        this._bindTapeControls();
        this._bindCombinatorControls();
        this._bindModalButtons();
        this.updateProgressBar();

        // Bind help and level intro
        this._bindHelpPanel();
        this._bindLevelIntro();

        // Re-draw skill tree lines after fonts/images load
        window.addEventListener('load', () => {
            this.skillTree.render(this._getTuringLevels(), this._getCombLevels(), this.state);
            // Show onboarding tutorial for first-time players
            if (!this.state.tutorialCompleted) {
                setTimeout(() => this._startOnboardingTutorial(), 600);
            }
        });

        // If already loaded (e.g., player switch), render now
        if (document.readyState === 'complete') {
            if (this.skillTree) {
                this.skillTree.render(this._getTuringLevels(), this._getCombLevels(), this.state);
            }
            if (!this.state.tutorialCompleted) {
                setTimeout(() => this._startOnboardingTutorial(), 600);
            }
        }

        this._log('Welcome to Turing & Lambda: The Computation Game.', 'info');
        this._log('Select a level from the Skill Tree to begin.', 'info');

        // Start play time tracking
        this._startPlayTimeTracking();
    }

    // ======================== LOGIN / PLAYER SYSTEM ========================

    _showLoginScreen() {
        const loginScreen = document.getElementById('login-screen');
        if (loginScreen) {
            loginScreen.style.display = '';
            loginScreen.classList.remove('fade-out');
        }
        // Hide game UI
        const navbar = document.getElementById('navbar');
        const appContainer = document.getElementById('app-container');
        const statusBar = document.getElementById('status-bar');
        const backNav = document.getElementById('back-nav');
        if (navbar) navbar.style.display = 'none';
        if (appContainer) appContainer.style.display = 'none';
        if (statusBar) statusBar.style.display = 'none';
        if (backNav) backNav.style.display = 'none';

        this._populateExistingPlayers();
    }

    _hideLoginScreen() {
        const loginScreen = document.getElementById('login-screen');
        if (loginScreen) {
            loginScreen.classList.add('fade-out');
            setTimeout(() => {
                loginScreen.style.display = 'none';
            }, 500);
        }
        // Show game UI
        const navbar = document.getElementById('navbar');
        const appContainer = document.getElementById('app-container');
        const statusBar = document.getElementById('status-bar');
        const backNav = document.getElementById('back-nav');
        if (navbar) navbar.style.display = '';
        if (appContainer) appContainer.style.display = '';
        if (statusBar) statusBar.style.display = '';
        if (backNav) backNav.style.display = '';
    }

    _populateExistingPlayers() {
        const section = document.getElementById('existing-players-section');
        const list = document.getElementById('existing-players-list');
        if (!section || !list) return;

        const players = this.playerManager.getPlayers();
        if (players.length === 0) {
            section.style.display = 'none';
            return;
        }

        section.style.display = '';
        list.innerHTML = '';

        players.forEach(player => {
            const stats = this.playerManager.getPlayerStats(player.username);
            const card = document.createElement('div');
            card.className = 'existing-player-card';
            card.innerHTML = `
                <span class="existing-player-avatar">${player.avatar || '\u{1F916}'}</span>
                <div class="existing-player-info">
                    <div class="existing-player-name">${this._escapeHtml(player.username)}</div>
                    <div class="existing-player-stats">T: ${stats.turingCompleted}/8 | C: ${stats.combCompleted}/8</div>
                </div>
                <span class="existing-player-xp">${stats.xp} XP</span>
            `;
            card.addEventListener('click', () => {
                this._loginPlayer(player.username, player.avatar, false);
            });
            list.appendChild(card);
        });
    }

    _escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    _bindLoginScreen() {
        // Avatar picker
        const picker = document.getElementById('avatar-picker');
        if (picker) {
            picker.addEventListener('click', (e) => {
                const btn = e.target.closest('.avatar-option');
                if (!btn) return;
                picker.querySelectorAll('.avatar-option').forEach(b => b.classList.remove('selected'));
                btn.classList.add('selected');
            });
        }

        // Login button
        const loginBtn = document.getElementById('btn-login');
        if (loginBtn) {
            loginBtn.addEventListener('click', () => this._handleLogin());
        }

        // Create account button
        const createBtn = document.getElementById('btn-create-account');
        if (createBtn) {
            createBtn.addEventListener('click', () => this._handleCreateAccount());
        }

        // Guest button
        const guestBtn = document.getElementById('btn-guest');
        if (guestBtn) {
            guestBtn.addEventListener('click', () => this._handleGuestLogin());
        }

        // Enter key on username field
        const usernameInput = document.getElementById('login-username');
        if (usernameInput) {
            usernameInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this._handleLogin();
                }
            });
        }
    }

    _getSelectedAvatar() {
        const selected = document.querySelector('#avatar-picker .avatar-option.selected');
        return selected ? selected.dataset.avatar || selected.textContent.trim() : '\u{1F916}';
    }

    _handleLogin() {
        const input = document.getElementById('login-username');
        const hint = document.getElementById('login-username-hint');
        if (!input) return;

        const username = input.value.trim();
        if (!username) {
            if (hint) hint.textContent = 'Please enter a username.';
            input.classList.add('error');
            return;
        }

        if (!this.playerManager.playerExists(username)) {
            if (hint) hint.textContent = 'Player not found. Click "Create Account" to register.';
            input.classList.add('error');
            return;
        }

        input.classList.remove('error');
        if (hint) hint.textContent = '';

        const player = this.playerManager.getPlayer(username);
        this._loginPlayer(player.username, player.avatar, false);
    }

    _handleCreateAccount() {
        const input = document.getElementById('login-username');
        const hint = document.getElementById('login-username-hint');
        if (!input) return;

        const username = input.value.trim();
        if (!username) {
            if (hint) hint.textContent = 'Please enter a username.';
            input.classList.add('error');
            return;
        }

        if (username.length < 2) {
            if (hint) hint.textContent = 'Username must be at least 2 characters.';
            input.classList.add('error');
            return;
        }

        if (this.playerManager.playerExists(username)) {
            if (hint) hint.textContent = 'Username already taken. Click "Login" instead.';
            input.classList.add('error');
            return;
        }

        input.classList.remove('error');
        if (hint) hint.textContent = '';

        const avatar = this._getSelectedAvatar();
        this.playerManager.createPlayer(username, avatar);
        this._loginPlayer(username, avatar, false);
    }

    _handleGuestLogin() {
        // Always clear previous guest progress so guests start fresh
        try {
            localStorage.removeItem(GameState.storageKeyFor('__guest__'));
        } catch (_) {}
        this._loginPlayer('__guest__', '\u{1F47B}', true);
    }

    _loginPlayer(username, avatar, isGuest) {
        this.currentPlayer = {
            username: isGuest ? '__guest__' : username,
            displayName: isGuest ? 'Guest' : username,
            avatar: avatar || '\u{1F916}',
            isGuest: isGuest,
        };

        // Initialize game state scoped to this player
        this.state = new GameState(this.currentPlayer.username);

        // Save session (not for guests)
        if (!isGuest) {
            this.playerManager.setCurrentSession(username);
        }

        // Update nav bar player info
        this._updateNavPlayerInfo();

        // Hide login, show game
        this._hideLoginScreen();

        // Initialize the game if not already done
        if (!this.skillTree) {
            this._initGame();
            this._bindClearOutput();
        } else {
            // Re-render with new state (player switch)
            this.showMainMenu();
            this.updateProgressBar();
        }

        this._sessionStartTime = Date.now();
    }

    _updateNavPlayerInfo() {
        const navAvatar = document.getElementById('player-nav-avatar');
        const navName = document.getElementById('player-nav-name');
        if (navAvatar) navAvatar.textContent = this.currentPlayer.avatar;
        if (navName) navName.textContent = this.currentPlayer.displayName;
    }

    // ======================== PLAY TIME TRACKING ========================

    _startPlayTimeTracking() {
        this._sessionStartTime = Date.now();
        // Update play time every 30 seconds
        if (this._playTimeInterval) clearInterval(this._playTimeInterval);
        this._playTimeInterval = setInterval(() => {
            if (this.state && this._sessionStartTime) {
                const elapsed = Math.floor((Date.now() - this._sessionStartTime) / 1000);
                this.state.totalPlayTime = (this.state.totalPlayTime || 0) + 30;
                this.state.save();
            }
        }, 30000);

        // Also save on page unload
        window.addEventListener('beforeunload', () => {
            if (this.state && this._sessionStartTime) {
                const elapsed = Math.floor((Date.now() - this._sessionStartTime) / 1000);
                this.state.totalPlayTime = (this.state.totalPlayTime || 0) + (elapsed % 30);
                this.state.save();
            }
        });
    }

    _formatPlayTime(totalSeconds) {
        const hours = Math.floor(totalSeconds / 3600);
        const mins = Math.floor((totalSeconds % 3600) / 60);
        if (hours > 0) {
            return `${hours}h ${mins}m`;
        }
        return `${mins}m`;
    }

    // ======================== DASHBOARD ========================

    _bindDashboard() {
        // Player nav button -> open dashboard
        const navBtn = document.getElementById('player-nav-btn');
        if (navBtn) {
            navBtn.addEventListener('click', () => this._openDashboard());
        }

        // Close dashboard
        const closeBtn = document.getElementById('dashboard-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => this._closeDashboard());
        }

        // Switch player
        const switchBtn = document.getElementById('btn-switch-player');
        if (switchBtn) {
            switchBtn.addEventListener('click', () => {
                this._closeDashboard();
                this.playerManager.setCurrentSession(null);
                this.currentPlayer = null;
                // Hide game UI
                const navbar = document.getElementById('navbar');
                const appContainer = document.getElementById('app-container');
                const statusBar = document.getElementById('status-bar');
                const backNav = document.getElementById('back-nav');
                if (navbar) navbar.style.display = 'none';
                if (appContainer) appContainer.style.display = 'none';
                if (statusBar) statusBar.style.display = 'none';
                if (backNav) backNav.style.display = 'none';
                // Show login
                this._showLoginScreen();
            });
        }

        // Reset progress
        const resetBtn = document.getElementById('btn-reset-progress');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                const modal = document.getElementById('reset-confirm-modal');
                if (modal) modal.style.display = '';
            });
        }

        // Reset confirm
        const confirmBtn = document.getElementById('btn-reset-confirm');
        if (confirmBtn) {
            confirmBtn.addEventListener('click', () => {
                if (this.state) {
                    this.state.reset();
                    this.showMainMenu();
                    this.updateProgressBar();
                }
                const modal = document.getElementById('reset-confirm-modal');
                if (modal) modal.style.display = 'none';
                this._closeDashboard();
            });
        }

        // Reset cancel
        const cancelBtn = document.getElementById('btn-reset-cancel');
        if (cancelBtn) {
            cancelBtn.addEventListener('click', () => {
                const modal = document.getElementById('reset-confirm-modal');
                if (modal) modal.style.display = 'none';
            });
        }

        // Close dashboard on overlay click
        const overlay = document.getElementById('player-dashboard');
        if (overlay) {
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) this._closeDashboard();
            });
        }
    }

    _openDashboard() {
        if (!this.currentPlayer || !this.state) return;

        const overlay = document.getElementById('player-dashboard');
        if (!overlay) return;

        // Populate data
        const avatarEl = document.getElementById('dashboard-avatar');
        const usernameEl = document.getElementById('dashboard-username');
        const totalXpEl = document.getElementById('dash-total-xp');
        const playTimeEl = document.getElementById('dash-play-time');
        const turingEl = document.getElementById('dash-turing-progress');
        const combEl = document.getElementById('dash-comb-progress');
        const progressRing = document.getElementById('dash-progress-ring');
        const progressPct = document.getElementById('dash-progress-pct');
        const achievementsEl = document.getElementById('dash-achievements');

        if (avatarEl) avatarEl.textContent = this.currentPlayer.avatar;
        if (usernameEl) usernameEl.textContent = this.currentPlayer.displayName;

        const totalXP = this.state.getTotalXP();
        if (totalXpEl) totalXpEl.textContent = totalXP;

        // Calculate current session play time
        const currentSessionTime = this._sessionStartTime
            ? Math.floor((Date.now() - this._sessionStartTime) / 1000) : 0;
        const totalPlayTime = (this.state.totalPlayTime || 0) + currentSessionTime;
        if (playTimeEl) playTimeEl.textContent = this._formatPlayTime(totalPlayTime);

        const turingCompleted = this.state.getCompletedCount('turing');
        const combCompleted = this.state.getCompletedCount('combinatory');
        if (turingEl) turingEl.textContent = `${turingCompleted}/8`;
        if (combEl) combEl.textContent = `${combCompleted}/8`;

        // Progress ring
        const totalLevels = 16;
        const completedTotal = turingCompleted + combCompleted;
        const pct = Math.round((completedTotal / totalLevels) * 100);
        const circumference = 2 * Math.PI * 52; // r=52
        const offset = circumference - (pct / 100) * circumference;
        if (progressRing) progressRing.setAttribute('stroke-dashoffset', offset);
        if (progressPct) progressPct.textContent = `${pct}%`;

        // Achievements
        if (achievementsEl) {
            const earned = this.state.globalAchievements || [];
            if (earned.length === 0) {
                achievementsEl.innerHTML = '<span class="dashboard-no-data">No achievements yet</span>';
            } else {
                achievementsEl.innerHTML = '';
                earned.forEach(id => {
                    const ach = ACHIEVEMENTS.find(a => a.id === id);
                    if (ach) {
                        const badge = document.createElement('div');
                        badge.className = 'dashboard-badge';
                        badge.innerHTML = `<span class="dashboard-badge-icon">${ach.icon}</span>${ach.name}`;
                        badge.title = ach.desc;
                        achievementsEl.appendChild(badge);
                    }
                });
            }
        }

        overlay.style.display = '';
    }

    _closeDashboard() {
        const overlay = document.getElementById('player-dashboard');
        if (overlay) overlay.style.display = 'none';
    }

    // ======================== LEVEL DATA ACCESSORS ========================

    _getTuringLevels() {
        if (typeof TURING_LEVELS !== 'undefined') return TURING_LEVELS;
        return null;
    }

    _getCombLevels() {
        if (typeof COMBINATORY_LEVELS !== 'undefined') return COMBINATORY_LEVELS;
        return null;
    }

    _getLevelData(track, levelId) {
        const levels = track === 'turing' ? this._getTuringLevels() : this._getCombLevels();
        if (!levels) return null;

        const lid = Number(levelId);

        // Check if data is flat (each item is a problem with .level field)
        // or nested (each item is a level with .problems or .challenges array)
        const firstItem = levels[0];
        if (firstItem && firstItem.level !== undefined && firstItem.question !== undefined) {
            // FLAT format: each entry is a problem. Group by level.
            const problemsForLevel = levels.filter(l => l.level === lid);
            if (problemsForLevel.length === 0) return null;

            // Construct a synthetic level object
            const levelNames = {
                1: 'The Tape', 2: 'States & Rules', 3: 'Your First Machine',
                4: 'Addition', 5: 'Copying', 6: 'Multiplication',
                7: 'The Universal Machine', 8: 'The Halting Problem'
            };
            const combLevelNames = {
                1: 'Meet S, K, I', 2: 'Reduction Rules', 3: 'Building Booleans',
                4: 'Church Numerals', 5: 'Arithmetic', 6: 'Recursion & Y',
                7: 'Lambda Calculus', 8: 'Church-Turing Thesis'
            };
            const names = track === 'turing' ? levelNames : combLevelNames;

            return {
                id: lid,
                level: lid,
                name: names[lid] || `Level ${lid}`,
                problems: problemsForLevel,
            };
        }

        // NESTED format: find level by id
        const found = levels.find(l => l.id === lid || l.level === lid);
        return found || null;
    }

    // ======================== NAVIGATION ========================

    showMainMenu() {
        this._switchView('track');
        this.skillTree.render(this._getTuringLevels(), this._getCombLevels(), this.state);
        this._updateStatusBar(null, null);
    }

    _switchView(viewName) {
        document.querySelectorAll('.view').forEach(v => {
            v.classList.toggle('active', v.id === `${viewName}-view`);
        });
        document.querySelectorAll('.nav-tab').forEach(tab => {
            tab.classList.toggle('active', tab.dataset.view === viewName);
        });

        // Show/hide workspace panels based on track
        if (viewName === 'challenge') {
            const turingViz = document.getElementById('tape-visualizer');
            const combViz   = document.getElementById('combinator-workspace');
            if (turingViz) turingViz.style.display = this._currentTrack === 'turing' ? '' : 'none';
            if (combViz)   combViz.style.display   = this._currentTrack === 'combinatory' ? '' : 'none';
        }
    }

    _bindNavigation() {
        document.querySelectorAll('.nav-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                const view = tab.dataset.view;
                if (view === 'track') {
                    this.showMainMenu();
                } else if (view === 'challenge') {
                    if (this._currentLevel) {
                        this._switchView('challenge');
                    } else {
                        this.showNotification('Select a level first.', 'warn');
                    }
                } else {
                    this._switchView(view);
                }
            });
        });
    }

    _bindKeyboard() {
        document.addEventListener('keydown', (e) => {
            // ? -> toggle help panel (only when not typing in an input)
            if (e.key === '?' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
                e.preventDefault();
                this._toggleHelpPanel();
                return;
            }

            // ESC -> close overlays first, then back to skill tree
            if (e.key === 'Escape') {
                e.preventDefault();
                const helpOverlay = document.getElementById('help-overlay');
                const tutorialOverlay = document.getElementById('tutorial-overlay');
                const levelIntroOverlay = document.getElementById('level-intro-overlay');
                if (helpOverlay && helpOverlay.style.display !== 'none') {
                    helpOverlay.style.display = 'none';
                    return;
                }
                if (tutorialOverlay && tutorialOverlay.style.display !== 'none') {
                    this._endOnboardingTutorial();
                    return;
                }
                if (levelIntroOverlay && levelIntroOverlay.style.display !== 'none') {
                    levelIntroOverlay.style.display = 'none';
                    return;
                }
                this.showMainMenu();
                return;
            }

            // Tab -> switch track focus in tree view (only when tree is visible)
            if (e.key === 'Tab' && document.getElementById('track-view').classList.contains('active')) {
                e.preventDefault();
                const turingTrack = document.querySelector('.turing-track');
                const combTrack   = document.querySelector('.combinatory-track');
                if (turingTrack && combTrack) {
                    if (turingTrack.classList.contains('track-focused')) {
                        turingTrack.classList.remove('track-focused');
                        combTrack.classList.add('track-focused');
                    } else {
                        combTrack.classList.remove('track-focused');
                        turingTrack.classList.add('track-focused');
                    }
                }
                return;
            }

            // Arrow keys in challenge view
            if (document.getElementById('challenge-view').classList.contains('active')) {
                if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                    // Could advance tutorial steps, etc.
                }
            }

            // Ctrl+Enter -> submit
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                const submitBtn = document.getElementById('btn-submit');
                if (submitBtn) submitBtn.click();
            }
        });
    }

    _bindLevelNodes() {
        document.querySelectorAll('.level-node').forEach(node => {
            node.addEventListener('click', () => {
                const track = node.dataset.track;
                const level = Number(node.dataset.level);
                if (!this.state.isLevelUnlocked(track, level)) {
                    this.showNotification('Complete the previous level first!', 'warn');
                    // Shake animation
                    node.classList.add('shake');
                    setTimeout(() => node.classList.remove('shake'), 500);
                    return;
                }
                this.showLevel(track, level);
            });
        });
    }

    _bindEditorButtons() {
        const submitBtn = document.getElementById('btn-submit');
        if (submitBtn) {
            submitBtn.addEventListener('click', () => this._submitSolution());
        }

        // Next problem button
        const nextProblemBtn = document.getElementById('btn-next-problem');
        if (nextProblemBtn) {
            nextProblemBtn.addEventListener('click', () => this.nextChallenge());
        }

        // Editor tabs
        document.querySelectorAll('.editor-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                document.querySelectorAll('.editor-tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
            });
        });
    }

    _bindTapeControls() {
        const stepBtn  = document.getElementById('btn-step');
        const playBtn  = document.getElementById('btn-play');
        const pauseBtn = document.getElementById('btn-pause');
        const resetBtn = document.getElementById('btn-reset');

        if (stepBtn)  stepBtn.addEventListener('click',  () => this._turingStep());
        if (playBtn)  playBtn.addEventListener('click',  () => this._turingPlay());
        if (pauseBtn) pauseBtn.addEventListener('click', () => this._turingPause());
        if (resetBtn) resetBtn.addEventListener('click', () => this._turingReset());
    }

    _bindCombinatorControls() {
        const reduceBtn    = document.getElementById('btn-reduce');
        const reduceAllBtn = document.getElementById('btn-reduce-all');
        const clearBtn     = document.getElementById('btn-clear-ws');

        if (reduceBtn)    reduceBtn.addEventListener('click',    () => this._combReduce());
        if (reduceAllBtn) reduceAllBtn.addEventListener('click', () => this._combReduceAll());
        if (clearBtn)     clearBtn.addEventListener('click',     () => this._combClear());
    }

    _bindModalButtons() {
        const replayBtn   = document.getElementById('btn-replay');
        const nextBtn     = document.getElementById('btn-next-level');
        const modal       = document.getElementById('level-complete-modal');

        if (replayBtn) {
            replayBtn.addEventListener('click', () => {
                if (modal) modal.style.display = 'none';
                if (this._currentTrack && this._currentLevelId) {
                    this.showLevel(this._currentTrack, this._currentLevelId);
                }
            });
        }
        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                if (modal) modal.style.display = 'none';
                const nextId = this._currentLevelId + 1;
                if (nextId <= 8 && this.state.isLevelUnlocked(this._currentTrack, nextId)) {
                    this.showLevel(this._currentTrack, nextId);
                } else {
                    this.showMainMenu();
                }
            });
        }
    }

    // ======================== LEVEL LOADING ========================

    showLevel(track, levelId) {
        this._currentTrack = track;
        this._currentLevelId = Number(levelId);
        this._currentChallengeIdx = 0;
        this._currentProblemIdx = 0;
        this._solvedProblems = [];
        this._hintsUsed = false;
        this._hintRevealed = false;
        this._revealedHints = 0;
        this._levelStartTime = Date.now();

        const levelData = this._getLevelData(track, this._currentLevelId);
        this._currentLevel = levelData;

        // Show level intro card, then proceed
        this._showLevelIntro(track, this._currentLevelId, levelData, () => {
            // Switch to challenge view
            this._switchView('challenge');
            this._updateStatusBar(track, this._currentLevelId);

            if (track === 'turing') {
                this.renderTuringLevel(levelData);
            } else {
                this.renderCombinatoryLevel(levelData);
            }

            this._log(`Loaded Level ${this._currentLevelId} (${track} track)`, 'info');
        });
    }

    // ======================== TURING LEVEL RENDERING ========================

    renderTuringLevel(level) {
        // Show tape visualizer, hide combinator workspace
        const turingViz = document.getElementById('tape-visualizer');
        const combViz   = document.getElementById('combinator-workspace');
        if (turingViz) turingViz.style.display = '';
        if (combViz)   combViz.style.display   = 'none';

        // Initialize Turing Machine if available
        this._initTuringMachine(level);

        // Reset tape display
        this._resetTapeDisplay();

        // Start problem-based flow
        this._startLevelChallenges();
    }

    // ======================== COMBINATORY LEVEL RENDERING ========================

    renderCombinatoryLevel(level) {
        // Show combinator workspace, hide tape visualizer
        const turingViz = document.getElementById('tape-visualizer');
        const combViz   = document.getElementById('combinator-workspace');
        if (turingViz) turingViz.style.display = 'none';
        if (combViz)   combViz.style.display   = '';

        // Initialize combinator workspace if available
        this._initCombWorkspace(level);

        // Start problem-based flow
        this._startLevelChallenges();
    }

    // ======================== THEORY SECTION ========================

    _showTheorySection(theory, onComplete) {
        // In the new problem-based flow, theory is shown per-problem in the left column.
        // This method now just immediately fires the callback to start problems.
        if (onComplete) onComplete();
    }

    // ======================== CHALLENGE EXECUTION (PROBLEM-BASED) ========================

    /**
     * Get the problems array from the current level. Supports both
     * level.problems (new format) and level.challenges (old format, adapted).
     */
    _getProblems() {
        if (!this._currentLevel) return [];
        if (this._currentLevel.problems && this._currentLevel.problems.length) {
            return this._currentLevel.problems;
        }
        // Adapt old challenges format to problem format
        if (this._currentLevel.challenges && this._currentLevel.challenges.length) {
            return this._currentLevel.challenges.map((ch, i) => {
                const trackPrefix = this._currentTrack === 'turing' ? 'T' : 'C';
                return {
                    id: ch.id || `${trackPrefix}${this._currentLevelId}.${i + 1}`,
                    question: ch.instruction || ch.question || ch.description || ch.text || 'Solve this problem.',
                    type: this._inferProblemType(ch),
                    theory: ch.theory || (this._currentLevel.theory ? (typeof this._currentLevel.theory === 'string' ? this._currentLevel.theory : '') : ''),
                    hint: Array.isArray(ch.hints) ? ch.hints.join(' ') : (ch.hint || ''),
                    answer: ch.expectedResult || ch.expectedOutput || ch.correctAnswer || ch.answer || '',
                    options: ch.options || null,
                    startExpr: ch.startExpr || null,
                    targetExpr: ch.targetExpr || null,
                    brokenRules: ch.brokenRules || null,
                    initialTape: ch.initialTape || null,
                    validator: ch.validator || null,
                    _original: ch,
                };
            });
        }
        return [];
    }

    /** Infer problem type from old challenge format */
    _inferProblemType(ch) {
        // If the challenge already has a recognized type from the new format, use it
        const knownTypes = ['text', 'tape', 'rules', 'expression', 'reduction', 'multiple_choice'];
        if (ch.type && knownTypes.includes(ch.type)) return ch.type;

        if (ch.type === 'predict' || ch.options) return 'multiple_choice';
        if (ch.type === 'build' || ch.type === 'debug') return 'rules';
        if (ch.type === 'reduce') return 'expression';
        if (ch.startExpr) return 'reduction';
        if (ch.initialTape) return 'text';
        return 'text';
    }

    _startLevelChallenges() {
        this._currentProblemIdx = 0;
        this._solvedProblems = [];
        this._challengeStartTime = Date.now();

        const problems = this._getProblems();
        if (problems.length > 0) {
            this._renderProblem(problems[0], 0);
        } else {
            // No problems defined - show placeholder
            this._showPlaceholderLevel(this._currentTrack);
        }
    }

    /** Render a problem across all three columns */
    _renderProblem(problem, index) {
        if (!problem) return;
        this._currentProblemIdx = index;
        this._challengeStartTime = Date.now();

        const problems = this._getProblems();
        const totalProblems = problems.length;

        // --- LEFT COLUMN: Problem Statement ---
        const theoryEl = document.getElementById('problem-theory');
        const questionEl = document.getElementById('problem-question');
        const hintBtn = document.getElementById('hint-btn');
        const hintRevealed = document.getElementById('hint-text-revealed');
        const counterEl = document.getElementById('problem-counter');
        const titleEl = document.getElementById('challenge-title');
        const levelLabel = document.getElementById('challenge-level-label');

        if (titleEl) {
            const levelName = this._currentLevel ? (this._currentLevel.name || this._currentLevel.title || `Level ${this._currentLevelId}`) : `Level ${this._currentLevelId}`;
            titleEl.textContent = levelName;
        }
        if (levelLabel) {
            levelLabel.textContent = `Level ${this._currentLevelId} \u00B7 ${this._currentTrack === 'turing' ? 'Turing Track' : 'Combinatory Track'}`;
        }

        // Theory text
        if (theoryEl) {
            const theoryText = problem.theory || '';
            if (theoryText) {
                // Show just 2-3 sentences
                const sentences = theoryText.split(/(?<=[.!?])\s+/).slice(0, 3).join(' ');
                theoryEl.textContent = sentences;
                theoryEl.style.display = '';
            } else {
                theoryEl.textContent = '';
                theoryEl.style.display = 'none';
            }
        }

        // Question
        if (questionEl) {
            questionEl.textContent = problem.question || 'Solve this problem.';
        }

        // Hint
        this._currentHintText = problem.hint || '';
        this._hintRevealed = false;
        if (hintBtn) {
            hintBtn.style.display = this._currentHintText ? '' : 'none';
        }
        if (hintRevealed) {
            hintRevealed.style.display = 'none';
            hintRevealed.textContent = '';
        }

        // Counter
        if (counterEl) {
            counterEl.textContent = `Problem ${index + 1} of ${totalProblems}`;
        }

        // --- CENTER COLUMN: Step indicators + Visual ---
        this._updateProblemSteps(index, totalProblems);

        // Update level header
        const centerName = document.getElementById('center-level-name');
        const trackBadge = document.getElementById('center-track-badge');
        if (centerName) {
            const levelName = this._currentLevel ? (this._currentLevel.name || this._currentLevel.title || `Level ${this._currentLevelId}`) : `Level ${this._currentLevelId}`;
            centerName.textContent = `Level ${this._currentLevelId}: ${levelName}`;
        }
        if (trackBadge) {
            trackBadge.textContent = this._currentTrack === 'turing' ? 'Turing' : 'Combinatory';
            trackBadge.classList.toggle('combinatory', this._currentTrack === 'combinatory');
        }

        // Hide feedback
        const feedbackEl = document.getElementById('submission-feedback');
        if (feedbackEl) feedbackEl.style.display = 'none';

        // Show appropriate visualizer
        const turingViz = document.getElementById('tape-visualizer');
        const combViz = document.getElementById('combinator-workspace');
        if (turingViz) turingViz.style.display = this._currentTrack === 'turing' ? '' : 'none';
        if (combViz) combViz.style.display = this._currentTrack === 'combinatory' ? '' : 'none';

        // --- RIGHT COLUMN: Solution Editor ---
        this._setupEditorForProblem(problem);

        // Hide next-problem button, show submit
        const nextArea = document.getElementById('next-problem-area');
        const submitBtn = document.getElementById('btn-submit');
        if (nextArea) nextArea.style.display = 'none';
        if (submitBtn) submitBtn.disabled = false;

        // Setup hint button
        this._setupHintButton();

        // Log
        this._log(`Problem ${index + 1}/${totalProblems}: ${problem.question ? problem.question.substring(0, 60) + '...' : 'Problem'}`, 'info');
    }

    /** Update the step indicators in the center column */
    _updateProblemSteps(currentIdx, total) {
        const stepsEl = document.getElementById('problem-steps');
        if (!stepsEl) return;

        stepsEl.innerHTML = '';
        for (let i = 0; i < total; i++) {
            if (i > 0) {
                const connector = document.createElement('div');
                connector.className = 'step-connector';
                stepsEl.appendChild(connector);
            }

            const step = document.createElement('div');
            step.className = 'problem-step';
            step.dataset.step = i + 1;

            if (this._solvedProblems && this._solvedProblems.includes(i)) {
                step.classList.add('completed');
            } else if (i === currentIdx) {
                step.classList.add('current');
            } else {
                step.classList.add('locked');
            }

            step.innerHTML = `
                <span class="step-circle">${this._solvedProblems && this._solvedProblems.includes(i) ? '\u2713' : (i + 1)}</span>
                <span class="step-label">Problem ${i + 1}</span>
            `;
            stepsEl.appendChild(step);
        }
    }

    /** Returns editor HTML for a given problem type */
    _getEditorForType(type, problem) {
        switch (type) {
            case 'text':
                return `
                    <div class="solution-editor-inner">
                        <label class="solution-editor-label">Your Answer</label>
                        <input type="text" class="solution-text-input" id="solution-input"
                               placeholder="Type your answer..." autocomplete="off">
                    </div>`;

            case 'tape':
                return `
                    <div class="solution-editor-inner">
                        <label class="solution-editor-label">Tape Contents</label>
                        <input type="text" class="solution-tape-input" id="solution-input"
                               placeholder="e.g. .|||.||.." autocomplete="off">
                        <p style="font-size:0.72rem; color:var(--text-muted); margin-top:0.25rem;">
                            Use . for blank and | for mark</p>
                    </div>`;

            case 'rules':
                return `
                    <div class="solution-editor-inner">
                        <label class="solution-editor-label">Transition Rules</label>
                        <textarea class="solution-code-input" id="solution-input"
                                  spellcheck="false"
                                  placeholder="// Format: state, read -> write, move, newState\n// Example:\n// q0, . -> |, R, q1\n// q1, . -> ., L, qH"></textarea>
                    </div>`;

            case 'expression':
                return `
                    <div class="solution-editor-inner">
                        <label class="solution-editor-label">Combinator Expression</label>
                        <input type="text" class="solution-expression-input" id="solution-input"
                               placeholder="e.g. S K K x" autocomplete="off">
                    </div>`;

            case 'reduction':
                return `
                    <div class="solution-editor-inner">
                        <label class="solution-editor-label">Step-by-step Reduction</label>
                        <textarea class="solution-reduction-input" id="solution-input"
                                  placeholder="Show each reduction step on a new line..."></textarea>
                    </div>`;

            case 'multiple_choice':
                const options = problem.options || [];
                let html = '<div class="solution-choices" id="solution-choices">';
                options.forEach((opt, i) => {
                    const label = typeof opt === 'object' ? (opt.label || opt.text || opt.value) : opt;
                    const value = typeof opt === 'object' ? (opt.value !== undefined ? opt.value : label) : opt;
                    html += `
                        <label class="solution-choice" data-value="${this._escapeHtml(String(value))}">
                            <input type="radio" name="solution-choice" value="${this._escapeHtml(String(value))}">
                            <span>${this._escapeHtml(String(label))}</span>
                        </label>`;
                });
                html += '</div>';
                return html;

            default:
                return `
                    <div class="solution-editor-inner">
                        <label class="solution-editor-label">Your Answer</label>
                        <input type="text" class="solution-text-input" id="solution-input"
                               placeholder="Type your answer..." autocomplete="off">
                    </div>`;
        }
    }

    /** Set up the editor for a given problem */
    _setupEditorForProblem(problem) {
        const editorBody = document.getElementById('editor-body');
        if (!editorBody) return;

        const type = problem.type || 'text';
        editorBody.innerHTML = this._getEditorForType(type, problem);

        // Bind multiple choice click handlers
        if (type === 'multiple_choice') {
            const choices = editorBody.querySelectorAll('.solution-choice');
            choices.forEach(choice => {
                choice.addEventListener('click', () => {
                    choices.forEach(c => c.classList.remove('selected'));
                    choice.classList.add('selected');
                    const radio = choice.querySelector('input[type="radio"]');
                    if (radio) radio.checked = true;
                });
            });
        }
    }

    /** Extract user input from the current editor */
    _getUserInput(type) {
        if (type === 'multiple_choice') {
            const checked = document.querySelector('#solution-choices input[type="radio"]:checked');
            if (!checked) return null;
            return checked.value;
        }
        const input = document.getElementById('solution-input');
        if (!input) return null;
        return input.value.trim();
    }

    /** Setup the hint button click handler */
    _setupHintButton() {
        const hintBtn = document.getElementById('hint-btn');
        if (!hintBtn) return;

        // Clone to remove old listeners
        const newBtn = hintBtn.cloneNode(true);
        hintBtn.parentNode.replaceChild(newBtn, hintBtn);

        newBtn.addEventListener('click', () => {
            if (this._hintRevealed) return;
            this._hintRevealed = true;
            this._hintsUsed = true;

            // Deduct XP (min 0)
            const currentXP = this.state.getTotalXP();
            if (currentXP > 0) {
                const track = this._currentTrack;
                const deduction = Math.min(10, this.state._getProgress(track).xp);
                this.state._getProgress(track).xp -= deduction;
                this.state.save();
                this.updateProgressBar();
                this._showXPGain(-deduction);
            }

            // Show hint text
            const hintRevealed = document.getElementById('hint-text-revealed');
            if (hintRevealed) {
                hintRevealed.textContent = this._currentHintText;
                hintRevealed.style.display = '';
            }

            // Disable hint button
            newBtn.style.display = 'none';

            this._log(`Hint used (-10 XP): ${this._currentHintText.substring(0, 80)}...`, 'hint');
        });
    }

    /** The old startChallenge - redirects to new system */
    startChallenge(challenge) {
        // Compatibility: if called with old challenge object, treat as first problem
        if (challenge) {
            const problems = this._getProblems();
            if (problems.length > 0) {
                this._renderProblem(problems[this._currentProblemIdx || 0], this._currentProblemIdx || 0);
            }
        }
    }

    checkAnswer(answer, challenge) {
        // New problem-based flow
        const problems = this._getProblems();
        const problem = problems[this._currentProblemIdx];
        if (!problem) return false;

        // Get user input if not passed
        if (answer === undefined || answer === null) {
            answer = this._getUserInput(problem.type || 'text');
        }

        if (answer === null || answer === '') {
            this.showNotification('Please enter an answer before submitting.', 'warn');
            return false;
        }

        // Validate
        let correct = false;
        let feedback = '';

        if (problem.validator && typeof problem.validator === 'function') {
            const result = problem.validator(answer);
            if (typeof result === 'object' && result !== null) {
                correct = result.correct;
                feedback = result.feedback || '';
            } else {
                correct = !!result;
                feedback = correct ? 'Correct!' : 'Not quite right. Try again!';
            }
        } else if (problem.answer !== undefined && problem.answer !== '') {
            // Simple string comparison (case-insensitive, trimmed)
            const expected = String(problem.answer).trim().toLowerCase();
            const given = String(answer).trim().toLowerCase();
            correct = given === expected;
            feedback = correct ? 'Correct!' : `Not quite. Expected: ${problem.answer}`;
        } else {
            // No validator and no answer defined - accept anything (fallback)
            correct = true;
            feedback = 'Answer accepted.';
        }

        // Show feedback in center column
        this._showSubmissionFeedback(correct, feedback);

        if (correct) {
            // Mark problem as solved
            if (!this._solvedProblems) this._solvedProblems = [];
            if (!this._solvedProblems.includes(this._currentProblemIdx)) {
                this._solvedProblems.push(this._currentProblemIdx);
            }

            // Update step indicators
            this._updateProblemSteps(this._currentProblemIdx, problems.length);

            // Disable submit, show next button
            const submitBtn = document.getElementById('btn-submit');
            if (submitBtn) submitBtn.disabled = true;

            const nextArea = document.getElementById('next-problem-area');
            const nextBtn = document.getElementById('btn-next-problem');
            if (nextArea && nextBtn) {
                if (this._currentProblemIdx < problems.length - 1) {
                    nextBtn.textContent = 'Next Problem';
                } else {
                    nextBtn.textContent = 'Complete Level';
                }
                nextArea.style.display = '';
            }

            // Particle burst for correct
            this.particles.burst(window.innerWidth / 2, window.innerHeight / 2, '#00ff88', 20);

            // Check hint-based achievement
            if (this._hintsUsed) {
                this._checkAchievement('persistent');
            }

            this._log(`Problem ${this._currentProblemIdx + 1} solved!`, 'success');
        } else {
            this._log(`Wrong answer. ${feedback}`, 'error');
        }

        return correct;
    }

    /** Show feedback in the center column feedback area */
    _showSubmissionFeedback(correct, text) {
        const feedbackEl = document.getElementById('submission-feedback');
        if (!feedbackEl) return;

        feedbackEl.className = `submission-feedback ${correct ? 'correct' : 'incorrect'}`;
        feedbackEl.innerHTML = `
            <span class="feedback-icon">${correct ? '\u2713' : '\u2717'}</span>
            <div class="feedback-text">
                <strong>${correct ? 'Correct!' : 'Incorrect'}</strong>
                ${text || ''}
            </div>
        `;
        feedbackEl.style.display = '';

        // Scroll to feedback
        feedbackEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    showHint(index) {
        // Redirect to the new hint button handler
        const hintBtn = document.getElementById('hint-btn');
        if (hintBtn) hintBtn.click();
    }

    nextChallenge() {
        // Called by the "Next Problem" button
        const problems = this._getProblems();

        const nextIdx = this._currentProblemIdx + 1;
        if (nextIdx < problems.length) {
            this._renderProblem(problems[nextIdx], nextIdx);
        } else {
            this.completeLevel();
        }
    }

    completeLevel() {
        if (!this._currentTrack || !this._currentLevelId) return;

        const problems = this._getProblems();

        // Verify all problems solved
        if (problems.length > 0 && (!this._solvedProblems || this._solvedProblems.length < problems.length)) {
            this.showNotification('You must solve all problems to complete this level!', 'warn');
            return;
        }

        const track   = this._currentTrack;
        const levelId = this._currentLevelId;

        // Calculate XP
        const baseXP = 100;
        const bonusXP = this._hintsUsed ? 0 : 50;
        const timeBonus = this._calculateTimeBonus();
        const totalXP = baseXP + bonusXP + timeBonus;

        // Update state
        this.state.addXP(track, totalXP);
        this.state.completeLevel(track, levelId);
        this.updateProgressBar();

        // Show completion
        this.showLevelComplete(track, levelId, totalXP);

        // Check achievements
        this._checkLevelAchievements(track, levelId);

        this._log(`Level ${levelId} complete! +${totalXP} XP`, 'success');
    }

    _getCurrentChallenge() {
        const problems = this._getProblems();
        return problems[this._currentProblemIdx] || null;
    }

    _calculateTimeBonus() {
        if (!this._levelStartTime) return 0;
        const elapsed = (Date.now() - this._levelStartTime) / 1000;
        if (elapsed < 60)  return 50;   // Speed demon territory
        if (elapsed < 120) return 25;
        return 0;
    }

    // ======================== CELEBRATION EFFECTS ========================

    showLevelComplete(track, level, xp) {
        const modal = document.getElementById('level-complete-modal');
        if (!modal) return;

        // Fill in modal data
        const xpEl  = document.getElementById('modal-xp');
        const msgEl = document.getElementById('modal-message');
        if (xpEl)  xpEl.textContent = xp || 100;
        if (msgEl) {
            const levelData = this._getLevelData(track, level);
            const levelName = levelData ? (levelData.name || levelData.title || `Level ${level}`) : `Level ${level}`;
            msgEl.textContent = `You've mastered "${levelName}" on the ${track === 'turing' ? 'Turing' : 'Combinatory'} track!`;
        }

        // Stars based on performance
        const stars = modal.querySelectorAll('.star');
        const starCount = this._hintsUsed ? 2 : 3;
        stars.forEach((s, i) => {
            s.classList.toggle('filled', i < starCount);
        });

        // Show modal with animation
        modal.style.display = 'flex';
        modal.style.opacity = '0';
        requestAnimationFrame(() => {
            modal.style.transition = 'opacity 0.4s ease';
            modal.style.opacity = '1';
        });

        // Confetti!
        this.particles.confetti();

        // Unlock next level in skill tree
        const nextLevel = level + 1;
        if (nextLevel <= 8) {
            setTimeout(() => this.skillTree.animateUnlock(track, nextLevel), 600);
        }
    }

    showAchievement(achievement) {
        if (!achievement) return;

        // Create achievement toast
        const toast = document.createElement('div');
        toast.className = 'achievement-toast';
        toast.innerHTML = `
            <div class="achievement-icon">${achievement.icon}</div>
            <div class="achievement-info">
                <div class="achievement-title">Achievement Unlocked!</div>
                <div class="achievement-name">${achievement.name}</div>
                <div class="achievement-desc">${achievement.desc}</div>
            </div>
        `;
        document.body.appendChild(toast);

        // Animate in
        requestAnimationFrame(() => {
            toast.classList.add('show');
        });

        // Particle burst
        setTimeout(() => {
            const rect = toast.getBoundingClientRect();
            this.particles.burst(rect.left + 30, rect.top + rect.height / 2, '#feca57', 20);
        }, 200);

        // Remove after display
        setTimeout(() => {
            toast.classList.remove('show');
            toast.classList.add('hide');
            setTimeout(() => toast.remove(), 500);
        }, 4000);
    }

    // ======================== ACHIEVEMENT CHECKING ========================

    _checkAchievement(achievementId) {
        const ach = ACHIEVEMENTS.find(a => a.id === achievementId);
        if (!ach) return;
        if (this.state.grantAchievement(achievementId)) {
            this.showAchievement(ach);
        }
    }

    _checkLevelAchievements(track, levelId) {
        // First step
        if (this.state.getCompletedCount('turing') + this.state.getCompletedCount('combinatory') === 1) {
            this._checkAchievement('first_step');
        }

        // Tape master
        if (track === 'turing' && this.state.getCompletedCount('turing') === 8) {
            this._checkAchievement('tape_master');
        }

        // Lambda lord
        if (track === 'combinatory' && this.state.getCompletedCount('combinatory') === 8) {
            this._checkAchievement('lambda_lord');
        }

        // Speed demon
        if (this._levelStartTime && (Date.now() - this._levelStartTime) / 1000 < 60) {
            this._checkAchievement('speed_demon');
        }

        // No hints
        if (!this._hintsUsed) {
            this._checkAchievement('no_hints');
        }

        // Church-Turing
        if (this.state.isLevelCompleted('turing', 8) && this.state.isLevelCompleted('combinatory', 8)) {
            this._checkAchievement('church_turing');
        }

        // Full completion
        if (this.state.getCompletedCount('turing') === 8 && this.state.getCompletedCount('combinatory') === 8) {
            this._checkAchievement('full_completion');
        }
    }

    // ======================== UI UPDATES ========================

    updateProgressBar() {
        const xpEl = document.getElementById('xp-value');
        if (xpEl) xpEl.textContent = this.state.getTotalXP();

        const turingDone = this.state.getCompletedCount('turing');
        const combDone   = this.state.getCompletedCount('combinatory');
        const total      = 16; // 8 per track
        const overallPct = ((turingDone + combDone) / total) * 100;

        const overallFill = document.getElementById('overall-progress-fill');
        const overallPctEl = document.getElementById('overall-pct');
        if (overallFill) overallFill.style.width = `${overallPct}%`;
        if (overallPctEl) overallPctEl.textContent = `${Math.round(overallPct)}%`;
    }

    showNotification(msg, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `notification notification-${type}`;
        toast.textContent = msg;
        document.body.appendChild(toast);

        requestAnimationFrame(() => toast.classList.add('show'));

        setTimeout(() => {
            toast.classList.remove('show');
            toast.classList.add('hide');
            setTimeout(() => toast.remove(), 400);
        }, 3000);
    }

    _showXPGain(amount) {
        const xpEl = document.getElementById('xp-value');
        if (!xpEl) return;

        const floater = document.createElement('span');
        floater.className = 'xp-floater';
        floater.textContent = `+${amount}`;
        xpEl.parentElement.appendChild(floater);

        requestAnimationFrame(() => floater.classList.add('float-up'));
        setTimeout(() => floater.remove(), 1200);
    }

    _updateStatusBar(track, levelId) {
        const trackEl = document.getElementById('status-track');
        const levelEl = document.getElementById('status-level');
        const stateEl = document.getElementById('status-machine-state');

        if (trackEl) trackEl.textContent = track ? (track === 'turing' ? 'Turing' : 'Combinatory') : '--';
        if (levelEl) {
            if (levelId) {
                const data = this._getLevelData(track, levelId);
                const name = data ? (data.name || data.title || '') : '';
                levelEl.textContent = `${levelId}${name ? ' \u2014 ' + name : ''}`;
            } else {
                levelEl.textContent = '--';
            }
        }
        if (stateEl) stateEl.textContent = 'IDLE';
    }

    _log(message, type = 'info') {
        const terminal = document.getElementById('terminal-output');
        if (!terminal) return;

        const line = document.createElement('div');
        line.className = `terminal-line ${type}`;
        line.textContent = message;
        terminal.appendChild(line);
        terminal.scrollTop = terminal.scrollHeight;
    }

    _setupHintToggle() {
        // Legacy - now handled by _setupHintButton
    }

    // ======================== TURING MACHINE INTEGRATION ========================

    _initTuringMachine(level) {
        if (typeof TuringMachine === 'undefined') return;

        const config = level ? (level.machineConfig || level.machine || {}) : {};
        try {
            const rules = config.rules || [];
            const tape = config.tape || config.initialTape || '......';
            const state = config.initialState || config.state || 'q0';
            const head = config.headPosition !== undefined ? config.headPosition : 0;
            this._turingMachine = new TuringMachine(rules, tape, state, head);
        } catch (_) {
            this._turingMachine = null;
        }

        if (typeof TapeVisualizer !== 'undefined') {
            const tapeEl = document.getElementById('tape');
            if (tapeEl) {
                try {
                    this._tapeVisualizer = new TapeVisualizer(tapeEl, this._turingMachine);
                } catch (_) {
                    this._tapeVisualizer = null;
                }
            }
        }

        if (typeof RuleEditor !== 'undefined') {
            const editorEl = document.getElementById('solution-input') || document.getElementById('code-input');
            if (editorEl) {
                try {
                    this._ruleEditor = new RuleEditor(editorEl, this._turingMachine);
                } catch (_) {
                    this._ruleEditor = null;
                }
            }
        }
    }

    _resetTapeDisplay() {
        const tape = document.getElementById('tape');
        if (!tape) return;

        const cells = tape.querySelectorAll('.tape-cell');
        cells.forEach(cell => {
            const sym = cell.querySelector('.cell-symbol');
            if (sym) sym.textContent = '.';
            cell.classList.remove('active', 'current', 'highlight');
        });

        // Mark center cell as active
        const center = Math.floor(cells.length / 2);
        if (cells[center]) cells[center].classList.add('active');

        const stateEl = document.getElementById('head-state');
        if (stateEl) stateEl.textContent = 'q0';

        const stepsEl = document.getElementById('status-steps');
        if (stepsEl) stepsEl.textContent = '0';

        const machineStateEl = document.getElementById('status-machine-state');
        if (machineStateEl) machineStateEl.textContent = 'IDLE';
    }

    _turingStep() {
        if (!this._turingMachine) {
            // Fallback: simulate a simple step for demo
            this._simulateStep();
            return;
        }
        try {
            const result = this._turingMachine.step();
            this._updateTapeVisual();
            this._updateStepCount();
            if (result && result.halted) {
                this._log('Machine halted.', 'success');
                const stateEl = document.getElementById('status-machine-state');
                if (stateEl) stateEl.textContent = 'HALTED';
            }
        } catch (err) {
            this._log(`Error: ${err.message}`, 'error');
        }
    }

    _turingPlay() {
        if (this._playInterval) return;
        const speedSlider = document.getElementById('speed-slider');
        const speed = speedSlider ? (11 - Number(speedSlider.value)) * 100 : 500;

        const stateEl = document.getElementById('status-machine-state');
        if (stateEl) stateEl.textContent = 'RUNNING';

        this._playInterval = setInterval(() => {
            if (this._turingMachine) {
                try {
                    const result = this._turingMachine.step();
                    this._updateTapeVisual();
                    this._updateStepCount();
                    if (result && result.halted) {
                        this._turingPause();
                        this._log('Machine halted.', 'success');
                        if (stateEl) stateEl.textContent = 'HALTED';
                    }
                } catch (err) {
                    this._turingPause();
                    this._log(`Error: ${err.message}`, 'error');
                }
            } else {
                this._simulateStep();
            }
        }, speed);
    }

    _turingPause() {
        if (this._playInterval) {
            clearInterval(this._playInterval);
            this._playInterval = null;
        }
        const stateEl = document.getElementById('status-machine-state');
        if (stateEl) stateEl.textContent = 'PAUSED';
    }

    _turingReset() {
        this._turingPause();
        if (this._turingMachine && typeof this._turingMachine.reset === 'function') {
            this._turingMachine.reset();
        }
        this._resetTapeDisplay();
        this._stepCount = 0;
        const stepsEl = document.getElementById('status-steps');
        if (stepsEl) stepsEl.textContent = '0';
        this._log('Machine reset.', 'info');
    }

    _updateTapeVisual() {
        if (this._tapeVisualizer && typeof this._tapeVisualizer.render === 'function' && this._turingMachine) {
            const tm = this._turingMachine;
            this._tapeVisualizer.render(tm.tape, tm.headPos, tm.state);
            return;
        }

        // Fallback: update from TuringMachine state
        if (!this._turingMachine) return;
        const tape = document.getElementById('tape');
        const stateEl = document.getElementById('head-state');
        if (!tape) return;

        const cells = tape.querySelectorAll('.tape-cell');
        const tm = this._turingMachine;
        const headPos = tm.headPos !== undefined ? tm.headPos : 0;
        const tapeData = tm.tape || [];
        const half = Math.floor(cells.length / 2);

        cells.forEach((cell, i) => {
            const pos = headPos - half + i;
            const sym = cell.querySelector('.cell-symbol');
            const idx = cell.querySelector('.cell-index');
            if (sym) sym.textContent = (pos >= 0 && pos < tapeData.length) ? tapeData[pos] : '.';
            if (idx) idx.textContent = pos;
            cell.classList.toggle('active', pos === headPos);
        });

        if (stateEl) stateEl.textContent = tm.state || 'q0';
    }

    _updateStepCount() {
        this._stepCount = (this._stepCount || 0) + 1;
        const stepsEl = document.getElementById('status-steps');
        if (stepsEl) stepsEl.textContent = this._stepCount;
    }

    _simulateStep() {
        // Simple demo when TuringMachine class isn't available
        this._updateStepCount();
        const tape = document.getElementById('tape');
        if (!tape) return;
        const cells = tape.querySelectorAll('.tape-cell');
        const activeIdx = Array.from(cells).findIndex(c => c.classList.contains('active'));
        if (activeIdx < 0) return;

        cells[activeIdx].classList.remove('active');
        const nextIdx = Math.min(activeIdx + 1, cells.length - 1);
        cells[nextIdx].classList.add('active');
    }

    // ======================== COMBINATOR INTEGRATION ========================

    _initCombWorkspace(level) {
        if (typeof CombinatorWorkspace !== 'undefined') {
            const wsEl = document.getElementById('expression-tree');
            if (wsEl) {
                try {
                    this._combWorkspace = new CombinatorWorkspace(wsEl);
                } catch (_) {
                    this._combWorkspace = null;
                }
            }
        }

        if (typeof CombReducer !== 'undefined') {
            try {
                this._combReducer = new CombReducer();
            } catch (_) {
                this._combReducer = null;
            }
        }

        // Reset reduction history
        const history = document.getElementById('reduction-history');
        if (history) history.innerHTML = '';
    }

    _combReduce() {
        if (this._combReducer && this._combWorkspace) {
            try {
                const expr = this._combWorkspace.getExpression();
                if (!expr) { this._log('No expression to reduce.', 'warn'); return; }
                const result = this._combReducer.step(expr);
                if (result.changed) {
                    this._combWorkspace.setExpression(result.expr);
                    this._addReductionStep(result.expr);
                    this._log(`Reduced (${result.rule}): ${result.expr}`, 'info');
                } else {
                    this._log('Expression is in normal form.', 'info');
                }
            } catch (err) {
                this._log(`Reduction error: ${err.message}`, 'error');
            }
            return;
        }

        // Fallback for demo
        const history = document.getElementById('reduction-history');
        const exprTree = document.getElementById('expression-tree');
        if (!history || !exprTree) return;

        const current = exprTree.textContent.trim();
        this._log(`Current expression: ${current}`, 'info');
        this.showNotification('Combinatory logic module loading...', 'info');
    }

    _combReduceAll() {
        if (this._combReducer && this._combWorkspace) {
            try {
                const expr = this._combWorkspace.getExpression();
                if (!expr) { this._log('No expression to reduce.', 'warn'); return; }
                const history = this._combReducer.reduce(expr, 100);
                const final = history[history.length - 1].expr;
                this._combWorkspace.setExpression(final);
                this._addReductionStep(final);
                this._log(`Fully reduced (${history.length - 1} steps): ${final}`, 'success');
            } catch (err) {
                this._log(`Reduction error: ${err.message}`, 'error');
            }
            return;
        }
        this.showNotification('Combinatory logic module loading...', 'info');
    }

    _combClear() {
        const history = document.getElementById('reduction-history');
        if (history) history.innerHTML = '';
        if (this._combWorkspace) {
            this._combWorkspace.currentExpr = null;
            this._combWorkspace.container.innerHTML = '';
        }
        this._log('Workspace cleared.', 'info');
    }

    _addReductionStep(expr) {
        const history = document.getElementById('reduction-history');
        if (!history) return;
        const stepNum = history.children.length;
        const step = document.createElement('div');
        step.className = 'reduction-step';
        step.innerHTML = `<span class="step-num">#${stepNum}</span><span class="step-expr">${expr}</span>`;
        history.appendChild(step);
        history.scrollTop = history.scrollHeight;
    }

    // ======================== CODE VALIDATION & SUBMISSION ========================

    _validateCode() {
        const codeInput = document.getElementById('solution-input') || document.getElementById('code-input');
        if (!codeInput) return;

        const code = codeInput.value.trim();
        if (!code) {
            this.showNotification('Editor is empty. Write your solution first.', 'warn');
            return;
        }

        // Parse rules (format: state, read -> write, move, newState)
        const lines = code.split('\n').filter(l => l.trim() && !l.trim().startsWith('//'));
        let valid = true;
        const errors = [];

        lines.forEach((line, i) => {
            const trimmed = line.trim();
            // Allow comment lines
            if (trimmed.startsWith('//') || trimmed === '') return;

            const rulePattern = /^\s*(\w+)\s*,\s*(.)\s*->\s*(.)\s*,\s*([LRN])\s*,\s*(\w+)\s*$/i;
            if (!rulePattern.test(trimmed)) {
                valid = false;
                errors.push(`Line ${i + 1}: Invalid rule format "${trimmed}"`);
            }
        });

        if (valid && lines.length > 0) {
            this.showNotification('Rules validated successfully!', 'success');
            this._log('Validation passed.', 'success');
        } else if (lines.length === 0) {
            this.showNotification('No rules found.', 'warn');
        } else {
            errors.forEach(err => this._log(err, 'error'));
            this.showNotification(`Validation failed: ${errors.length} error(s).`, 'error');
        }

        return valid;
    }

    _submitSolution() {
        // Use the new problem-based system
        const problems = this._getProblems();
        const problem = problems[this._currentProblemIdx];
        if (!problem) {
            this.showNotification('No problem loaded.', 'warn');
            return;
        }

        const type = problem.type || 'text';
        const userInput = this._getUserInput(type);

        this.checkAnswer(userInput, null);
    }

    // ======================== PLACEHOLDER LEVELS ========================

    _showPlaceholderLevel(track) {
        // Generate placeholder problems for levels that don't have real problem data yet
        const turingPlaceholders = {
            1: [
                { question: 'What symbol represents a blank cell on a Turing Machine tape?', type: 'text', theory: 'A Turing Machine operates on an infinite tape divided into cells. Each cell holds exactly one symbol: either "." (blank) or "|" (mark).', hint: 'It looks like a period or dot.', answer: '.', validator: (v) => ({ correct: v === '.', feedback: v === '.' ? 'Correct! The dot "." represents a blank cell.' : 'Not quite. The blank symbol is "." (a dot).' }) },
                { question: 'What symbol represents a mark on the tape?', type: 'text', theory: 'Marks are used to represent data. A number N is written as N consecutive marks.', hint: 'It looks like a vertical bar.', answer: '|', validator: (v) => ({ correct: v === '|', feedback: v === '|' ? 'Correct! The bar "|" is a mark.' : 'Not quite. The mark symbol is "|" (a vertical bar).' }) },
                { question: 'How is the number 3 represented in unary on the tape?', type: 'text', theory: 'In unary representation, a positive integer N is encoded as N consecutive "|" symbols.', hint: 'Three marks in a row.', answer: '|||', validator: (v) => ({ correct: v && v.replace(/\s/g,'') === '|||', feedback: v && v.replace(/\s/g,'') === '|||' ? 'Correct! Three marks: |||' : 'Not quite. The number 3 in unary is ||| (three bars).' }) },
            ],
            2: [
                { question: 'In the rule "q0, . -> |, R, q1", what does R mean?', type: 'text', theory: 'Each rule says: "If in state X reading symbol Y, write Z, move direction D, go to state W." Directions are L (left), R (right), N (stay).', hint: 'It tells the head which way to move.', answer: 'right', validator: (v) => ({ correct: v && v.toLowerCase().includes('right'), feedback: v && v.toLowerCase().includes('right') ? 'Correct! R means move the head right.' : 'R means "move right". Try typing "right".' }) },
                { question: 'What happens when no rule matches the current state and symbol?', type: 'text', theory: 'A Turing Machine uses a lookup table of rules. At each step, it finds the rule matching the current state and the symbol under the head.', hint: 'The machine stops executing.', answer: 'halt', validator: (v) => ({ correct: v && (v.toLowerCase().includes('halt') || v.toLowerCase().includes('stop')), feedback: v && (v.toLowerCase().includes('halt') || v.toLowerCase().includes('stop')) ? 'Correct! The machine halts when no matching rule is found.' : 'When no rule matches, the machine halts (stops).' }) },
                { question: 'In "q0, | -> |, R, q1", does the tape content change?', type: 'text', theory: 'A rule reads a symbol and writes a symbol. It can write the same symbol back, effectively a "no-op" on the tape content.', hint: 'Compare what is read vs what is written.', answer: 'no', validator: (v) => ({ correct: v && v.toLowerCase().includes('no'), feedback: v && v.toLowerCase().includes('no') ? 'Correct! Reading | and writing | means the tape stays the same.' : 'The rule reads | and writes | - the tape does not change.' }) },
            ],
        };

        const combPlaceholders = {
            1: [
                { question: 'What does I x reduce to?', type: 'text', theory: 'The I combinator is the identity function. It simply returns its argument unchanged.', hint: 'Identity means "return as-is".', answer: 'x', validator: (v) => ({ correct: v && v.trim().toLowerCase() === 'x', feedback: v && v.trim().toLowerCase() === 'x' ? 'Correct! I x = x' : 'I is the identity: I x = x. The answer is just x.' }) },
                { question: 'What does K a b reduce to?', type: 'text', theory: 'The K combinator takes two arguments and returns the first, discarding the second.', hint: 'K picks the first argument.', answer: 'a', validator: (v) => ({ correct: v && v.trim().toLowerCase() === 'a', feedback: v && v.trim().toLowerCase() === 'a' ? 'Correct! K a b = a' : 'K returns its first argument: K a b = a.' }) },
                { question: 'What does S K K x reduce to?', type: 'text', theory: 'S x y z = xz(yz). So S K K x = Kx(Kx) = x. This proves S K K behaves like I!', hint: 'Apply S first: S K K x = K x (K x). Then K picks its first argument.', answer: 'x', validator: (v) => ({ correct: v && v.trim().toLowerCase() === 'x', feedback: v && v.trim().toLowerCase() === 'x' ? 'Correct! S K K x = K x (K x) = x. So S K K = I!' : 'S K K x = K x (K x) = x. The S K K combination equals the identity!' }) },
            ],
        };

        const placeholders = track === 'turing' ? turingPlaceholders : combPlaceholders;
        const problems = placeholders[this._currentLevelId];

        if (problems) {
            // Temporarily inject placeholder problems
            if (!this._currentLevel) {
                this._currentLevel = { name: `Level ${this._currentLevelId}`, id: this._currentLevelId };
            }
            this._currentLevel.problems = problems;
            this._currentProblemIdx = 0;
            this._solvedProblems = [];
            this._renderProblem(problems[0], 0);
        } else {
            // For levels without placeholders, show a minimal message in the problem area
            const theoryEl = document.getElementById('problem-theory');
            const questionEl = document.getElementById('problem-question');
            if (theoryEl) theoryEl.textContent = 'This level is being prepared. Check back soon!';
            if (questionEl) questionEl.textContent = 'Level content coming soon.';

            const editorBody = document.getElementById('editor-body');
            if (editorBody) {
                editorBody.innerHTML = '<div class="editor-placeholder"><p>Level content is being prepared.</p></div>';
            }
        }
    }

    // ======================== ONBOARDING TUTORIAL ========================

    _startOnboardingTutorial() {
        this._tutorialStep = 0;
        this._tutorialSteps = [
            {
                title: 'Welcome!',
                body: '<p>Welcome to <strong>Turing & Lambda</strong>! This game teaches you the foundations of computation through two parallel tracks.</p><p>Let\'s take a quick tour of the game.</p>',
                target: null, // no spotlight, center card
            },
            {
                title: 'The Skill Tree',
                body: '<p>This is your <strong>skill tree</strong>. You have two paths: the Turing Machine track (left) and the Combinatory Logic track (right).</p><p>Complete levels to unlock the next one.</p>',
                target: '.tracks-container',
            },
            {
                title: 'Turing Track',
                body: '<p>In the <strong>Turing track</strong>, you\'ll learn how simple machines with a tape can compute anything.</p><p>You\'ll build machines that add, copy, and multiply numbers.</p>',
                target: '.turing-track',
            },
            {
                title: 'Combinatory Logic Track',
                body: '<p>In the <strong>Combinatory Logic track</strong>, you\'ll discover how everything computable can be built from just two simple combinators: <strong>S</strong> and <strong>K</strong>.</p>',
                target: '.combinatory-track',
            },
            {
                title: 'Level Types',
                body: '<ul class="tutorial-types-list"><li><strong>Tutorial:</strong> Step-by-step guided learning</li><li><strong>Predict:</strong> Predict what happens next</li><li><strong>Build:</strong> Construct your own machine/expression</li><li><strong>Debug:</strong> Find and fix bugs</li><li><strong>Reduce:</strong> Simplify expressions step by step</li></ul>',
                target: null,
            },
            {
                title: 'The Tape (Turing Basics)',
                body: '<p>In Turing machines, data lives on an <strong>infinite tape</strong>. Each cell holds either a dot (<code>.</code>) for blank or a bar (<code>|</code>) for a mark.</p><p>The number 3 looks like:</p><div class="tutorial-mini-tape"><div class="mini-cell">.</div><div class="mini-cell mark">|</div><div class="mini-cell mark">|</div><div class="mini-cell mark">|</div><div class="mini-cell">.</div></div>',
                target: null,
            },
            {
                title: 'Combinators (SKI Basics)',
                body: '<p><strong>S</strong>, <strong>K</strong>, and <strong>I</strong> are simple rules:</p><div class="tutorial-combinator-demo"><span class="comb-rule"><strong>I</strong> x = x</span><span class="comb-rule"><strong>K</strong> x y = x</span><span class="comb-rule"><strong>S</strong> x y z = xz(yz)</span></div><p>Identity, pick first, distribute and apply.</p>',
                target: null,
            },
            {
                title: 'XP & Progress',
                body: '<p>Complete challenges to earn <strong>XP</strong>. Unlock <strong>achievements</strong> for special milestones. Your progress is saved automatically.</p><p>Bonus XP for finishing quickly and without hints!</p>',
                target: '.nav-right',
            },
            {
                title: 'How to Play',
                body: '<p>Click any <strong>unlocked level</strong> to start. Use <strong>hints</strong> if you\'re stuck. Press <kbd>Esc</kbd> to return to the skill tree anytime.</p><p>Press <kbd>?</kbd> to open the help panel at any time.</p><p><strong>Good luck!</strong></p>',
                target: null,
            },
        ];

        const overlay = document.getElementById('tutorial-overlay');
        if (overlay) overlay.style.display = '';
        this._renderOnboardingStep();
    }

    _renderOnboardingStep() {
        const step = this._tutorialSteps[this._tutorialStep];
        if (!step) return;

        const total = this._tutorialSteps.length;
        const progressEl = document.getElementById('tutorial-progress');
        const bodyEl = document.getElementById('tutorial-card-body');
        const backBtn = document.getElementById('tutorial-back-btn');
        const nextBtn = document.getElementById('tutorial-next-btn');
        const dotsEl = document.getElementById('tutorial-dots');
        const spotlight = document.getElementById('tutorial-spotlight');
        const card = document.getElementById('tutorial-card');

        // Progress text
        if (progressEl) progressEl.textContent = `Step ${this._tutorialStep + 1} / ${total}`;

        // Body content
        if (bodyEl) {
            bodyEl.innerHTML = `<h3>${step.title}</h3>${step.body}`;
        }

        // Back button
        if (backBtn) backBtn.style.display = this._tutorialStep > 0 ? '' : 'none';

        // Next button text
        if (nextBtn) nextBtn.textContent = this._tutorialStep < total - 1 ? 'Next' : 'Start Playing!';

        // Dots
        if (dotsEl) {
            dotsEl.innerHTML = '';
            for (let i = 0; i < total; i++) {
                const dot = document.createElement('span');
                dot.className = 'tutorial-dot';
                if (i === this._tutorialStep) dot.classList.add('active');
                else if (i < this._tutorialStep) dot.classList.add('completed');
                dotsEl.appendChild(dot);
            }
        }

        // Spotlight
        if (step.target) {
            const targetEl = document.querySelector(step.target);
            if (targetEl && spotlight) {
                const rect = targetEl.getBoundingClientRect();
                const pad = 8;
                spotlight.style.display = '';
                spotlight.style.top = (rect.top - pad) + 'px';
                spotlight.style.left = (rect.left - pad) + 'px';
                spotlight.style.width = (rect.width + pad * 2) + 'px';
                spotlight.style.height = (rect.height + pad * 2) + 'px';
                spotlight.classList.add('active');

                // Position card near the spotlight
                if (card) {
                    const cardWidth = 440;
                    let cardLeft = rect.right + 20;
                    let cardTop = rect.top;
                    // If it overflows right, put it left of the target
                    if (cardLeft + cardWidth > window.innerWidth - 20) {
                        cardLeft = Math.max(20, rect.left - cardWidth - 20);
                    }
                    // If it overflows bottom
                    if (cardTop + 300 > window.innerHeight) {
                        cardTop = Math.max(20, window.innerHeight - 350);
                    }
                    card.style.top = cardTop + 'px';
                    card.style.left = cardLeft + 'px';
                    card.style.right = 'auto';
                    card.style.transform = 'none';
                }
            }
        } else {
            // No target - hide spotlight, center the card
            if (spotlight) {
                spotlight.style.display = 'none';
                spotlight.classList.remove('active');
            }
            if (card) {
                card.style.top = '50%';
                card.style.left = '50%';
                card.style.right = 'auto';
                card.style.transform = 'translate(-50%, -50%)';
            }
        }
    }

    _endOnboardingTutorial() {
        const overlay = document.getElementById('tutorial-overlay');
        if (overlay) overlay.style.display = 'none';
        this.state.tutorialCompleted = true;
        this.state.save();
    }

    _bindOnboardingControls() {
        const nextBtn = document.getElementById('tutorial-next-btn');
        const backBtn = document.getElementById('tutorial-back-btn');
        const skipBtn = document.getElementById('tutorial-skip-btn');

        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                if (this._tutorialStep < this._tutorialSteps.length - 1) {
                    this._tutorialStep++;
                    this._renderOnboardingStep();
                } else {
                    this._endOnboardingTutorial();
                }
            });
        }

        if (backBtn) {
            backBtn.addEventListener('click', () => {
                if (this._tutorialStep > 0) {
                    this._tutorialStep--;
                    this._renderOnboardingStep();
                }
            });
        }

        if (skipBtn) {
            skipBtn.addEventListener('click', () => {
                this._endOnboardingTutorial();
            });
        }
    }

    // ======================== HELP PANEL ========================

    _bindHelpPanel() {
        // Bind onboarding controls too (they exist in DOM)
        this._bindOnboardingControls();

        const helpBtn = document.getElementById('help-btn');
        const closeBtn = document.getElementById('help-close-btn');
        const backdrop = document.getElementById('help-backdrop');
        const overlay = document.getElementById('help-overlay');

        if (helpBtn) {
            helpBtn.addEventListener('click', () => this._toggleHelpPanel());
        }
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                if (overlay) overlay.style.display = 'none';
            });
        }
        if (backdrop) {
            backdrop.addEventListener('click', () => {
                if (overlay) overlay.style.display = 'none';
            });
        }

        // Accordion toggles
        document.querySelectorAll('.help-section-toggle').forEach(toggle => {
            toggle.addEventListener('click', () => {
                const section = toggle.dataset.helpSection;
                const content = document.getElementById('help-' + section);
                const wasActive = toggle.classList.contains('active');

                // Close all sections
                document.querySelectorAll('.help-section-toggle').forEach(t => t.classList.remove('active'));
                document.querySelectorAll('.help-section-content').forEach(c => c.classList.remove('active'));

                // Open this one if it was closed
                if (!wasActive && content) {
                    toggle.classList.add('active');
                    content.classList.add('active');
                }
            });
        });
    }

    _toggleHelpPanel() {
        const overlay = document.getElementById('help-overlay');
        if (!overlay) return;
        if (overlay.style.display === 'none') {
            overlay.style.display = '';
        } else {
            overlay.style.display = 'none';
        }
    }

    // ======================== LEVEL INTRO CARD ========================

    _bindLevelIntro() {
        const goBtn = document.getElementById('level-intro-go-btn');
        const backdrop = document.getElementById('level-intro-backdrop');

        if (goBtn) {
            goBtn.addEventListener('click', () => {
                const overlay = document.getElementById('level-intro-overlay');
                if (overlay) overlay.style.display = 'none';
                if (this._levelIntroCb) {
                    this._levelIntroCb();
                    this._levelIntroCb = null;
                }
            });
        }

        if (backdrop) {
            backdrop.addEventListener('click', () => {
                const overlay = document.getElementById('level-intro-overlay');
                if (overlay) overlay.style.display = 'none';
                if (this._levelIntroCb) {
                    this._levelIntroCb();
                    this._levelIntroCb = null;
                }
            });
        }
    }

    _showLevelIntro(track, levelId, levelData, onDismiss) {
        const overlay = document.getElementById('level-intro-overlay');
        if (!overlay) {
            if (onDismiss) onDismiss();
            return;
        }

        const iconEl = document.getElementById('level-intro-icon');
        const titleEl = document.getElementById('level-intro-title');
        const conceptEl = document.getElementById('level-intro-concept');
        const taskTextEl = document.getElementById('level-intro-task-text');
        const exampleCodeEl = document.getElementById('level-intro-example-code');

        // Level intro data
        const introData = this._getLevelIntroData(track, levelId, levelData);

        if (iconEl) iconEl.textContent = introData.icon;
        if (titleEl) titleEl.textContent = introData.title;
        if (conceptEl) conceptEl.textContent = introData.concept;
        if (taskTextEl) taskTextEl.textContent = introData.task;
        if (exampleCodeEl) exampleCodeEl.textContent = introData.example;

        // Color the intro card border based on track
        const card = document.getElementById('level-intro-card');
        if (card) {
            card.style.borderColor = track === 'turing'
                ? 'var(--accent-turing-dim)' : 'var(--accent-comb-dim)';
        }

        this._levelIntroCb = onDismiss;
        overlay.style.display = '';
    }

    _getLevelIntroData(track, levelId, levelData) {
        const name = levelData
            ? (levelData.name || levelData.title || `Level ${levelId}`)
            : `Level ${levelId}`;

        const turingIntros = {
            1: { icon: '\u{1F4FC}', concept: 'Learn how data is stored on an infinite tape of cells.', task: 'Explore the tape: move the head left and right, and write symbols to cells.', example: 'Tape: . | | | . (the number 3 in unary)' },
            2: { icon: '\u{2699}', concept: 'Understand states, transition rules, and state diagrams.', task: 'Read transition rules and predict state changes.', example: 'q0, . -> |, R, q1' },
            3: { icon: '\u{1F527}', concept: 'Build the successor function (add 1 to a number).', task: 'Write rules that transform ||| into ||||.', example: 'Input: |||   Output: ||||' },
            4: { icon: '\u{2795}', concept: 'Add two unary numbers together.', task: 'Build a machine that merges two groups of marks.', example: 'Input: ||| . ||   Output: |||||' },
            5: { icon: '\u{1F4CB}', concept: 'Duplicate input data on the tape.', task: 'Write rules to copy marks to a new location.', example: 'Input: |||   Output: ||| . |||' },
            6: { icon: '\u{2716}', concept: 'Multiply two numbers using repeated addition.', task: 'Build a machine for multiplication.', example: 'Input: || . |||   Output: ||||||' },
            7: { icon: '\u{1F4BB}', concept: 'A machine that can simulate any other Turing machine.', task: 'Understand universal computation.', example: 'UTM reads machine description + input from tape' },
            8: { icon: '\u{2733}', concept: 'Discover the limits of computation.', task: 'Prove that the halting problem is undecidable.', example: 'If HALT(M,x) exists, we reach a contradiction' },
        };

        const combIntros = {
            1: { icon: '\u03BB', concept: 'Meet the three fundamental combinators: S, K, and I.', task: 'Learn the reduction rules for each combinator.', example: 'I x = x,  K x y = x,  S x y z = xz(yz)' },
            2: { icon: '\u03B2', concept: 'Learn how expressions simplify via reduction.', task: 'Reduce expressions step by step.', example: 'S K K x => K x (K x) => x' },
            3: { icon: '\u{1F7E2}', concept: 'Build TRUE, FALSE, AND, OR from combinators.', task: 'Express boolean logic using S and K.', example: 'TRUE = K,  FALSE = S K' },
            4: { icon: '\u{1F522}', concept: 'Encode numbers as repeated function application.', task: 'Build Church numerals from combinators.', example: '0 = K I,  1 = I,  SUCC n f x = f(n f x)' },
            5: { icon: '\u{2795}', concept: 'Implement addition and multiplication with combinators.', task: 'Build arithmetic operations from S and K.', example: 'ADD m n f x = m f (n f x)' },
            6: { icon: '\u{1F504}', concept: 'The Y combinator enables recursion without self-reference.', task: 'Understand and use the fixed-point combinator.', example: 'Y f = f (Y f)' },
            7: { icon: '\u03BB', concept: 'Connect lambda calculus to combinatory logic.', task: 'Translate lambda terms into combinators.', example: '\u03BBx.x = I,  \u03BBx.\u03BBy.x = K' },
            8: { icon: '\u{1F3C6}', concept: 'Two roads, one destination: computational universality.', task: 'Prove the equivalence of Turing machines and lambda calculus.', example: 'TM = \u03BB-calculus = Combinatory Logic' },
        };

        const intros = track === 'turing' ? turingIntros : combIntros;
        const data = intros[levelId] || { icon: '\u{1F4D6}', concept: 'Explore this level.', task: 'Complete the challenges.', example: '...' };

        return {
            icon: data.icon,
            title: `Level ${levelId}: ${name}`,
            concept: data.concept,
            task: data.task,
            example: data.example,
        };
    }

    // ======================== CLEAR OUTPUT ========================

    _bindClearOutput() {
        const clearBtn = document.getElementById('clear-output');
        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                const terminal = document.getElementById('terminal-output');
                if (terminal) terminal.innerHTML = '';
            });
        }
    }
}

// ========================== INJECT DYNAMIC STYLES ==========================

(function injectGameStyles() {
    const style = document.createElement('style');
    style.textContent = `
        /* Notification toasts */
        .notification {
            position: fixed;
            top: 80px;
            right: 20px;
            padding: 12px 24px;
            border-radius: 8px;
            font-family: 'Inter', sans-serif;
            font-size: 14px;
            font-weight: 500;
            z-index: 9999;
            transform: translateX(120%);
            transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.3s ease;
            opacity: 0;
            max-width: 400px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.3);
        }
        .notification.show { transform: translateX(0); opacity: 1; }
        .notification.hide { transform: translateX(120%); opacity: 0; }
        .notification-info { background: #1a1a2e; color: #48dbfb; border-left: 4px solid #48dbfb; }
        .notification-success { background: #1a2e1a; color: #6bff6b; border-left: 4px solid #6bff6b; }
        .notification-warn { background: #2e2a1a; color: #feca57; border-left: 4px solid #feca57; }
        .notification-error { background: #2e1a1a; color: #ff6b6b; border-left: 4px solid #ff6b6b; }

        /* Achievement toast */
        .achievement-toast {
            position: fixed;
            top: 100px;
            left: 50%;
            transform: translateX(-50%) translateY(-30px);
            display: flex;
            align-items: center;
            gap: 16px;
            padding: 16px 28px;
            background: linear-gradient(135deg, #1a1a2e, #16213e);
            border: 2px solid #feca57;
            border-radius: 12px;
            z-index: 10001;
            opacity: 0;
            transition: transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.4s ease;
            box-shadow: 0 0 30px rgba(254, 202, 87, 0.3), 0 8px 32px rgba(0,0,0,0.4);
        }
        .achievement-toast.show { transform: translateX(-50%) translateY(0); opacity: 1; }
        .achievement-toast.hide { transform: translateX(-50%) translateY(-30px); opacity: 0; }
        .achievement-icon { font-size: 36px; }
        .achievement-title { font-family: 'Orbitron', sans-serif; font-size: 11px; text-transform: uppercase; letter-spacing: 2px; color: #feca57; }
        .achievement-name { font-family: 'Inter', sans-serif; font-size: 18px; font-weight: 700; color: #fff; margin: 2px 0; }
        .achievement-desc { font-family: 'Inter', sans-serif; font-size: 13px; color: #aaa; }

        /* XP floater */
        .xp-floater {
            position: absolute;
            top: -5px;
            right: -10px;
            font-family: 'Orbitron', sans-serif;
            font-size: 14px;
            font-weight: 700;
            color: #feca57;
            pointer-events: none;
            opacity: 1;
            transition: transform 1s ease-out, opacity 1s ease-out;
        }
        .xp-floater.float-up {
            transform: translateY(-40px);
            opacity: 0;
        }

        /* Theory section */
        .theory-section { padding: 8px 0; }
        .theory-title { font-family: 'Orbitron', sans-serif; font-size: 18px; color: #48dbfb; margin-bottom: 12px; }
        .theory-text { color: #ccc; line-height: 1.7; margin-bottom: 10px; }
        .theory-fade-out { animation: fadeSlideOut 0.3s ease forwards; }

        .definition-highlight {
            background: rgba(72, 219, 251, 0.08);
            border-left: 3px solid #48dbfb;
            padding: 12px 16px;
            margin: 12px 0;
            border-radius: 0 8px 8px 0;
        }
        .definition-term { color: #ddd; margin: 6px 0; line-height: 1.6; }
        .definition-term strong { color: #48dbfb; }

        .interactive-example {
            background: rgba(255,255,255,0.04);
            border: 1px solid rgba(255,255,255,0.1);
            border-radius: 8px;
            padding: 12px 16px;
            margin: 12px 0;
            font-family: 'JetBrains Mono', monospace;
        }
        .example-label {
            font-family: 'Orbitron', sans-serif;
            font-size: 10px;
            text-transform: uppercase;
            letter-spacing: 2px;
            color: #888;
            display: block;
            margin-bottom: 6px;
        }

        .got-it-btn { margin-top: 16px; }

        /* Tutorial nav */
        .tutorial-nav { display: flex; gap: 12px; margin-top: 16px; justify-content: flex-end; }
        .tutorial-step-counter {
            font-family: 'Orbitron', sans-serif;
            font-size: 10px;
            text-transform: uppercase;
            letter-spacing: 2px;
            color: #666;
            margin-bottom: 8px;
        }
        .tutorial-text { color: #ccc; line-height: 1.7; min-height: 40px; }

        /* Prediction options */
        .prediction-question { color: #ddd; font-size: 16px; line-height: 1.7; margin-bottom: 16px; }
        .prediction-options { display: flex; flex-direction: column; gap: 8px; }
        .prediction-option {
            background: rgba(255,255,255,0.05);
            border: 2px solid rgba(255,255,255,0.1);
            border-radius: 8px;
            padding: 12px 16px;
            color: #ccc;
            font-family: 'JetBrains Mono', monospace;
            font-size: 14px;
            cursor: pointer;
            transition: all 0.2s ease;
            text-align: left;
        }
        .prediction-option:hover { border-color: #48dbfb; background: rgba(72, 219, 251, 0.08); }
        .prediction-option.selected { border-color: #48dbfb; background: rgba(72, 219, 251, 0.15); color: #fff; }

        /* Challenge result */
        .challenge-result {
            margin-top: 16px;
            padding: 16px;
            border-radius: 8px;
            display: flex;
            align-items: center;
            gap: 12px;
            animation: slideIn 0.3s ease;
        }
        .challenge-result.correct { background: rgba(107, 255, 107, 0.1); border-left: 4px solid #6bff6b; }
        .challenge-result.incorrect { background: rgba(255, 107, 107, 0.1); border-left: 4px solid #ff6b6b; }
        .result-icon { font-size: 28px; font-weight: 700; }
        .challenge-result.correct .result-icon { color: #6bff6b; }
        .challenge-result.incorrect .result-icon { color: #ff6b6b; }
        .result-text { font-weight: 600; font-size: 16px; color: #fff; }
        .result-explanation { color: #aaa; font-size: 13px; margin-top: 4px; }

        /* Build challenge */
        .build-description { color: #ccc; line-height: 1.7; margin-bottom: 12px; }
        .objective-box ul { margin: 8px 0 0 20px; color: #ccc; }
        .objective-box ul li { margin: 4px 0; }
        .objective-box pre {
            background: rgba(0,0,0,0.3);
            padding: 12px;
            border-radius: 6px;
            font-family: 'JetBrains Mono', monospace;
            font-size: 13px;
            color: #ff6b6b;
            overflow-x: auto;
        }

        /* Node animations */
        @keyframes nodeUnlock {
            0% { transform: scale(1); filter: brightness(1); }
            40% { transform: scale(1.15); filter: brightness(1.5); }
            100% { transform: scale(1); filter: brightness(1); }
        }
        @keyframes slideIn {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
        }
        @keyframes fadeSlideOut {
            to { opacity: 0; transform: translateY(-10px); }
        }

        /* Shake animation for locked nodes */
        .level-node.shake {
            animation: shake 0.4s ease;
        }
        @keyframes shake {
            0%, 100% { transform: translateX(0); }
            20% { transform: translateX(-6px); }
            40% { transform: translateX(6px); }
            60% { transform: translateX(-4px); }
            80% { transform: translateX(4px); }
        }

        /* Current level glow */
        .level-node.current .node-body {
            box-shadow: 0 0 20px rgba(72, 219, 251, 0.4), 0 0 40px rgba(72, 219, 251, 0.15);
            animation: pulseGlow 2s ease-in-out infinite;
        }
        @keyframes pulseGlow {
            0%, 100% { box-shadow: 0 0 20px rgba(72, 219, 251, 0.4), 0 0 40px rgba(72, 219, 251, 0.15); }
            50% { box-shadow: 0 0 30px rgba(72, 219, 251, 0.6), 0 0 60px rgba(72, 219, 251, 0.25); }
        }

        /* Track focus highlight (Tab switching) */
        .track.track-focused { outline: 2px solid rgba(72, 219, 251, 0.5); outline-offset: 8px; border-radius: 12px; }

        /* Bridge active state */
        .track-bridge.bridge-active .bridge-label {
            color: #feca57;
            text-shadow: 0 0 20px rgba(254, 202, 87, 0.5);
        }
        .track-bridge.bridge-active .bridge-line {
            background: linear-gradient(to bottom, transparent, #feca57, transparent);
        }

        /* Terminal line types */
        .terminal-line.hint { color: #feca57; }
        .terminal-line.success { color: #6bff6b; }
        .terminal-line.error { color: #ff6b6b; }
        .terminal-line.info { color: #48dbfb; }
    `;
    document.head.appendChild(style);
})();

// ========================== GAME INITIALIZATION ==========================

document.addEventListener('DOMContentLoaded', () => {
    const game = new GameEngine();
    game.init();
    // _bindClearOutput is now called inside _loginPlayer -> _initGame
    window.game = game; // For debugging
});
