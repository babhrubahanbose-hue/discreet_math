// Von Neumann Interactive Educational Game Engine
// Comprehensive game state management and UI rendering

const STORAGE_KEY = 'vonNeumann_gameState';

// ─── State ──────────────────────────────────────────────────────────────────

let gameState = {
  currentLevel: 0,       // 0 = title screen
  currentChallenge: 0,
  xp: 0,
  completedLevels: [],
  completedChallenges: {},
  hintsUsed: {},
  levelProgress: {},
  unlocked: [1],
  achievements: [],
  totalTime: 0,
  startTime: null
};

let levelsData = null;
let timerInterval = null;
let activeLevel = null;
let activeChallengeData = null;

// ─── Persistence ────────────────────────────────────────────────────────────

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
  } catch (e) {
    console.warn('Could not save state:', e);
  }
}

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      gameState = Object.assign(gameState, parsed);
    }
  } catch (e) {
    console.warn('Could not load state:', e);
  }
}

// ─── Boot ────────────────────────────────────────────────────────────────────

async function init() {
  loadState();
  try {
    const resp = await fetch('levels.json');
    levelsData = await resp.json();
  } catch (e) {
    // Inline fallback if fetch fails (e.g. file:// protocol)
    console.error('Could not load levels.json. Make sure to serve from a web server.');
    showError('Could not load game data. Please serve from a web server (e.g. python3 -m http.server).');
    return;
  }

  if (typeof MathJax !== 'undefined') {
    await MathJax.startup.promise;
  }

  renderTitleScreen();
  updateHUD();
}

function showError(msg) {
  document.getElementById('game-root').innerHTML =
    `<div class="error-screen"><h2>⚠ Error</h2><p>${msg}</p></div>`;
}

// ─── HUD ─────────────────────────────────────────────────────────────────────

function updateHUD() {
  const xpEl = document.getElementById('hud-xp');
  const lvlEl = document.getElementById('hud-level');
  const progressEl = document.getElementById('hud-progress');

  if (xpEl) xpEl.textContent = gameState.xp.toLocaleString();
  if (lvlEl) {
    const completed = gameState.completedLevels.length;
    lvlEl.textContent = completed + '/9';
  }
  if (progressEl && levelsData) {
    const pct = Math.round((gameState.completedLevels.length / levelsData.levels.length) * 100);
    progressEl.style.width = pct + '%';
    progressEl.setAttribute('aria-valuenow', pct);
  }
}

// ─── Title Screen ────────────────────────────────────────────────────────────

function renderTitleScreen() {
  const root = document.getElementById('game-root');
  const completed = gameState.completedLevels.length;
  const hasProgress = completed > 0;

  root.innerHTML = `
    <div class="title-screen">
      <div class="title-hero">
        <div class="title-portrait">
          <div class="portrait-placeholder">
            <span class="portrait-initials">JvN</span>
          </div>
        </div>
        <div class="title-text">
          <h1 class="game-title">JOHN VON NEUMANN</h1>
          <h2 class="game-subtitle">The Universal Mind</h2>
          <p class="game-tagline">An Interactive Journey Through the Life and Works of the Greatest Mathematician of the 20th Century</p>
          <div class="title-stats">
            <div class="stat-badge"><span class="stat-label">XP</span><span class="stat-val" id="title-xp">${gameState.xp.toLocaleString()}</span></div>
            <div class="stat-badge"><span class="stat-label">Levels</span><span class="stat-val">${completed}/9</span></div>
            <div class="stat-badge"><span class="stat-label">Rank</span><span class="stat-val">${getRank()}</span></div>
          </div>
        </div>
      </div>

      <div class="title-buttons">
        ${hasProgress
          ? `<button class="btn btn-primary btn-lg" onclick="renderLevelSelect()">▶ Continue Journey</button>
             <button class="btn btn-secondary" onclick="renderLevelSelect()">Level Select</button>
             <button class="btn btn-danger-sm" onclick="confirmReset()">Reset Progress</button>`
          : `<button class="btn btn-primary btn-lg" onclick="startLevel(1)">▶ Begin the Journey</button>
             <button class="btn btn-secondary" onclick="renderLevelSelect()">Level Select</button>`
        }
        <a href="book.html" target="_blank" class="btn btn-book">📖 Open the Book</a>
      </div>

      <div class="level-preview-grid">
        ${levelsData ? levelsData.levels.map(l => renderLevelCard(l)).join('') : ''}
      </div>
    </div>
  `;

  typeset();
}

