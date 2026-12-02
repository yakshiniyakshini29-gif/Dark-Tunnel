// Supernatural Creature AI: Patrol, Listen, Investigate, Search Hiding Spots, Chase, Vanish
import { TILE_SIZE } from './levels.js';

export class StalkerMonster {
  constructor(x, y, level) {
    this.x = x;
    this.y = y;
    this.radius = 15;
    this.angle = 0;

    this.patrolSpeed = level.monsterSpeed || 96;
    this.chaseSpeed = level.monsterChaseSpeed || 168;
    this.visionRange = level.monsterVisionRange || 200;
    this.hearingScale = level.monsterHearingScale || 1.0;

    this.waypoints = level.waypoints && level.waypoints.length
      ? level.waypoints
      : [{ x, y }];
    this.wpIndex = 0;

    this.state = 'patrol'; // 'patrol' | 'investigate' | 'search' | 'chase'
    this.targetX = this.waypoints[0].x;
    this.targetY = this.waypoints[0].y;
    this.stateTimer = 0;
    this.searchSpot = null;
    this.sawPlayerHide = false;
    this.wasChasingOrSearching = false;

    this.path = [];
    this.repathTimer = 0;
    this.stepTimer = 0;
    this.breathTimer = 1.2;
    this.animPhase = 0;
    this.visibility = 0; // 0..1 based on light / proximity
    this.attackCooldown = 0;
    this.alertPulse = 0;
  }

  isWalkableTile(level, tx, ty) {
    if (tx < 0 || ty < 0 || tx >= level.cols || ty >= level.rows) return false;
    const t = level.grid[ty][tx];
    if (t === 'wall') return false;
    if (t === 'door') {
      const door = level.doors.find((d) => d.tx === tx && d.ty === ty);
      return door ? door.open : false;
    }
    return true;
  }

  computePath(level, destX, destY) {
    const startTx = Math.floor(this.x / TILE_SIZE);
    const startTy = Math.floor(this.y / TILE_SIZE);
    const goalTx = Math.floor(destX / TILE_SIZE);
    const goalTy = Math.floor(destY / TILE_SIZE);

    if (startTx === goalTx && startTy === goalTy) {
      return [{ x: destX, y: destY }];
    }

    const cols = level.cols;
    const rows = level.rows;
    const visited = new Uint8Array(cols * rows);
    const parent = new Int32Array(cols * rows).fill(-1);

    const startIdx = startTy * cols + startTx;
    const goalIdx = goalTy * cols + goalTx;
    const queue = [startIdx];
    visited[startIdx] = 1;

    const dirs = [
      [1, 0], [-1, 0], [0, 1], [0, -1]
    ];

    let found = false;
    let head = 0;
    while (head < queue.length) {
      const curr = queue[head++];
      if (curr === goalIdx) {
        found = true;
        break;
      }
      const cx = curr % cols;
      const cy = Math.floor(curr / cols);
      for (const [dx, dy] of dirs) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const nIdx = ny * cols + nx;
        if (visited[nIdx] || !this.isWalkableTile(level, nx, ny)) continue;
        visited[nIdx] = 1;
        parent[nIdx] = curr;
        queue.push(nIdx);
      }
    }

    if (!found) return [{ x: destX, y: destY }];

