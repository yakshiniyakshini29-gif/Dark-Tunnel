import { HorrorAudioEngine } from './audio.js';
import { LEVELS, parseLevel, TILE_SIZE } from './levels.js';
import { LightingSystem } from './lighting.js';
import { StalkerMonster } from './monster.js';
import { Player } from './player.js';
import { openPuzzleUI } from './puzzles.js';
import { TunnelRenderer } from './renderer.js';
import { ACHIEVEMENT_DEFS, SaveManager } from './storage.js';

class DarkTunnelGame {
  constructor() {
    this.audio = new HorrorAudioEngine();
    this.save = new SaveManager();
    this.lighting = new LightingSystem();
    this.renderer = new TunnelRenderer();

    this.gameCanvas = document.getElementById('game-canvas');
    this.gameCtx = this.gameCanvas.getContext('2d');
    this.menuCanvas = document.getElementById('menu-bg-canvas');
    this.menuCtx = this.menuCanvas.getContext('2d');

    this.state = 'menu'; // 'menu' | 'playing' | 'paused' | 'modal' | 'gameover' | 'victory'
    this.currentLevelIndex = 0;
    this.level = null;
    this.player = null;
    this.monster = null;
    this.activeCheckpoint = null;

    this.levelElapsed = 0;
    this.totalCampaignTime = 0;
    this.notesInLevel = 0;
    this.dripTimer = 2.0;
    this.whisperTimer = 6.0;
    this.deathDelayTimer = 0;
    this.toastTimer = 0;
    this.settingsOrigin = 'screen-menu';

    // Input state
    this.keys = new Set();
    this.mouseAim = { active: false, x: 0, y: 0 };
    this.joy = { active: false, pointerId: null, dx: 0, dy: 0 };
    this.touchSprint = false;

    this._bindUI();
    this._bindControls();
    this._applySettingsToSystems();
    this._registerServiceWorker();
    this._resize();
    window.addEventListener('resize', () => this._resize());

    this.lastTime = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.viewW = w;
    this.viewH = h;

    for (const c of [this.gameCanvas, this.menuCanvas]) {
      c.width = Math.floor(w * dpr);
      c.height = Math.floor(h * dpr);
      const ctx = c.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  _showScreen(id) {
    document.querySelectorAll('.ui-screen').forEach((el) => el.classList.remove('active'));
    if (id) {
      document.getElementById(id)?.classList.add('active');
    }
  }

  _applySettingsToSystems() {
    const s = this.save.getSettings();
    this.audio.applySettings({
      master: s.masterVol / 100,
      sfx: s.sfxVol / 100,
      ambience: s.ambVol / 100
    });
    this.lighting.setQuality(s.gfxQuality);
    this.renderer.setQuality(s.gfxQuality);

    // Touch controls visibility
    const mobileCtrl = document.getElementById('mobile-controls');
    const isTouchCapable = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (s.touchUi === 'off') {
      mobileCtrl.classList.add('hidden');
    } else if (s.touchUi === 'always') {
      mobileCtrl.classList.remove('hidden');
    } else {
      mobileCtrl.classList.toggle('hidden', !isTouchCapable && window.innerWidth > 960);
    }

    // Sync settings inputs
    document.getElementById('set-master-vol').value = s.masterVol;
    document.getElementById('set-sfx-vol').value = s.sfxVol;
    document.getElementById('set-amb-vol').value = s.ambVol;
    document.getElementById('set-gfx').value = s.gfxQuality;
    document.getElementById('set-sensitivity').value = s.sensitivity;
    document.getElementById('set-vibration').checked = s.vibration;
    document.getElementById('set-touch-ui').value = s.touchUi;

    // Continue button visibility
    const contBtn = document.getElementById('menu-continue');
    contBtn.classList.toggle('hidden', !this.save.data.continueGame);
  }

  _vibrate(pattern) {
    if (this.save.getSettings().vibration && navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  }

  _showToast(msg, duration = 2.6) {
    const el = document.getElementById('toast-banner');
    el.textContent = msg;
    el.classList.remove('hidden');
    this.toastTimer = duration;
  }

  _bindUI() {
    const unlockAudio = () => this.audio.init();
    document.addEventListener('pointerdown', unlockAudio, { once: true });
    document.addEventListener('keydown', unlockAudio, { once: true });

    document.getElementById('menu-new-game').onclick = () => {
      this.audio.init();
      this.totalCampaignTime = 0;
      this.save.clearContinueState();
      this.startLevel(0);
    };

    document.getElementById('menu-continue').onclick = () => {
      this.audio.init();
      const c = this.save.data.continueGame;
      if (!c) return this.startLevel(0);
      this.totalCampaignTime = c.totalTime || 0;
      this.startLevel(c.levelIndex || 0, c);
    };

    document.getElementById('menu-levels').onclick = () => {
      this._renderLevelSelect();
      this._showScreen('screen-levels');
    };

    document.getElementById('menu-how-to').onclick = () => this._showScreen('screen-howto');

    document.getElementById('menu-achievements').onclick = () => {
      this._renderArchives();
      this._showScreen('screen-achievements');
    };

    document.getElementById('menu-settings').onclick = () => {
      this.settingsOrigin = 'screen-menu';
      document.getElementById('settings-back-btn').dataset.back = 'screen-menu';
      this._showScreen('screen-settings');
    };

    document.getElementById('menu-fullscreen').onclick = () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
        screen.orientation?.lock?.('landscape').catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    };

    document.querySelectorAll('.close-btn[data-back]').forEach((btn) => {
      btn.onclick = () => {
        const target = btn.dataset.back;
        if (target === 'resume-pause') {
          this._showScreen('screen-pause');
        } else {
          this._showScreen(target);
        }
      };
    });

    // Tabs in Archives
    document.querySelectorAll('.tab-btn').forEach((tb) => {
      tb.onclick = () => {
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach((c) => c.classList.remove('active'));
        tb.classList.add('active');
        document.getElementById(tb.dataset.tab).classList.add('active');
      };
    });

    // Settings inputs
    const bindSetting = (id, key, isNum = false, isBool = false) => {
      document.getElementById(id).addEventListener('input', (e) => {
        const val = isBool ? e.target.checked : isNum ? Number(e.target.value) : e.target.value;
        this.save.updateSettings({ [key]: val });
        this._applySettingsToSystems();
      });
    };
    bindSetting('set-master-vol', 'masterVol', true);
    bindSetting('set-sfx-vol', 'sfxVol', true);
    bindSetting('set-amb-vol', 'ambVol', true);
    bindSetting('set-gfx', 'gfxQuality');
    bindSetting('set-sensitivity', 'sensitivity', true);
    bindSetting('set-vibration', 'vibration', false, true);
    bindSetting('set-touch-ui', 'touchUi');

    // Pause buttons
    document.getElementById('btn-pause').onclick = () => this.pauseGame();
    document.getElementById('pause-resume').onclick = () => this.resumeGame();
    document.getElementById('pause-restart').onclick = () => this.startLevel(this.currentLevelIndex);
    document.getElementById('pause-settings').onclick = () => {
      document.getElementById('settings-back-btn').dataset.back = 'resume-pause';
      this._showScreen('screen-settings');
    };
    document.getElementById('pause-menu').onclick = () => this.exitToMenu();

    // Note modal
    const closeNote = () => {
      document.getElementById('screen-note').classList.remove('active');
      if (this.state === 'modal') this.state = 'playing';
    };
    document.getElementById('note-close').onclick = closeNote;
    document.getElementById('note-continue').onclick = closeNote;

    // Gameover buttons
    document.getElementById('gameover-checkpoint').onclick = () => {
      if (this.activeCheckpoint) {
        this.startLevel(this.currentLevelIndex, this.activeCheckpoint);
      } else {
        this.startLevel(this.currentLevelIndex);
      }
    };
    document.getElementById('gameover-restart').onclick = () => this.startLevel(this.currentLevelIndex);
    document.getElementById('gameover-menu').onclick = () => this.exitToMenu();

    // Victory buttons
    document.getElementById('victory-next').onclick = () => {
      if (this.currentLevelIndex + 1 < LEVELS.length) {
        this.startLevel(this.currentLevelIndex + 1);
      } else {
        this.totalCampaignTime = 0;
        this.startLevel(0);
      }
    };
    document.getElementById('victory-restart').onclick = () => this.startLevel(this.currentLevelIndex);
    document.getElementById('victory-menu').onclick = () => this.exitToMenu();
  }

  _bindControls() {
    // Keyboard
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        if (this.state === 'playing') e.preventDefault();
      }
      this.keys.add(e.code);

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.state === 'playing') this.pauseGame();
        else if (this.state === 'paused') this.resumeGame();
      }