function getRank() {
  const xp = gameState.xp;
  if (xp < 100) return 'Student';
  if (xp < 300) return 'Scholar';
  if (xp < 600) return 'Analyst';
  if (xp < 1000) return 'Theorist';
  if (xp < 1500) return 'Mathematician';
  return 'Von Neumann';
}

function renderLevelCard(level) {
  const completed = gameState.completedLevels.includes(level.id);
  const unlocked = gameState.unlocked.includes(level.id) || completed;
  const cls = completed ? 'level-card completed' : (unlocked ? 'level-card unlocked' : 'level-card locked');
  const action = unlocked ? `onclick="startLevel(${level.id})"` : '';

  return `
    <div class="${cls}" ${action} style="--level-color: ${level.color}">
      <div class="lc-icon">${level.icon}</div>
      <div class="lc-num">Level ${level.id}</div>
      <div class="lc-title">${level.title}</div>
      <div class="lc-sub">${level.subtitle}</div>
      ${completed ? '<div class="lc-badge">✓ Complete</div>' : ''}
      ${!unlocked ? '<div class="lc-lock">🔒</div>' : ''}
      <div class="lc-xp">+${level.xpReward} XP</div>
    </div>
  `;
}

// ─── Level Select ────────────────────────────────────────────────────────────

function renderLevelSelect() {
  const root = document.getElementById('game-root');
  root.innerHTML = `
    <div class="level-select-screen">
      <div class="screen-header">
        <button class="btn btn-ghost" onclick="renderTitleScreen()">← Back</button>
        <h2>Select a Level</h2>
        <div class="xp-display">XP: ${gameState.xp.toLocaleString()}</div>
      </div>
      <div class="level-select-grid">
        ${levelsData.levels.map(l => renderLevelSelectCard(l)).join('')}
      </div>
    </div>
  `;
}

function renderLevelSelectCard(level) {
  const completed = gameState.completedLevels.includes(level.id);
  const unlocked = gameState.unlocked.includes(level.id) || completed;

  // Count completed challenges for this level
  const done = gameState.completedChallenges[level.id] ? Object.keys(gameState.completedChallenges[level.id]).length : 0;
  const total = level.challenges.length;

  const cls = completed ? 'lsc-card completed' : (unlocked ? 'lsc-card unlocked' : 'lsc-card locked');
  return `
    <div class="${cls}" style="--level-color: ${level.color}" ${unlocked ? `onclick="startLevel(${level.id})"` : ''}>
      <div class="lsc-header">
        <span class="lsc-icon">${level.icon}</span>
        <span class="lsc-num">Level ${level.id}</span>
        ${completed ? '<span class="lsc-done">✓</span>' : ''}
        ${!unlocked ? '<span class="lsc-lock">🔒</span>' : ''}
      </div>
      <div class="lsc-title">${level.title}</div>
      <div class="lsc-sub">${level.subtitle}</div>
      <div class="lsc-progress-wrap">
        <div class="lsc-progress-bar" style="width:${total > 0 ? Math.round((done/total)*100) : 0}%"></div>
      </div>
      <div class="lsc-meta">
        <span>${done}/${total} challenges</span>
        <span>${level.xpReward} XP</span>
      </div>
    </div>
  `;
}

// ─── Level Rendering ─────────────────────────────────────────────────────────

function startLevel(levelId) {
  if (!levelsData) return;
  activeLevel = levelsData.levels.find(l => l.id === levelId);
  if (!activeLevel) return;

  gameState.currentLevel = levelId;
  gameState.currentChallenge = 0;
  gameState.startTime = Date.now();
  saveState();

  renderLevelIntro();
}

