// Player Controller: Movement, Stealth, Stamina, Battery, Hiding, and Animations
import { TILE_SIZE } from './levels.js';

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 13;
    this.angle = 0;

    this.health = 100;
    this.maxHealth = 100;
    this.stamina = 100;
    this.maxStamina = 100;
    this.battery = 100;
    this.maxBattery = 100;

    this.flashlightOn = true;
    this.isSprinting = false;
    this.isSneaking = false;
    this.isListening = false;
    this.isHiding = false;
    this.hideSpot = null;
    this.isDead = false;

    this.walkSpeed = 128;
    this.sprintSpeed = 208;
    this.sneakSpeed = 76;

    this.inventory = [];
    this.noiseLevel = 0; // 0..1 for HUD
    this.noiseRadius = 0;
    this.stepTimer = 0;
    this.animPhase = 0;
    this.hurtFlash = 0;
    this.deathProgress = 0;
    this.invulnTimer = 0;
  }

  toggleFlashlight(audio) {
    if (this.isDead) return;
    if (this.battery <= 0) {
      this.flashlightOn = false;
      audio?.playFlashlightClick(false);
      return false;
    }
    this.flashlightOn = !this.flashlightOn;
    audio?.playFlashlightClick(this.flashlightOn);
    return true;
  }

  isSolidAt(level, wx, wy) {
    const tx = Math.floor(wx / TILE_SIZE);
    const ty = Math.floor(wy / TILE_SIZE);
    if (tx < 0 || ty < 0 || tx >= level.cols || ty >= level.rows) return true;
    const t = level.grid[ty][tx];
    if (t === 'wall') return true;
    if (t === 'door') {
      const door = level.doors.find((d) => d.tx === tx && d.ty === ty);
      return door ? !door.open : true;
    }
    return false;
  }

  canMoveTo(level, nx, ny) {
    const r = this.radius;
    const pts = [
      [nx - r, ny - r],
      [nx + r, ny - r],
      [nx - r, ny + r],
      [nx + r, ny + r]
    ];
    for (const [px, py] of pts) {
      if (this.isSolidAt(level, px, py)) return false;
    }
    return true;
  }

  getSurface(level) {
    const tx = Math.floor(this.x / TILE_SIZE);
    const ty = Math.floor(this.y / TILE_SIZE);
    if (tx < 0 || ty < 0 || tx >= level.cols || ty >= level.rows) return 'concrete';
    const t = level.grid[ty][tx];
    if (t === 'puddle') return 'puddle';
    if (t === 'track_h' || t === 'track_v') return 'track';
    return 'concrete';
  }

  update(dt, input, level, audio, onEmitNoise, onSplash) {
    if (this.isDead) {
      this.deathProgress = Math.min(1, this.deathProgress + dt * 1.8);
      this.noiseLevel = 0;
      this.noiseRadius = 0;
      return;
    }

    if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.5);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    // Battery drain
    if (this.flashlightOn && this.battery > 0) {
      this.battery = Math.max(0, this.battery - level.batteryDrainRate * dt);
      if (this.battery === 0) {
        this.flashlightOn = false;
        audio?.playFlashlightClick(false);
      }
    }

    if (this.isHiding && this.hideSpot) {
      this.x += (this.hideSpot.x - this.x) * Math.min(1, dt * 12);
      this.y += (this.hideSpot.y - this.y) * Math.min(1, dt * 12);
      this.stamina = Math.min(this.maxStamina, this.stamina + 20 * dt);
      this.noiseLevel = Math.max(0, this.noiseLevel - dt * 2.5);
      this.noiseRadius = 0;
      return;
    }

    const mag = Math.hypot(input.moveX, input.moveY);
    const moving = mag > 0.08;

    // Sprint logic
    const wantsSprint = input.sprint && moving && !this.isListening && this.stamina > 4;
    this.isSprinting = wantsSprint;
    if (this.isSprinting) {
      this.stamina = Math.max(0, this.stamina - 28 * dt);
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + (moving ? 11 : 19) * dt);
    }

    // Sneak if slight joystick tilt or listening
    this.isSneaking = moving && !this.isSprinting && (mag < 0.56 || this.isListening);

    let speed = this.walkSpeed;
    if (this.isSprinting) speed = this.sprintSpeed;
    else if (this.isSneaking) speed = this.sneakSpeed;
    if (this.isListening) speed *= 0.72;

    if (moving) {
      const nx = input.moveX / Math.max(1, mag);
      const ny = input.moveY / Math.max(1, mag);
      const vx = nx * speed * Math.min(1, mag) * dt;
      const vy = ny * speed * Math.min(1, mag) * dt;

      if (this.canMoveTo(level, this.x + vx, this.y)) {
        this.x += vx;
      }
      if (this.canMoveTo(level, this.x, this.y + vy)) {
        this.y += vy;
      }

      if (input.aimAngle === null) {
        // Smooth turn toward movement vector on mobile
        const targetAng = Math.atan2(ny, nx);
        let diff = targetAng - this.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.angle += diff * Math.min(1, dt * 12);
      }

      this.animPhase += dt * (this.isSprinting ? 14 : this.isSneaking ? 6 : 9);

      // Footsteps & surface noise
      const surface = this.getSurface(level);
      const stepInterval = this.isSprinting ? 0.25 : this.isSneaking ? 0.55 : 0.39;
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = stepInterval;
        audio?.playFootstep(surface, this.isSprinting, this.isSneaking);

        let baseNoise = this.isSprinting ? 260 : this.isSneaking ? 44 : 115;
        if (surface === 'puddle') {
          baseNoise *= 1.65;
          onSplash?.(this.x, this.y);
        }
        this.noiseRadius = baseNoise;
        this.noiseLevel = Math.min(1, baseNoise / 300);
        onEmitNoise?.(this.x, this.y, baseNoise);
      }
    } else {
      this.noiseLevel = Math.max(0, this.noiseLevel - dt * 2.4);
      this.noiseRadius = Math.max(0, this.noiseRadius - dt * 240);
      this.stepTimer = 0.08;
    }

    if (input.aimAngle !== null) {
      this.angle = input.aimAngle;
    }
  }

  takeDamage(amount, audio) {
    if (this.isDead || this.invulnTimer > 0) return false;
    this.health = Math.max(0, this.health - amount);
    this.hurtFlash = 1.0;
    this.invulnTimer = 1.05;
    if (this.health <= 0) {
      this.isDead = true;
      this.flashlightOn = false;
      audio?.playStinger('death');
    } else {
      audio?.playStinger('hurt');
    }
    return true;
  }
}