    const out = [];
    let cur = goalIdx;
    while (cur !== -1 && cur !== startIdx) {
      const tx = cur % cols;
      const ty = Math.floor(cur / cols);
      out.push({ x: (tx + 0.5) * TILE_SIZE, y: (ty + 0.5) * TILE_SIZE });
      cur = parent[cur];
    }
    out.reverse();
    return out;
  }

  hearSound(x, y, noiseRadius, audio, onSoundEvent) {
    const dist = Math.hypot(x - this.x, y - this.y);
    const effective = noiseRadius * this.hearingScale;
    if (dist > effective) return false;

    if (this.state !== 'chase') {
      this.targetX = x;
      this.targetY = y;
      this.path = [];
      this.repathTimer = 0;
      if (dist < 130 && noiseRadius >= 200) {
        this.state = 'chase';
        this.stateTimer = 4.5;
        audio?.playStinger('chase');
      } else {
        this.state = 'investigate';
        this.stateTimer = 5.5;
      }
      this.alertPulse = 1;
      onSoundEvent?.(this.x, this.y, 200, 'monster_alert');
    } else {
      // Update chase target if chasing
      this.targetX = x;
      this.targetY = y;
    }
    return true;
  }

  update(dt, level, player, lighting, audio, onSoundEvent, onEvadedSearch) {
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.alertPulse > 0) this.alertPulse = Math.max(0, this.alertPulse - dt * 1.5);

    const distToPlayer = Math.hypot(player.x - this.x, player.y - this.y);
    const hasLOS = !player.isDead && lighting.hasLineOfSight(level, this.x, this.y, player.x, player.y);

    // Visibility of player to monster
    let detectRange = player.flashlightOn ? this.visionRange * 1.32 : this.visionRange * 0.45;
    if (player.isHiding) {
      detectRange = player.flashlightOn ? 95 : (this.sawPlayerHide ? 85 : 0);
    }

    const canSeePlayer = hasLOS && distToPlayer <= detectRange;

    if (canSeePlayer && (!player.isHiding || player.flashlightOn || this.sawPlayerHide)) {
      if (this.state !== 'chase') {
        this.state = 'chase';
        this.wasChasingOrSearching = true;
        audio?.playStinger('chase');
      }
      this.targetX = player.x;
      this.targetY = player.y;
      this.stateTimer = 4.2;
      this.sawPlayerHide = false;
    } else if (this.state === 'chase') {
      // Did player just enter a hiding spot while monster had LOS?
      if (player.isHiding && hasLOS && distToPlayer < 170) {
        this.sawPlayerHide = true;
      }
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        // Look for nearby locker/alcove to search
        const nearbySpot = [...level.lockers, ...level.alcoves].find(
          (s) => Math.hypot(s.x - this.targetX, s.y - this.targetY) < 110
        );
        if (nearbySpot) {
          this.state = 'search';
          this.searchSpot = nearbySpot;
          this.targetX = nearbySpot.x;
          this.targetY = nearbySpot.y;
          this.stateTimer = 3.2;
        } else {
          this.state = 'patrol';
          this.wasChasingOrSearching = false;
        }
      }
    } else if (this.state === 'investigate') {
      this.stateTimer -= dt;
      if (Math.hypot(this.targetX - this.x, this.targetY - this.y) < 24 || this.stateTimer <= 0) {
        const nearbySpot = [...level.lockers, ...level.alcoves].find(
          (s) => Math.hypot(s.x - this.x, s.y - this.y) < 105
        );
        if (nearbySpot && Math.random() < 0.7) {
          this.state = 'search';
          this.wasChasingOrSearching = true;
          this.searchSpot = nearbySpot;
          this.targetX = nearbySpot.x;
          this.targetY = nearbySpot.y;
          this.stateTimer = 2.6;
        } else {
          this.state = 'patrol';
        }
      }
    } else if (this.state === 'search') {
      this.stateTimer -= dt;
      const dSpot = this.searchSpot ? Math.hypot(this.searchSpot.x - this.x, this.searchSpot.y - this.y) : 999;
      if (dSpot < 36) {
        // Inspecting hiding spot!
        if (player.isHiding && player.hideSpot === this.searchSpot && (player.flashlightOn || this.sawPlayerHide)) {
          this.state = 'chase';
          player.isHiding = false;
          player.hideSpot = null;
          this.sawPlayerHide = false;
          audio?.playStinger('chase');
        }
      }
      if (this.stateTimer <= 0) {
        if (this.wasChasingOrSearching && player.isHiding) {
          onEvadedSearch?.();
        }
        this.wasChasingOrSearching = false;
        this.searchSpot = null;
        this.sawPlayerHide = false;
        this.state = 'patrol';
      }
    }

    if (this.state === 'patrol') {
      const wp = this.waypoints[this.wpIndex];
      this.targetX = wp.x;
      this.targetY = wp.y;
      if (Math.hypot(wp.x - this.x, wp.y - this.y) < 24) {
        this.wpIndex = (this.wpIndex + 1) % this.waypoints.length;
      }
    }

    // Repath periodically
    this.repathTimer -= dt;
    if (this.repathTimer <= 0 || this.path.length === 0) {
      this.repathTimer = this.state === 'chase' ? 0.25 : 0.55;
      this.path = this.computePath(level, this.targetX, this.targetY);
    }

    // Move along path
    const speed = this.state === 'chase'
      ? this.chaseSpeed
      : this.state === 'investigate'
      ? this.patrolSpeed * 1.15
      : this.state === 'search'
      ? this.patrolSpeed * 0.78
      : this.patrolSpeed;

    const nextPt = this.path[0] || { x: this.targetX, y: this.targetY };
    const dx = nextPt.x - this.x;
    const dy = nextPt.y - this.y;
    const d = Math.hypot(dx, dy);

    if (d > 4) {
      const vx = (dx / d) * speed * dt;
      const vy = (dy / d) * speed * dt;
      this.x += vx;
      this.y += vy;
      const targetAng = Math.atan2(dy, dx);
      let diff = targetAng - this.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.angle += diff * Math.min(1, dt * 8);
      this.animPhase += dt * (this.state === 'chase' ? 12 : 6);
    } else if (this.path.length > 1) {
      this.path.shift();
    }

    // Attack player on contact
    if (!player.isDead && !player.isHiding && distToPlayer < this.radius + player.radius + 6 && this.attackCooldown <= 0) {
      player.takeDamage(35, audio);
      this.attackCooldown = 1.25;
      return { hitPlayer: true };
    }

    // Audio footsteps & breathing
    const stepInt = this.state === 'chase' ? 0.28 : 0.55;
    this.stepTimer -= dt;
    if (this.stepTimer <= 0) {
      this.stepTimer = stepInt;
      const dragging = this.state !== 'chase' && Math.random() < 0.45;
      audio?.playMonsterStep(this.x, this.y, player.x, player.y, dragging);
      onSoundEvent?.(this.x, this.y, this.state === 'chase' ? 280 : 185, 'monster_step');
    }

    this.breathTimer -= dt;
    if (this.breathTimer <= 0) {
      this.breathTimer = this.state === 'chase' ? 1.1 : 2.3 + Math.random() * 1.4;
      audio?.playMonsterBreath(this.x, this.y, player.x, player.y, this.state === 'chase');
      onSoundEvent?.(this.x, this.y, 175, 'monster_breath');
    }

    // Disappear into darkness unless illuminated by player's light or very close
    let targetVis = 0;
    if (hasLOS) {
      if (player.flashlightOn && player.battery > 0 && distToPlayer < 290) {
        const angToM = Math.atan2(this.y - player.y, this.x - player.x);
        let diff = angToM - player.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) < 0.62) {
          targetVis = 1 - Math.max(0, (distToPlayer - 120) / 210);
        }
      }
      if (distToPlayer < 75) {
        targetVis = Math.max(targetVis, 1 - distToPlayer / 90);
      }
    }
    this.visibility += (targetVis - this.visibility) * Math.min(1, dt * 8);

    return { hitPlayer: false };
  }
}