function renderLevelIntro() {
  const level = activeLevel;
  const root = document.getElementById('game-root');

  const completed = gameState.completedLevels.includes(level.id);
  const xpEarned = completed ? 'Already earned' : `+${level.xpReward} XP available`;

  root.innerHTML = `
    <div class="level-screen" style="--level-color: ${level.color}">
      <div class="level-nav">
        <button class="btn btn-ghost" onclick="renderLevelSelect()">← Levels</button>
        <div class="level-id-badge" style="background:${level.color}22; color:${level.color}; border:1px solid ${level.color}44">
          ${level.icon} Level ${level.id}
        </div>
        <div class="level-xp-badge">${xpEarned}</div>
      </div>

      <div class="level-intro">
        <h1 class="level-title" style="color:${level.color}">${level.title}</h1>
        <h3 class="level-subtitle">${level.subtitle}</h3>

        <div class="narrative-section">
          <h4 class="section-label">Historical Narrative</h4>
          <div class="narrative-text">${formatNarrative(level.narrative)}</div>
        </div>

        <div class="math-section">
          <h4 class="section-label">${level.mathContent.title}</h4>
          <div class="math-content">${formatMath(level.mathContent.content)}</div>
        </div>

        <div class="challenge-preview">
          <h4 class="section-label">Challenges in This Level</h4>
          <div class="challenge-list-preview">
            ${level.challenges.map((c, i) => `
              <div class="challenge-preview-item ${isChallengeCompleted(level.id, c.id) ? 'done' : ''}">
                <span class="cpi-num">${i+1}</span>
                <span class="cpi-type">${getChallengeTypeLabel(c.type)}</span>
                <span class="cpi-xp">+${c.xp} XP</span>
                ${isChallengeCompleted(level.id, c.id) ? '<span class="cpi-check">✓</span>' : ''}
              </div>
            `).join('')}
          </div>
        </div>

        <div class="level-actions">
          <button class="btn btn-primary btn-lg" onclick="renderChallenges()">
            ${allChallengesDone(level) ? '🔄 Review Challenges' : '⚡ Start Challenges'}
          </button>
          <button class="btn btn-secondary" onclick="renderLevelSelect()">Back to Map</button>
        </div>
      </div>
    </div>
  `;

  typeset();
}

function getChallengeTypeLabel(type) {
  const labels = {
    'mental_math': '🧮 Mental Math',
    'multiple_choice': '📋 Multiple Choice',
    'sequence': '🔢 Sequence',
    'proof': '📝 Proof'
  };
  return labels[type] || type;
}

function formatNarrative(text) {
  // Split into paragraphs, handle bold
  return text.split('\n\n').map(para => {
    const formatted = para.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    return `<p>${formatted}</p>`;
  }).join('');
}

function formatMath(text) {
  // Convert **bold** and newlines for math content block
  const lines = text.split('\n').map(line => {
    return line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  });
  return `<pre class="math-block">${lines.join('\n')}</pre>`;
}

function isChallengeCompleted(levelId, challengeId) {
  return !!(gameState.completedChallenges[levelId] && gameState.completedChallenges[levelId][challengeId]);
}

function allChallengesDone(level) {
  if (!gameState.completedChallenges[level.id]) return false;
  return level.challenges.every(c => gameState.completedChallenges[level.id][c.id]);
}

// ─── Challenges ──────────────────────────────────────────────────────────────

function renderChallenges() {
  const level = activeLevel;
  const root = document.getElementById('game-root');
  gameState.currentChallenge = 0;

  root.innerHTML = `
    <div class="challenge-screen" style="--level-color: ${level.color}">
      <div class="challenge-nav">
        <button class="btn btn-ghost" onclick="renderLevelIntro()">← Back to Narrative</button>
        <div class="challenge-level-info">${level.icon} Level ${level.id}: ${level.title}</div>
        <div id="challenge-counter" class="challenge-counter">Challenge 1/${level.challenges.length}</div>
      </div>

      <div class="challenge-progress-bar-wrap">
        <div class="challenge-progress-bar" id="challenge-progress-bar" style="width:0%"></div>
      </div>

      <div id="challenge-area" class="challenge-area">
        <!-- Challenges rendered here -->
      </div>
    </div>
  `;

  renderChallenge(0);
}

