


//Demo credentials
const VALID_USER = 'adminkyle';
  const VALID_PASS = 'admin123';

  let attempts = 0;
  const MAX_BEFORE_CAPTCHA = 2;
  const MAX_ATTEMPTS = 3;
  const LOCKOUT_DURATION = 180; // 3 minutes in seconds
  let captchaSolved = false;
  let correctTiles = [];
  let lockoutTimer = null;
  let isLockedOut = false;

//CAPTCHA datasets//
  const categories = [
    { emoji: '🐱', label: 'cat',   theme: 'night'  },
    { emoji: '🐶', label: 'dog',   theme: 'dawn'   },
    { emoji: '🚗', label: 'car',   theme: 'ocean'  },
    { emoji: '🌳', label: 'tree',  theme: 'forest' },
    { emoji: '🏠', label: 'house', theme: 'dusk'   },
    { emoji: '🐟', label: 'fish',  theme: 'ocean'  },
    { emoji: '🌵', label: 'cactus',theme: 'desert' },
    { emoji: '✈️', label: 'plane', theme: 'night'  },
    { emoji: '🍄', label: 'shroom',theme: 'forest' },
  ];

  function setLockout() {
    const lockedUntil = Date.now() + (LOCKOUT_DURATION * 1000);
    localStorage.setItem('loginLockout', JSON.stringify({ lockedUntil }));
    isLockedOut = true;
    startCountdown();
  }

  function isCurrentlyLockedOut() {
    const stored = localStorage.getItem('loginLockout');
    if (!stored) return false;
    const { lockedUntil } = JSON.parse(stored);
    const now = Date.now();
    if (now >= lockedUntil) {
      localStorage.removeItem('loginLockout');
      return false;
    }
    return true;
  }

  function getRemainingTime() {
    const stored = localStorage.getItem('loginLockout');
    if (!stored) return 0;
    const { lockedUntil } = JSON.parse(stored);
    const remaining = Math.max(0, lockedUntil - Date.now());
    return Math.ceil(remaining / 1000);
  }

  function startCountdown() {
    // Replace button with timer only
    const buttonContainer = document.getElementById('buttonContainer');
    buttonContainer.innerHTML = '<div class="btn btn-timer" id="timerBtn">0:00</div>';

    // Clear any existing timer
    if (lockoutTimer) clearInterval(lockoutTimer);

    // Update timer every second
    lockoutTimer = setInterval(() => {
      const remaining = getRemainingTime();
      if (remaining <= 0) {
        clearInterval(lockoutTimer);
        resetLogin();
      } else {
        const mins = Math.floor(remaining / 60);
        const secs = remaining % 60;
        const timerDisplay = document.getElementById('timerBtn');
        if (timerDisplay) {
          timerDisplay.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
        }
        document.title = `Account locked (${mins}:${secs.toString().padStart(2, '0')}) \u2014 SecureLogin`;
      }
    }, 1000);

    // Initial update
    const remaining = getRemainingTime();
    const mins = Math.floor(remaining / 60);
    const secs = remaining % 60;
    const timerBtn = document.getElementById('timerBtn');
    if (timerBtn) {
      timerBtn.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
    }
  }

  function resetLogin() {
    // Clear lockout state
    localStorage.removeItem('loginLockout');
    isLockedOut = false;
    if (lockoutTimer) clearInterval(lockoutTimer);

    // Reset form
    attempts = 0;
    captchaSolved = false;
    document.getElementById('username').value = '';
    document.getElementById('password').value = '';

    // Restore button
    const buttonContainer = document.getElementById('buttonContainer');
    buttonContainer.innerHTML = '<button class="btn btn-primary" id="loginBtn" onclick="attemptLogin()">Sign In</button>';
    document.getElementById('loginBtn').disabled = false;

    // Hide attempt meter
    document.getElementById('attemptMeter').classList.remove('show');

    // Show success message
    showMsg('warn', '✓', 'Account unlocked. Please try again.');
    document.title = 'SecureLogin \u2014 Verification Portal';
  }

  // ── CAPTCHA DATA ──
  let targetCategory = null;

  function pickTarget() {
    const pool = categories.filter(c => c.label !== (targetCategory?.label));
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function buildGrid() {
    targetCategory = pickTarget();
    const others = categories.filter(c => c.label !== targetCategory.label);
    const shuffledOthers = shuffle(others);

    // 2–4 correct tiles
    const correctCount = 2 + Math.floor(Math.random() * 3);
    const tiles = [];
    correctTiles = [];

    for (let i = 0; i < correctCount; i++) {
      tiles.push({ ...targetCategory, id: `correct-${i}`, isTarget: true });
    }

    const fillerCount = 9 - correctCount;
    for (let i = 0; i < fillerCount; i++) {
      tiles.push({ ...shuffledOthers[i % shuffledOthers.length], id: `filler-${i}`, isTarget: false });
    }

    return shuffle(tiles);
  }

  function renderGrid(tiles) {
    const grid = document.getElementById('captchaGrid');
    grid.innerHTML = '';
    correctTiles = tiles.filter(t => t.isTarget).map((_, i) => i);

    tiles.forEach((tile, idx) => {
      const div = document.createElement('div');
      div.className = 'tile';
      div.dataset.theme = tile.theme;
      div.dataset.idx = idx;
      div.dataset.target = tile.isTarget;
      div.innerHTML = `<div class="tile-emoji">${tile.emoji}</div><div class="tile-label">${tile.label}</div>`;
      div.addEventListener('click', () => toggleTile(div));
      grid.appendChild(div);
    });

    document.getElementById('captchaTask').textContent =
      `Select all images showing a ${targetCategory.emoji} ${targetCategory.label}`;
    document.getElementById('captchaError').textContent = '';
    document.getElementById('verifyBtn').disabled = true;
  }

  function toggleTile(tile) {
    tile.classList.toggle('selected');
    const anySelected = document.querySelectorAll('.tile.selected').length > 0;
    document.getElementById('verifyBtn').disabled = !anySelected;
  }

  function regenerateCaptcha() {
    const tiles = buildGrid();
    renderGrid(tiles);
    document.querySelectorAll('.tile').forEach(t => t.classList.remove('selected'));
  }

  // ── CAPTCHA VERIFY ──
  function verifyCaptcha() {
    const selected = [...document.querySelectorAll('.tile.selected')];
    const selectedIdxs = selected.map(t => parseInt(t.dataset.idx));
    const allTiles = [...document.querySelectorAll('.tile')];
    const targetIdxs = allTiles
      .map((t, i) => t.dataset.target === 'true' ? i : -1)
      .filter(i => i !== -1);

    const correctSelections = selectedIdxs.every(i => targetIdxs.includes(i));
    const allFound = targetIdxs.every(i => selectedIdxs.includes(i));

    if (correctSelections && allFound) {
      captchaSolved = true;
      document.getElementById('captchaOverlay').classList.remove('show');
      document.getElementById('loginBtn').disabled = false;

      const isSecondWarningStage = attempts === MAX_BEFORE_CAPTCHA;
      showMsg(
        isSecondWarningStage ? 'error' : 'warn',
        isSecondWarningStage ? '✗' : '⚡',
        isSecondWarningStage
          ? 'Invalid credentials. 1 attempt remaining before timeout.'
          : 'CAPTCHA passed — you may now sign in.'
      );

      // Flash the button
      const btn = document.getElementById('loginBtn');
      btn.style.boxShadow = '0 0 0 3px rgba(79,255,176,0.3)';
      setTimeout(() => { btn.style.boxShadow = ''; }, 1000);
    } else {
      const errEl = document.getElementById('captchaError');
      errEl.textContent = '✗ Incorrect selection — try again';

      // Shake the card
      const card = document.getElementById('captchaCard');
      card.classList.remove('shake');
      void card.offsetWidth;
      card.classList.add('shake');
      setTimeout(() => card.classList.remove('shake'), 400);

      // Deselect all and regen after brief delay
      setTimeout(regenerateCaptcha, 900);
    }
  }

  // ── LOGIN LOGIC ──
  function attemptLogin() {
    // Check if currently locked out
    if (isCurrentlyLockedOut()) {
      showMsg('error', '🔒', 'Account is locked. Please wait before trying again.');
      return;
    }

    const user = document.getElementById('username').value.trim();
    const pass = document.getElementById('password').value;

    if (!user || !pass) {
      showMsg('error', '⚠', 'Please enter both username and password.');
      shakeCard();
      return;
    }

    if (user === VALID_USER && pass === VALID_PASS) {
      // SUCCESS
      hideMsg();
      document.getElementById('loginForm').style.display = 'none';
      document.getElementById('successScreen').classList.add('show');
    } else {
      attempts++;
      captchaSolved = false;
      updateMeter();

      if (attempts >= MAX_ATTEMPTS) {
        // LOCKOUT - max attempts reached
        showMsg('error', '✗', 'Too many failed attempts. Your account is now locked for 3 minutes.');
        document.getElementById('loginBtn').disabled = true;
        setLockout();
      } else if (attempts >= MAX_BEFORE_CAPTCHA) {
        // CAPTCHA - 2 or more failed attempts
        showMsg('error', '✗', 'Invalid credentials. 1 attempt remaining before timeout.');
        document.getElementById('loginBtn').disabled = true;
        triggerCaptcha();
      } else {
        // Generic error - less than 2 attempts
        showMsg('error', '✗', 'Invalid credentials. 1 attempt remaining before verification.');
        shakeCard();
      }
    }
  }

  function updateMeter() {
    const meter = document.getElementById('attemptMeter');
    const fill  = document.getElementById('meterFill');
    const label = document.getElementById('attemptCount');
    meter.classList.add('show');
    const pct = Math.min((attempts / 3) * 100, 100);
    fill.style.width = pct + '%';
    label.textContent = `${attempts} / 3`;
  }

  function triggerCaptcha() {
    const tiles = buildGrid();
    renderGrid(tiles);
    document.getElementById('captchaOverlay').classList.add('show');
  }

  function showMsg(type, icon, text) {
    const box  = document.getElementById('msgBox');
    const ico  = document.getElementById('msgIcon');
    const txt  = document.getElementById('msgText');
    box.className = `msg ${type}`;
    ico.textContent = icon;
    txt.textContent = text;
  }

  function hideMsg() {
    document.getElementById('msgBox').className = 'msg hidden';
  }

  function shakeCard() {
    const card = document.getElementById('loginCard');
    card.classList.remove('shake');
    void card.offsetWidth;
    card.classList.add('shake');
    setTimeout(() => card.classList.remove('shake'), 400);
  }

  // Enter key triggers login
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      if (document.getElementById('captchaOverlay').classList.contains('show')) {
        verifyCaptcha();
      } else if (!document.getElementById('loginBtn').disabled) {
        attemptLogin();
      }
    }
  });

  // ── PAGE LOAD CHECK ──
  window.addEventListener('DOMContentLoaded', () => {
    if (isCurrentlyLockedOut()) {
      isLockedOut = true;
      attempts = 3; // Set attempt count for visual feedback
      updateMeter();
      showMsg('error', '✗', 'Too many failed attempts. Your account is still locked.');
      startCountdown();
    }
  });