      if (this.state !== 'playing') return;

      if (e.code === 'KeyF') this._actionFlashlight();
      if (e.code === 'KeyE') this._actionInteract();
      if (e.code === 'KeyH' || e.code === 'KeyC') this._actionHide();
      if (e.code === 'Space' || e.code === 'KeyQ') this._actionListenToggle();
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    // Mouse aim & click flashlight on desktop
    this.gameCanvas.addEventListener('mousemove', (e) => {
      if (this.state !== 'playing') return;
      const rect = this.gameCanvas.getBoundingClientRect();
      this.mouseAim = {
        active: true,
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    });

    this.gameCanvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && this.state === 'playing') {
        if (e.button === 0) this._actionFlashlight();
        else if (e.button === 2) this._actionListenToggle();
      }
    });
    this.gameCanvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Mobile Virtual Joystick
    const joyZone = document.getElementById('joystick-zone');
    const joyKnob = document.getElementById('joystick-knob');
    const updateJoy = (clientX, clientY) => {
      const rect = joyZone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.36;
      const sens = this.save.getSettings().sensitivity / 100;

      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, maxR);
      if (dist > 0) {
        dx = (dx / dist) * clamped;
        dy = (dy / dist) * clamped;
      }
      joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.joy.dx = Math.max(-1, Math.min(1, (dx / maxR) * sens));
      this.joy.dy = Math.max(-1, Math.min(1, (dy / maxR) * sens));
      this.mouseAim.active = false;
    };

    joyZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.audio.init();
      this.joy.active = true;
      this.joy.pointerId = e.pointerId;
      joyZone.setPointerCapture?.(e.pointerId);
      updateJoy(e.clientX, e.clientY);
    });

    joyZone.addEventListener('pointermove', (e) => {
      if (!this.joy.active || e.pointerId !== this.joy.pointerId) return;
      e.preventDefault();
      updateJoy(e.clientX, e.clientY);
    });

    const resetJoy = (e) => {
      if (e.pointerId !== this.joy.pointerId) return;
      this.joy.active = false;
      this.joy.pointerId = null;
      this.joy.dx = 0;
      this.joy.dy = 0;
      joyKnob.style.transform = 'translate(0px, 0px)';
    };
    joyZone.addEventListener('pointerup', resetJoy);
    joyZone.addEventListener('pointercancel', resetJoy);

    // Mobile Action Buttons
    const bindTouchBtn = (id, onDown, onUp) => {
      const btn = document.getElementById(id);
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.audio.init();
        btn.classList.add('pressed');
        onDown?.();
      });
      const release = (e) => {
        e.preventDefault();
        btn.classList.remove('pressed');
        onUp?.();
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
    };

    bindTouchBtn('btn-flashlight', () => this._actionFlashlight());
    bindTouchBtn('btn-sound', () => this._actionListenToggle());
    bindTouchBtn('btn-interact', () => this._actionInteract());
    bindTouchBtn('btn-hide', () => this._actionHide());
    bindTouchBtn(
      'btn-sprint',
      () => { this.touchSprint = true; },
      () => { this.touchSprint = false; }
    );
  }

  _actionFlashlight() {
    if (!this.player || this.state !== 'playing') return;
    const ok = this.player.toggleFlashlight(this.audio);
    if (!ok && this.player.battery <= 0) {
      this._showToast('BATTERY DEPLETED — FIND SPARE CELLS', 2.0);
    }
    this._syncButtonStates();
  }

  _actionListenToggle() {
    if (!this.player || this.state !== 'playing' || this.player.isDead) return;
    this.player.isListening = !this.player.isListening;
    this.audio.setListenMode(this.player.isListening);
    if (this.player.isListening && this.currentLevelIndex >= 1) {
      const ach = this.save.unlockAchievement('whisper_listener');
      if (ach) this._showToast(`MEDAL UNLOCKED: ${ach.title}`, 3.0);
    }
    this._syncButtonStates();
  }

  _actionHide() {
    if (!this.player || this.state !== 'playing' || this.player.isDead) return;
    if (this.player.isHiding) {
      this.player.isHiding = false;
      this.player.hideSpot = null;
      this.audio.playLockerLatch();
      document.getElementById('hiding-indicator').classList.add('hidden');
      this._syncButtonStates();
      return;
    }

    const spot = this._findNearestHideSpot();
    if (!spot) {
      this._showToast('NO LOCKER OR DARK ALCOVE NEARBY', 1.6);
      return;
    }
    this.player.isHiding = true;
    this.player.hideSpot = spot;
    if (spot.type === 'locker') this.audio.playLockerLatch();
    document.getElementById('hiding-indicator').classList.remove('hidden');
    this._syncButtonStates();
  }

  _findNearestHideSpot() {
    const spots = [...this.level.lockers, ...this.level.alcoves];
    let best = null;
    let bestDist = 52;
    for (const s of spots) {
      const d = Math.hypot(s.x - this.player.x, s.y - this.player.y);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best;
  }

  _findNearestInteractable() {
    if (!this.level || !this.player) return null;

    // 1. Items (Battery, Key, Note, Medkit)
    for (const item of this.level.items) {
      if (item.collected) continue;
      if (Math.hypot(item.x - this.player.x, item.y - this.player.y) < 46) {
        const label =
          item.type === 'battery' ? 'PICK UP BATTERY (+45%)'
          : item.type === 'medkit' ? 'USE MEDKIT (+40 HP)'
          : item.type === 'key' ? `PICK UP ${item.name.toUpperCase()}`
          : 'READ LOG NOTE';
        return { kind: 'item', obj: item, label };
      }
    }

    // 2. Environmental Puzzle Panel
    for (const puz of this.level.puzzles) {
      if (!puz.solved && Math.hypot(puz.x - this.player.x, puz.y - this.player.y) < 52) {
        return { kind: 'puzzle', obj: puz, label: 'ACCESS CONTROL PANEL' };
      }
    }

    // 3. Locked Doors
    for (const door of this.level.doors) {
      if (!door.open && Math.hypot(door.x - this.player.x, door.y - this.player.y) < 56) {
        return { kind: 'door', obj: door, label: 'UNLOCK EXIT DOOR' };
      }
    }

    return null;
  }

  _actionInteract() {
    if (!this.player || this.state !== 'playing' || this.player.isDead) return;
    const inter = this._findNearestInteractable();
    if (!inter) return;

    if (inter.kind === 'item') {
      const item = inter.obj;
      item.collected = true;
      if (item.type === 'battery') {
        this.player.battery = Math.min(100, this.player.battery + 45);
        this.audio.playPickup('battery');
        this._showToast('BATTERY +45%');
      } else if (item.type === 'medkit') {
        this.player.health = Math.min(100, this.player.health + 40);
        this.audio.playPickup('medkit');
        this._showToast('MEDKIT APPLIED (+40 HP)');
      } else if (item.type === 'key') {
        this.player.inventory.push(item.name);
        this.audio.playPickup('key');
        this._showToast(`COLLECTED: ${item.name.toUpperCase()}`);
      } else if (item.type === 'note') {
        this.audio.playPickup('note');
        this.notesInLevel++;
        const ach = this.save.markNoteRead(item.note);
        this._openNoteModal(item.note);
        if (ach) this._showToast(`MEDAL UNLOCKED: ${ach.title}`, 3.0);
      }
    } else if (inter.kind === 'puzzle') {
      const puz = inter.obj;
      this.state = 'modal';
      openPuzzleUI(
        puz.puzzleType,
        this.player.inventory,
        () => {
          puz.solved = true;
          this.audio.playStinger('unlock');
          for (const d of this.level.doors) {
            d.open = true;
            this.audio.playDoorCreak(d.x, d.y, this.player.x, this.player.y);
          }
          this._showToast('POWER RESTORED — EXIT GATE UNLOCKED!', 3.2);
          this.state = 'playing';
        },
        () => {
          this.state = 'playing';
        }
      );
    } else if (inter.kind === 'door') {
      const door = inter.obj;
      if (this.level.puzzleType) {
        const solved = this.level.puzzles.every((p) => p.solved);
        if (!solved) {
          this._showToast('GATE SEALED — POWER PANEL REQUIRED', 2.4);
          return;
        }
      }
      // Check keys
      const needed = this.level.itemsNeeded || [];
      const invCopy = [...this.player.inventory];
      let hasAll = true;
      for (const req of needed) {
        const idx = invCopy.indexOf(req);
        if (idx === -1) {
          hasAll = false;
          break;
        }
        invCopy.splice(idx, 1);
      }
      if (!hasAll) {
        this._showToast(`LOCKED — REQUIRES: ${needed.join(', ').toUpperCase()}`, 2.6);
        return;
      }
      door.open = true;
      this.audio.playDoorCreak(door.x, door.y, this.player.x, this.player.y);
      this.audio.playStinger('unlock');
      this._showToast('EXIT GATE UNLOCKED — REACH THE EXIT!', 2.6);
    }
  }

  _openNoteModal(note) {
    this.state = 'modal';
    document.getElementById('note-title').textContent = note.title;
    document.getElementById('note-body').textContent = note.text;
    document.getElementById('screen-note').classList.add('active');
  }

  startLevel(index, restoreState = null) {
    this.currentLevelIndex = index;
    const def = LEVELS[index];
    this.level = parseLevel(def);
    this.renderer.cachedLevelId = -1;
    this.renderer.soundEvents = [];
    this.renderer.ripples = [];

    const spawnX = restoreState?.px ?? this.level.playerSpawn.x;
    const spawnY = restoreState?.py ?? this.level.playerSpawn.y;
    this.player = new Player(spawnX, spawnY);

    if (restoreState) {
      this.player.health = restoreState.health ?? 100;
      this.player.battery = restoreState.battery ?? 100;
      this.player.inventory = [...(restoreState.inventory || [])];
      this.levelElapsed = restoreState.levelElapsed || 0;
      // Mark already collected items if checkpoint restored
      if (restoreState.collectedIds) {
        for (const it of this.level.items) {
          if (restoreState.collectedIds.includes(it.id)) it.collected = true;
        }
      }
      if (restoreState.solvedPuzzles) {
        for (const p of this.level.puzzles) {
          if (restoreState.solvedPuzzles.includes(p.id)) p.solved = true;
        }
      }
      if (restoreState.doorsOpen) {
        for (const d of this.level.doors) d.open = true;
      }
    } else {
      this.levelElapsed = 0;
      this.activeCheckpoint = null;
    }

    this.notesInLevel = 0;
    this.monster = this.level.hasMonster && this.level.monsterSpawn
      ? new StalkerMonster(this.level.monsterSpawn.x, this.level.monsterSpawn.y, this.level)
      : null;

    this.deathDelayTimer = 0;
    this.dripTimer = 1.8;
    this.whisperTimer = 5.5;
    this.keys.clear();
    this.touchSprint = false;

    document.getElementById('game-container').classList.remove('hidden');
    document.getElementById('hiding-indicator').classList.add('hidden');
    document.getElementById('hud-level-name').textContent = `LEVEL ${def.id} // ${def.name}`;
    document.getElementById('hud-objective').textContent = def.objective;
    this._showScreen(null);
    this.state = 'playing';
    this.audio.setAmbienceActive(true);
    this.audio.setListenMode(false);
    this._syncButtonStates();
    this._showToast(`${def.name} — ${def.subtitle}`, 2.8);
  }

  pauseGame() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.audio.setAmbienceActive(false);
    document.getElementById('pause-level-info').textContent =
      `Level ${this.level.id}: ${this.level.name}`;
    this._showScreen('screen-pause');
  }

  resumeGame() {
    if (this.state !== 'paused') return;
    this._showScreen(null);
    this.state = 'playing';
    this.audio.setAmbienceActive(true);
  }

  exitToMenu() {
    this.state = 'menu';
    this.audio.setAmbienceActive(false);
    this.audio.setListenMode(false);
    document.getElementById('game-container').classList.add('hidden');
    this._applySettingsToSystems();
    this._showScreen('screen-menu');
  }

  _syncButtonStates() {
    if (!this.player) return;
    document.getElementById('btn-flashlight').classList.toggle('active', this.player.flashlightOn);
    document.getElementById('btn-sound').classList.toggle('active', this.player.isListening);
    document.getElementById('btn-hide').classList.toggle('active', this.player.isHiding);
  }

  _renderLevelSelect() {
    const grid = document.getElementById('levels-grid');
    grid.innerHTML = '';
    const unlocked = this.save.data.unlockedLevel;

    LEVELS.forEach((lvl, idx) => {
      const isLocked = lvl.id > unlocked;
      const card = document.createElement('div');
      card.className = `level-card ${isLocked ? 'locked' : ''}`;
      const bestTime = this.save.data.bestTimes[lvl.id];
      const bestScore = this.save.data.bestScores[lvl.id];
      card.innerHTML = `
        <div class="level-meta">SECTOR ${lvl.code} ${isLocked ? '• LOCKED' : '• UNLOCKED'}</div>
        <h3>${lvl.id}. ${lvl.name}</h3>
        <p>${lvl.subtitle}</p>
        <div class="level-meta">${bestTime ? `BEST: ${bestTime.toFixed(1)}s | ${bestScore} PTS` : 'NOT CLEARED'}</div>
      `;
      const btn = document.createElement('button');
      btn.className = `horror-btn ${isLocked ? '' : 'primary'}`;
      btn.textContent = isLocked ? 'LOCKED' : 'ENTER SECTOR';
      btn.disabled = isLocked;
      btn.onclick = () => {
        this.audio.init();
        this.startLevel(idx);
      };
      card.appendChild(btn);
      grid.appendChild(card);
    });
  }

  _renderArchives() {
    const achEl = document.getElementById('tab-ach');
    const notesEl = document.getElementById('tab-notes');
    const unlocked = this.save.data.achievements;

    achEl.innerHTML = ACHIEVEMENT_DEFS.map((a) => {
      const ok = unlocked.includes(a.id);
      return `<div class="archive-item ${ok ? 'unlocked' : ''}">
        <strong>${ok ? '★' : '☆'} ${a.title}</strong><br>
        <span class="muted-text">${a.desc}</span>
      </div>`;
    }).join('');

    const notes = this.save.data.notesRead;
    if (!notes.length) {
      notesEl.innerHTML = '<div class="archive-item muted-text">No tunnel log notes recovered yet. Explore dark rooms and press USE near papers.</div>';
    } else {
      notesEl.innerHTML = notes.map((n) => `
        <div class="archive-item unlocked">
          <strong>${n.title}</strong>
          <p class="muted-text" style="white-space:pre-line;margin:6px 0 0">${n.text}</p>
        </div>
      `).join('');
    }
  }

  _loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const timeSec = now * 0.001;

    if (this.state === 'menu') {
      this._renderMenuBackground(timeSec);
    } else if (this.state === 'playing') {
      this._updatePlaying(dt, timeSec);
      this.renderer.render(
        this.gameCtx,
        this.viewW,
        this.viewH,
        this.level,
        this.player,
        this.monster,
        this.lighting,
        timeSec
      );
    } else if (this.state === 'paused' || this.state === 'modal') {
      this.renderer.render(
        this.gameCtx,
        this.viewW,
        this.viewH,
        this.level,
        this.player,
        this.monster,
        this.lighting,
        timeSec
      );
    }

    requestAnimationFrame((t) => this._loop(t));
  }

  _renderMenuBackground(t) {
    const ctx = this.menuCtx;
    const w = this.viewW;
    const h = this.viewH;
    ctx.fillStyle = '#040507';
    ctx.fillRect(0, 0, w, h);

    // Creepy perspective tunnel ribs & flickering bulb
    const cx = w / 2;
    const cy = h * 0.45;
    for (let i = 7; i >= 1; i--) {
      const scale = i / 7;
      const rw = w * 0.72 * scale;
      const rh = h * 0.84 * scale;
      const flicker = Math.sin(t * 7 + i * 2) > 0.35 ? 0.16 : 0.07;
      ctx.strokeStyle = `rgba(65, 92, 128, ${flicker * (1.1 - scale * 0.5)})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - rw / 2, cy - rh / 2, rw, rh);
    }

    const pulse = 0.5 + 0.5 * Math.sin(t * 3.1) * Math.cos(t * 7.4);
    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.max(w, h) * 0.48);
    g.addColorStop(0, `rgba(145, 32, 32, ${0.18 * pulse})`);
    g.addColorStop(0.45, `rgba(34, 54, 82, ${0.14 * pulse})`);
    g.addColorStop(1, 'rgba(4, 5, 7, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  _updatePlaying(dt, timeSec) {
    this.levelElapsed += dt;
    this.totalCampaignTime += dt;

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        document.getElementById('toast-banner').classList.add('hidden');
      }
    }

    // Build unified input vector (Keyboard + Mobile Joystick)
    let mx = this.joy.dx;
    let my = this.joy.dy;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;

    const sprint = this.touchSprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    let aimAngle = null;
    if (this.mouseAim.active) {
      aimAngle = Math.atan2(this.mouseAim.y - this.viewH / 2, this.mouseAim.x - this.viewW / 2);
    }

    this.player.update(
      dt,
      { moveX: mx, moveY: my, sprint, aimAngle },
      this.level,
      this.audio,
      (nx, ny, radius) => {
        this.renderer.addSoundWave(nx, ny, radius, 'player');
        if (this.monster) {
          const alerted = this.monster.hearSound(nx, ny, radius, this.audio, (sx, sy, sd, k) => {
            this.renderer.addSoundWave(sx, sy, sd, k);
          });
          if (alerted) this._vibrate(45);
        }
      },
      (sx, sy) => {
        this.renderer.addRipple(sx, sy, 30);
      }
    );

    // Checkpoints
    for (const cp of this.level.checkpoints) {
      if (!cp.activated && Math.hypot(cp.x - this.player.x, cp.y - this.player.y) < 34) {
        cp.activated = true;
        this.audio.playStinger('checkpoint');
        this.activeCheckpoint = {
          levelIndex: this.currentLevelIndex,
          px: cp.x,
          py: cp.y,
          health: Math.max(60, this.player.health),
          battery: Math.max(45, this.player.battery),
          inventory: [...this.player.inventory],
          collectedIds: this.level.items.filter((i) => i.collected).map((i) => i.id),
          solvedPuzzles: this.level.puzzles.filter((p) => p.solved).map((p) => p.id),
          doorsOpen: this.level.doors.some((d) => d.open),
          levelElapsed: this.levelElapsed,
          totalTime: this.totalCampaignTime
        };
        this.save.setContinueState(this.activeCheckpoint);
        this._showToast('CHECKPOINT SAVED');
      }
    }

    // Monster update
    let dangerLevel = 0;
    if (this.monster) {
      const prevState = this.monster.state;
      const res = this.monster.update(
        dt,
        this.level,
        this.player,
        this.lighting,
        this.audio,
        (sx, sy, sd, k) => this.renderer.addSoundWave(sx, sy, sd, k),
        () => {
          const ach = this.save.unlockAchievement('shadow_walker');
          if (ach) this._showToast(`MEDAL UNLOCKED: ${ach.title}`, 3.0);
        }
      );

      if (this.monster.state === 'chase' && prevState !== 'chase') {
        this.renderer.addShake(9);
        this._vibrate([80, 40, 120]);
      }
      if (res.hitPlayer) {
        this.renderer.addShake(15);
        this._vibrate([160, 50, 160]);
      }

      const md = Math.hypot(this.monster.x - this.player.x, this.monster.y - this.player.y);
      dangerLevel = Math.max(0, 1 - md / 340);
      if (this.monster.state === 'chase') dangerLevel = Math.max(0.75, dangerLevel);
      if (this.monster.state === 'chase' && md < 220) {
        this.renderer.addShake(1.8);
      }
    }

    this.audio.updateHeartbeat(dt, this.player.isDead ? 0 : dangerLevel);

    // Ambient drips & behind-the-player whispers
    this.dripTimer -= dt;
    if (this.dripTimer <= 0) {
      this.dripTimer = 2.2 + Math.random() * 2.5;
      const dx = this.player.x + (Math.random() - 0.5) * 320;
      const dy = this.player.y + (Math.random() - 0.5) * 260;
      this.audio.playWaterDrip(dx, dy, this.player.x, this.player.y);
      this.renderer.addSoundWave(dx, dy, 160, 'drip');
    }

    if (this.level.phantomWhispers) {
      this.whisperTimer -= dt;
      if (this.whisperTimer <= 0) {
        this.whisperTimer = 9 + Math.random() * 7;
        // Whisper behind player's facing direction!
        const behindAng = this.player.angle + Math.PI + (Math.random() - 0.5) * 0.9;
        const dist = 130 + Math.random() * 100;
        const wx = this.player.x + Math.cos(behindAng) * dist;
        const wy = this.player.y + Math.sin(behindAng) * dist;
        this.audio.playWhisper(wx, wy, this.player.x, this.player.y);
        this.renderer.addSoundWave(wx, wy, 200, 'whisper');
      }
    }

    this.renderer.updateEffects(dt, this.viewW, this.viewH);

    // Fear & Damage Vignette
    const vig = document.getElementById('fear-vignette');
    const redAlpha = Math.max(this.player.hurtFlash * 0.65, dangerLevel * 0.42);
    vig.style.background = `radial-gradient(circle at center, transparent 42%, rgba(${Math.round(redAlpha * 170)}, 0, 0, ${0.7 + redAlpha * 0.25}) 100%)`;

    // Check death transition
    if (this.player.isDead) {
      this.deathDelayTimer += dt;
      if (this.deathDelayTimer >= 1.1) {
        this._triggerGameOver();
      }
      return;
    }

    // Check Exit victory
    if (this.level.exitTile) {
      const dExit = Math.hypot(this.level.exitTile.x - this.player.x, this.level.exitTile.y - this.player.y);
      if (dExit < 26) {
        this._triggerLevelComplete();
        return;
      }
    }

    this._updateHUD(dangerLevel);
  }

  _updateHUD(dangerLevel) {
    const p = this.player;
    document.getElementById('hp-bar').style.width = `${p.health}%`;
    document.getElementById('hp-text').textContent = Math.ceil(p.health);
    document.getElementById('bat-bar').style.width = `${p.battery}%`;
    document.getElementById('bat-text').textContent = `${Math.ceil(p.battery)}%`;
    document.getElementById('sta-bar').style.width = `${p.stamina}%`;
    document.getElementById('sta-text').textContent = Math.ceil(p.stamina);

    // Inventory chips
    const invEl = document.getElementById('inventory-strip');
    const counts = {};
    for (const item of p.inventory) counts[item] = (counts[item] || 0) + 1;
    invEl.innerHTML = Object.entries(counts)
      .map(([name, cnt]) => `<span class="inv-chip">${name}${cnt > 1 ? ` ×${cnt}` : ''}</span>`)
      .join('');

    // Sound / Threat Indicator
    const levelVal = Math.max(p.noiseLevel, dangerLevel);
    const d1 = document.getElementById('noise-dot-1');
    const d2 = document.getElementById('noise-dot-2');
    const d3 = document.getElementById('noise-dot-3');
    const statusTxt = document.getElementById('sound-status-text');

    [d1, d2, d3].forEach((d) => {
      d.className = 'wave-dot';
    });

    if (dangerLevel > 0.65 || this.monster?.state === 'chase') {
      d1.classList.add('danger');
      d2.classList.add('danger');
      d3.classList.add('danger');
      statusTxt.textContent = 'HUNTED!';
      statusTxt.style.color = '#ff5a5a';
    } else if (levelVal > 0.45) {
      d1.classList.add('loud');
      d2.classList.add('loud');
      statusTxt.textContent = p.isListening ? 'LISTENING' : 'LOUD';
      statusTxt.style.color = '#f0b23a';
    } else if (levelVal > 0.12 || p.isListening) {
      d1.classList.add('active');
      statusTxt.textContent = p.isListening ? 'LISTENING' : 'STEP';
      statusTxt.style.color = '#65b6ed';
    } else {
      statusTxt.textContent = 'QUIET';
      statusTxt.style.color = '#8fa3b8';
    }

    // Interact prompt
    const inter = this._findNearestInteractable();
    const promptEl = document.getElementById('interact-prompt');
    const useBtn = document.getElementById('btn-interact');
    if (inter) {
      promptEl.textContent = `[E] ${inter.label}`;
      promptEl.classList.remove('hidden');
      useBtn.classList.add('highlight');
    } else {
      promptEl.classList.add('hidden');
      useBtn.classList.remove('highlight');
    }

    this._syncButtonStates();
  }

  _triggerGameOver() {
    this.state = 'gameover';
    this.audio.setAmbienceActive(false);
    this.audio.updateHeartbeat(0, 0);
    const hasCp = Boolean(this.activeCheckpoint);
    document.getElementById('gameover-checkpoint').classList.toggle('hidden', !hasCp);
    document.getElementById('gameover-reason').textContent =
      this.monster?.state === 'chase'
        ? 'The Hollow Stalker caught you in the darkness.'
        : 'You succumbed to injuries inside Sector G0247.';
    this._showScreen('screen-gameover');
  }

  _triggerLevelComplete() {
    this.state = 'victory';
    this.audio.setAmbienceActive(false);
    this.audio.updateHeartbeat(0, 0);
    this.audio.playStinger('victory');

    const lvlNum = this.level.id;
    const isFinal = this.currentLevelIndex === LEVELS.length - 1;

    const score = Math.max(
      400,
      Math.round(
        lvlNum * 1000 +
          this.player.battery * 8 +
          this.player.health * 5 +
          this.notesInLevel * 250 -
          this.levelElapsed * 3
      )
    );

    this.save.recordLevelResult(lvlNum, this.levelElapsed, score);
    if (!isFinal) {
      this.save.unlockLevel(lvlNum + 1);
      this.save.setContinueState({
        levelIndex: this.currentLevelIndex + 1,
        totalTime: this.totalCampaignTime
      });
    } else {
      this.save.clearContinueState();
    }

    if (lvlNum === 1) this.save.unlockAchievement('first_light');
    if (this.player.battery >= 55) this.save.unlockAchievement('battery_saver');
    if (isFinal) this.save.unlockAchievement('tunnel_survivor');

    document.getElementById('victory-tag').textContent = isFinal ? 'CAMPAIGN COMPLETE' : `SECTOR ${this.level.code} CLEARED`;
    document.getElementById('victory-title').textContent = isFinal ? 'ESCAPE SUCCESSFUL' : `${this.level.name} SURVIVED`;
    document.getElementById('victory-subtitle').textContent = isFinal
      ? 'You reached the surface elevator and escaped Tunnel G0247 alive.'
      : 'Descending deeper into the underground tunnel...';

    const statsEl = document.getElementById('victory-stats');
    statsEl.innerHTML = `
      <div class="stat-box"><div class="lbl">SURVIVAL TIME</div><div class="val">${this.levelElapsed.toFixed(1)}s</div></div>
      <div class="stat-box"><div class="lbl">SURVIVAL SCORE</div><div class="val">${score}</div></div>
      <div class="stat-box"><div class="lbl">BATTERY LEFT</div><div class="val">${Math.ceil(this.player.battery)}%</div></div>
      <div class="stat-box"><div class="lbl">HEALTH LEFT</div><div class="val">${Math.ceil(this.player.health)} HP</div></div>
    `;

    const nextBtn = document.getElementById('victory-next');
    nextBtn.textContent = isFinal ? 'PLAY AGAIN (LEVEL 1)' : 'NEXT LEVEL';
    this._showScreen('screen-victory');
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new DarkTunnelGame();
});