function renderChallenge(idx) {
  const level = activeLevel;
  const challenges = level.challenges;
  if (idx >= challenges.length) {
    renderLevelComplete();
    return;
  }

  activeChallengeData = challenges[idx];
  gameState.currentChallenge = idx;

  const totalDone = challenges.filter((c, i) => i < idx).length;
  const pct = Math.round((idx / challenges.length) * 100);

  document.getElementById('challenge-counter').textContent =
    `Challenge ${idx + 1}/${challenges.length}`;
  document.getElementById('challenge-progress-bar').style.width = pct + '%';

  const alreadyDone = isChallengeCompleted(level.id, activeChallengeData.id);

  const area = document.getElementById('challenge-area');
  area.innerHTML = `
    <div class="challenge-card ${alreadyDone ? 'already-done' : ''}" id="challenge-card">
      <div class="challenge-header">
        <div class="challenge-type-badge">${getChallengeTypeLabel(activeChallengeData.type)}</div>
        <div class="challenge-xp-badge">+${activeChallengeData.xp} XP${alreadyDone ? ' (earned)' : ''}</div>
      </div>

      <div class="challenge-question" id="challenge-question">
        ${activeChallengeData.question}
      </div>

      <div id="challenge-input-area">
        ${renderChallengeInput(activeChallengeData, alreadyDone)}
      </div>

      <div class="challenge-actions">
        ${!alreadyDone ? `
          <button class="btn btn-hint" onclick="showHint('${activeChallengeData.id}')">💡 Hint</button>
          <button class="btn btn-submit" id="submit-btn" onclick="submitChallenge()">Submit Answer</button>
        ` : `
          <button class="btn btn-secondary" onclick="renderChallenge(${idx + 1})">Next Challenge →</button>
        `}
      </div>

      <div id="hint-area" class="hint-area hidden"></div>
      <div id="feedback-area" class="feedback-area hidden"></div>
    </div>

    <div class="challenge-nav-dots">
      ${challenges.map((c, i) => `
        <div class="nav-dot ${i === idx ? 'active' : ''} ${isChallengeCompleted(level.id, c.id) ? 'done' : ''}"
             onclick="renderChallenge(${i})" title="Challenge ${i+1}">
          ${isChallengeCompleted(level.id, c.id) ? '✓' : (i+1)}
        </div>
      `).join('')}
    </div>
  `;

  typeset();
}

function renderChallengeInput(challenge, disabled) {
  if (challenge.type === 'multiple_choice') {
    return `
      <div class="mc-options" id="mc-options">
        ${challenge.options.map((opt, i) => `
          <button class="mc-option ${disabled && challenge.answer === i ? 'correct' : ''}"
                  id="mc-opt-${i}"
                  ${disabled ? 'disabled' : ''}
                  onclick="selectMCOption(${i})"
                  data-idx="${i}">
            <span class="mc-letter">${String.fromCharCode(65+i)}</span>
            <span class="mc-text">${opt}</span>
          </button>
        `).join('')}
      </div>
    `;
  } else if (challenge.type === 'mental_math' || challenge.type === 'sequence') {
    return `
      <div class="text-input-wrap">
        <input type="number"
               id="text-answer"
               class="answer-input"
               placeholder="Enter your answer..."
               ${disabled ? 'disabled' : ''}
               onkeydown="if(event.key==='Enter') submitChallenge()"
               autocomplete="off" />
      </div>
    `;
  }
  return `<p class="unsupported-type">Challenge type: ${challenge.type}</p>`;
}

let selectedMCOption = null;

function selectMCOption(idx) {
  selectedMCOption = idx;
  document.querySelectorAll('.mc-option').forEach((el, i) => {
    el.classList.toggle('selected', i === idx);
  });
}

function showHint(challengeId) {
  const hintArea = document.getElementById('hint-area');
  if (!hintArea) return;

  if (!gameState.hintsUsed[challengeId]) {
    gameState.hintsUsed[challengeId] = true;
    saveState();
  }

  hintArea.classList.remove('hidden');
  hintArea.innerHTML = `
    <div class="hint-box">
      <span class="hint-icon">💡</span>
      <span class="hint-text">${activeChallengeData.hint}</span>
    </div>
  `;
}

function submitChallenge() {
  const challenge = activeChallengeData;
  const level = activeLevel;
  let userAnswer = null;
  let correct = false;

  if (challenge.type === 'multiple_choice') {
    if (selectedMCOption === null) {
      showFeedback('Please select an option first.', 'neutral');
      return;
    }
    userAnswer = selectedMCOption;
    correct = userAnswer === challenge.answer;
  } else if (challenge.type === 'mental_math' || challenge.type === 'sequence') {
    const inputEl = document.getElementById('text-answer');
    if (!inputEl || inputEl.value.trim() === '') {
      showFeedback('Please enter an answer.', 'neutral');
      return;
    }
    userAnswer = parseFloat(inputEl.value.trim());
    correct = Math.abs(userAnswer - challenge.answer) < 0.01;
  }

  // Reveal correct answers
  highlightAnswers(challenge, userAnswer, correct);

  if (correct) {
    // Award XP (only first time)
    if (!isChallengeCompleted(level.id, challenge.id)) {
      gameState.xp += challenge.xp;
      if (!gameState.completedChallenges[level.id]) {
        gameState.completedChallenges[level.id] = {};
      }
      gameState.completedChallenges[level.id][challenge.id] = true;
      saveState();
      updateHUD();
      showFeedback(
        `✓ Correct! +${challenge.xp} XP<br><small>${challenge.explanation}</small>`,
        'correct'
      );
    } else {
      showFeedback(
        `✓ Correct! (already earned XP)<br><small>${challenge.explanation}</small>`,
        'correct'
      );
    }
    // Show next button
    setTimeout(() => {
      const submitBtn = document.getElementById('submit-btn');
      if (submitBtn) {
        submitBtn.textContent = 'Next Challenge →';
        submitBtn.onclick = () => renderChallenge(gameState.currentChallenge + 1);
        submitBtn.classList.add('btn-next');
      }
      // Check if level complete
      if (allChallengesDone(level) && !gameState.completedLevels.includes(level.id)) {
        awardLevelXP(level);
      }
    }, 300);
  } else {
    showFeedback(
      `✗ Incorrect. Try again!<br><small>Hint: ${challenge.hint}</small>`,
      'incorrect'
    );
  }
}

function highlightAnswers(challenge, userAnswer, correct) {
  if (challenge.type === 'multiple_choice') {
    document.querySelectorAll('.mc-option').forEach((el, i) => {
      el.disabled = true;
      if (i === challenge.answer) el.classList.add('correct');
      if (i === userAnswer && !correct) el.classList.add('incorrect');
    });
  } else {
    const inputEl = document.getElementById('text-answer');
    if (inputEl) {
      inputEl.disabled = true;
      inputEl.classList.add(correct ? 'input-correct' : 'input-incorrect');
    }
  }
}

function showFeedback(message, type) {
  const area = document.getElementById('feedback-area');
  if (!area) return;
  area.classList.remove('hidden');
  area.className = `feedback-area ${type}`;
  area.innerHTML = message;
}

function awardLevelXP(level) {
  gameState.xp += level.xpReward;
  if (!gameState.completedLevels.includes(level.id)) {
    gameState.completedLevels.push(level.id);
  }
  // Unlock next level
  const nextId = level.id + 1;
  if (levelsData.levels.find(l => l.id === nextId) && !gameState.unlocked.includes(nextId)) {
    gameState.unlocked.push(nextId);
  }
  checkAchievements();
  saveState();
  updateHUD();
}

// ─── Level Complete Screen ───────────────────────────────────────────────────

function renderLevelComplete() {
  const level = activeLevel;
  const root = document.getElementById('game-root');

  const doneChallenges = gameState.completedChallenges[level.id]
    ? Object.keys(gameState.completedChallenges[level.id]).length
    : 0;
  const total = level.challenges.length;
  const pct = Math.round((doneChallenges / total) * 100);

  const challengeXP = level.challenges
    .filter(c => isChallengeCompleted(level.id, c.id))
    .reduce((sum, c) => sum + c.xp, 0);

  const nextLevel = levelsData.levels.find(l => l.id === level.id + 1);

  root.innerHTML = `
    <div class="level-complete-screen" style="--level-color: ${level.color}">
      <div class="lc-hero">
        <div class="lc-icon-big">${level.icon}</div>
        <h1 style="color:${level.color}">Level ${level.id} Complete!</h1>
        <h2>${level.title}</h2>
      </div>

      <div class="lc-stats">
        <div class="lcs-card">
          <div class="lcs-label">Challenges</div>
          <div class="lcs-value">${doneChallenges}/${total}</div>
          <div class="lcs-bar" style="width:${pct}%"></div>
        </div>
        <div class="lcs-card">
          <div class="lcs-label">XP Earned</div>
          <div class="lcs-value">+${challengeXP}</div>
        </div>
        <div class="lcs-card">
          <div class="lcs-label">Total XP</div>
          <div class="lcs-value">${gameState.xp.toLocaleString()}</div>
        </div>
        <div class="lcs-card">
          <div class="lcs-label">Rank</div>
          <div class="lcs-value">${getRank()}</div>
        </div>
      </div>

      <div class="lc-summary">
        <h3>What You Learned</h3>
        <div class="math-content">${formatMath(level.mathContent.content)}</div>
      </div>

      <div class="lc-buttons">
        ${nextLevel
          ? `<button class="btn btn-primary btn-lg" onclick="startLevel(${nextLevel.id})">
               Next: ${nextLevel.icon} ${nextLevel.title} →
             </button>`
          : `<button class="btn btn-primary btn-lg" onclick="renderAllComplete()">
               🏆 View Final Results
             </button>`
        }
        <button class="btn btn-secondary" onclick="renderLevelIntro()">Review This Level</button>
        <button class="btn btn-ghost" onclick="renderLevelSelect()">Level Map</button>
      </div>
    </div>
  `;

  typeset();
}

// ─── All Complete Screen ─────────────────────────────────────────────────────

function renderAllComplete() {
  const root = document.getElementById('game-root');
  const totalXP = gameState.xp;
  const allDone = gameState.completedLevels.length === levelsData.levels.length;

  root.innerHTML = `
    <div class="all-complete-screen">
      <div class="ac-hero">
        <div class="ac-trophy">🏆</div>
        <h1>Journey Complete!</h1>
        <p class="ac-subtitle">You have explored the life and works of John von Neumann</p>
        <div class="ac-xp">${totalXP.toLocaleString()} XP • Rank: ${getRank()}</div>
      </div>

      <div class="ac-achievements">
        <h2>Levels Completed</h2>
        <div class="ac-level-grid">
          ${levelsData.levels.map(l => `
            <div class="acl-item ${gameState.completedLevels.includes(l.id) ? 'done' : 'pending'}"
                 style="--level-color:${l.color}">
              <span class="acl-icon">${l.icon}</span>
              <span class="acl-name">${l.title}</span>
              ${gameState.completedLevels.includes(l.id) ? '<span class="acl-check">✓</span>' : ''}
            </div>
          `).join('')}
        </div>
      </div>

      <div class="ac-quote">
        <blockquote>
          "If people do not believe that mathematics is simple, it is only because they do not realize how complicated life is."
          <cite>— John von Neumann</cite>
        </blockquote>
      </div>

      <div class="ac-buttons">
        <button class="btn btn-primary" onclick="renderLevelSelect()">Revisit Levels</button>
        <a href="book.html" target="_blank" class="btn btn-book">📖 Read the Full Book</a>
        <button class="btn btn-ghost" onclick="renderTitleScreen()">Title Screen</button>
      </div>
    </div>
  `;
}

// ─── Achievements ────────────────────────────────────────────────────────────

function checkAchievements() {
  const newAchievements = [];

  if (gameState.xp >= 500 && !gameState.achievements.includes('scholar')) {
    gameState.achievements.push('scholar');
    newAchievements.push({ id: 'scholar', name: 'Scholar', desc: 'Earned 500 XP' });
  }
  if (gameState.completedLevels.length >= 3 && !gameState.achievements.includes('diligent')) {
    gameState.achievements.push('diligent');
    newAchievements.push({ id: 'diligent', name: 'Diligent Student', desc: 'Completed 3 levels' });
  }
  if (gameState.completedLevels.length >= 9 && !gameState.achievements.includes('complete')) {
    gameState.achievements.push('complete');
    newAchievements.push({ id: 'complete', name: 'The Universal Mind', desc: 'Completed all levels' });
  }
  if (Object.keys(gameState.hintsUsed).length === 0 && gameState.completedLevels.length >= 1
      && !gameState.achievements.includes('nohints')) {
    gameState.achievements.push('nohints');
    newAchievements.push({ id: 'nohints', name: 'Unaided', desc: 'Completed a level without hints' });
  }

  newAchievements.forEach(a => showAchievementPopup(a));
  if (newAchievements.length) saveState();
}

function showAchievementPopup(achievement) {
  const popup = document.createElement('div');
  popup.className = 'achievement-popup';
  popup.innerHTML = `
    <div class="ach-icon">🎖</div>
    <div class="ach-info">
      <div class="ach-name">Achievement Unlocked: ${achievement.name}</div>
      <div class="ach-desc">${achievement.desc}</div>
    </div>
  `;
  document.body.appendChild(popup);
  setTimeout(() => popup.classList.add('show'), 100);
  setTimeout(() => {
    popup.classList.remove('show');
    setTimeout(() => popup.remove(), 500);
  }, 3500);
}

// ─── Reset ───────────────────────────────────────────────────────────────────

function confirmReset() {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.innerHTML = `
    <div class="modal-box">
      <h3>Reset Progress?</h3>
      <p>This will erase all XP, completed levels, and achievements. This cannot be undone.</p>
      <div class="modal-buttons">
        <button class="btn btn-danger" onclick="resetGame()">Yes, Reset</button>
        <button class="btn btn-secondary" onclick="this.closest('.modal-overlay').remove()">Cancel</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
}

function resetGame() {
  localStorage.removeItem(STORAGE_KEY);
  gameState = {
    currentLevel: 0,
    currentChallenge: 0,
    xp: 0,
    completedLevels: [],
    completedChallenges: {},
    hintsUsed: {},
    levelProgress: {},
    unlocked: [1],
    achievements: [],
    totalTime: 0,
    startTime: null
  };
  document.querySelectorAll('.modal-overlay').forEach(m => m.remove());
  updateHUD();
  renderTitleScreen();
}

// ─── MathJax Typesetting ─────────────────────────────────────────────────────

function typeset() {
  if (typeof MathJax !== 'undefined' && MathJax.typesetPromise) {
    MathJax.typesetPromise().catch(err => console.warn('MathJax error:', err));
  }
}

// ─── Keyboard Navigation ─────────────────────────────────────────────────────

document.addEventListener('keydown', function(e) {
  if (e.key === 'Enter' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'A') {
    const submitBtn = document.getElementById('submit-btn');
    if (submitBtn && !submitBtn.disabled) submitBtn.click();
  }
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay').forEach(m => m.remove());
  }
  // Number keys 1-4 for MC options
  if (['1','2','3','4'].includes(e.key)) {
    const idx = parseInt(e.key) - 1;
    const opt = document.querySelector(`[data-idx="${idx}"]`);
    if (opt && !opt.disabled) opt.click();
  }
});

// ─── Init ─────────────────────────────────────────────────────────────────────

window.addEventListener('DOMContentLoaded', init);
