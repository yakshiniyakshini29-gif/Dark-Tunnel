// Optimized 2D Canvas Renderer: Static Map Cache + Dynamic Horror Entities, Fog, Sound Ripples
import { TILE_SIZE } from './levels.js';

export class TunnelRenderer {
  constructor() {
    this.mapCanvas = document.createElement('canvas');
    this.mapCtx = this.mapCanvas.getContext('2d');
    this.cachedLevelId = -1;

    this.particles = [];
    this.ripples = [];
    this.soundEvents = [];
    this.shakeAmount = 0;
    this.gfxQuality = 'medium';

    this._initDust(55);
  }

  setQuality(quality) {
    this.gfxQuality = quality;
    const count = quality === 'low' ? 18 : quality === 'high' ? 85 : 48;
    this._initDust(count);
  }

  _initDust(count) {
    this.particles = [];
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * 1400,
        y: Math.random() * 900,
        vx: (Math.random() - 0.5) * 14,
        vy: (Math.random() - 0.5) * 10,
        r: 0.8 + Math.random() * 1.8,
        alpha: 0.1 + Math.random() * 0.28
      });
    }
  }

  addShake(amount) {
    this.shakeAmount = Math.min(16, Math.max(this.shakeAmount, amount));
  }

  addRipple(x, y, maxR = 26, color = 'rgba(130, 175, 220, 0.45)') {
    this.ripples.push({ x, y, r: 4, maxR, alpha: 0.75, color });
  }

  addSoundWave(x, y, maxDist, kind = 'generic') {
    this.soundEvents.push({ x, y, r: 8, maxDist, kind, life: 1.0 });
  }

  buildStaticMap(level) {
    this.mapCanvas.width = level.width;
    this.mapCanvas.height = level.height;
    const ctx = this.mapCtx;

    // Base dark concrete
    ctx.fillStyle = '#0c1016';
    ctx.fillRect(0, 0, level.width, level.height);

    for (let r = 0; r < level.rows; r++) {
      for (let c = 0; c < level.cols; c++) {
        const t = level.grid[r][c];
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;

        if (t === 'wall') {
          ctx.fillStyle = '#181e27';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = '#10141c';
          ctx.fillRect(x + 3, y + 3, TILE_SIZE - 6, TILE_SIZE - 6);
          ctx.strokeStyle = '#252e3c';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
          // Subtle brick/panel seam
          if ((r + c) % 3 === 0) {
            ctx.strokeStyle = 'rgba(0,0,0,0.45)';
            ctx.beginPath();
            ctx.moveTo(x + 8, y + 14);
            ctx.lineTo(x + TILE_SIZE - 10, y + 30);
            ctx.stroke();
          }
        } else {
          // Floor slab variation
          ctx.fillStyle = (r + c) % 2 === 0 ? '#11161f' : '#0f141c';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          ctx.strokeStyle = 'rgba(30, 39, 51, 0.32)';
          ctx.strokeRect(x + 0.5, y + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);

          if (t === 'puddle') {
            ctx.fillStyle = 'rgba(20, 42, 66, 0.55)';
            ctx.beginPath();
            ctx.ellipse(x + 24, y + 24, 19, 14, (r + c) * 0.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(95, 145, 195, 0.25)';
            ctx.stroke();
          } else if (t === 'track_h') {
            // Sleepers
            ctx.fillStyle = '#261e19';
            for (let s = 6; s < TILE_SIZE; s += 14) {
              ctx.fillRect(x + s, y + 9, 6, TILE_SIZE - 18);
            }
            // Steel rails
            ctx.fillStyle = '#535e6d';
            ctx.fillRect(x, y + 14, TILE_SIZE, 3);
            ctx.fillRect(x, y + TILE_SIZE - 17, TILE_SIZE, 3);
          } else if (t === 'track_v') {
            ctx.fillStyle = '#261e19';
            for (let s = 6; s < TILE_SIZE; s += 14) {
              ctx.fillRect(x + 9, y + s, TILE_SIZE - 18, 6);
            }
            ctx.fillStyle = '#535e6d';
            ctx.fillRect(x + 14, y, 3, TILE_SIZE);
            ctx.fillRect(x + TILE_SIZE - 17, y, 3, TILE_SIZE);
          } else if (t === 'exit') {
            ctx.fillStyle = '#12271c';
            ctx.fillRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
            ctx.strokeStyle = '#38a169';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 5, y + 5, TILE_SIZE - 10, TILE_SIZE - 10);
            ctx.fillStyle = '#6ee7b7';
            ctx.font = 'bold 10px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('EXIT', x + 24, y + 27);
          }
        }
      }
    }

    // Decals: Blood stains & creepy symbols / warning signs
    for (const d of level.decals) {
      ctx.save();
      ctx.translate(d.x, d.y);
      if (d.type === 'blood') {
        ctx.rotate(d.rot);
        ctx.fillStyle = 'rgba(115, 14, 18, 0.72)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(11, 5, 4, 0, Math.PI * 2);
        ctx.arc(-10, -4, 3, 0, Math.PI * 2);
        ctx.fill();
        // Scratched symbol
        ctx.strokeStyle = 'rgba(170, 26, 26, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.moveTo(-12, -12);
        ctx.lineTo(12, 12);
        ctx.stroke();
      } else if (d.type === 'warning') {
        ctx.fillStyle = '#594216';
        ctx.fillRect(-16, -9, 32, 18);
        ctx.strokeStyle = '#c99326';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-16, -9, 32, 18);
        ctx.fillStyle = '#f2c14e';
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(d.label, 0, 3);
      }
      ctx.restore();
    }

    this.cachedLevelId = level.id;
  }

  updateEffects(dt, viewW, viewH) {
    if (this.shakeAmount > 0) {
      this.shakeAmount = Math.max(0, this.shakeAmount - dt * 28);
    }
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < 0) p.x += viewW;
      if (p.x > viewW) p.x -= viewW;
      if (p.y < 0) p.y += viewH;
      if (p.y > viewH) p.y -= viewH;
    }
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += dt * 42;
      rp.alpha -= dt * 1.1;
      if (rp.alpha <= 0 || rp.r >= rp.maxR) this.ripples.splice(i, 1);
    }
    for (let i = this.soundEvents.length - 1; i >= 0; i--) {
      const se = this.soundEvents[i];
      se.r += dt * 140;
      se.life -= dt * 1.15;
      if (se.life <= 0) this.soundEvents.splice(i, 1);
    }
  }

  render(ctx, viewW, viewH, level, player, monster, lighting, time) {
    if (this.cachedLevelId !== level.id) {
      this.buildStaticMap(level);
    }

    // Smooth camera centered on player, clamped nicely
    const shakeX = (Math.random() - 0.5) * this.shakeAmount;
    const shakeY = (Math.random() - 0.5) * this.shakeAmount;
    const camX = player.x - viewW / 2 + shakeX;
    const camY = player.y - viewH / 2 + shakeY;

    ctx.clearRect(0, 0, viewW, viewH);
    ctx.fillStyle = '#040507';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.translate(-camX, -camY);

    // 1. Static cached tunnel geometry
    ctx.drawImage(this.mapCanvas, 0, 0);

    // 2. Doors (locked rusty blast doors)
    for (const d of level.doors) {
      if (d.open) continue;
      ctx.fillStyle = '#3d2522';
      ctx.fillRect(d.x - 22, d.y - 22, 44, 44);
      ctx.strokeStyle = '#993d33';
      ctx.lineWidth = 2;
      ctx.strokeRect(d.x - 20, d.y - 20, 40, 40);
      ctx.fillStyle = '#d9534f';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('LOCKED', d.x, d.y + 3);
    }

    // 3. Lockers & Dark Alcoves
    for (const l of level.lockers) {
      ctx.fillStyle = '#25303d';
      ctx.fillRect(l.x - 16, l.y - 18, 32, 36);
      ctx.strokeStyle = '#53677d';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(l.x - 16, l.y - 18, 32, 36);
      // Locker vents
      ctx.strokeStyle = '#10161e';
      for (let v = -10; v <= -2; v += 4) {
        ctx.beginPath();
        ctx.moveTo(l.x - 9, l.y + v);
        ctx.lineTo(l.x + 9, l.y + v);
        ctx.stroke();
      }
    }

    for (const a of level.alcoves) {
      ctx.fillStyle = 'rgba(5, 7, 11, 0.72)';
      ctx.beginPath();
      ctx.arc(a.x, a.y, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(72, 94, 120, 0.4)';
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 4. Checkpoints
    for (const cp of level.checkpoints) {
      ctx.fillStyle = cp.activated ? '#2dd4bf' : '#d99b26';
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = cp.activated ? 'rgba(45, 212, 191, 0.4)' : 'rgba(217, 155, 38, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, 13 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 5. Puzzles
    for (const puz of level.puzzles) {
      ctx.fillStyle = puz.solved ? '#173b27' : '#2a1d19';
      ctx.fillRect(puz.x - 15, puz.y - 15, 30, 30);
      ctx.strokeStyle = puz.solved ? '#4ade80' : '#f59e0b';
      ctx.lineWidth = 2;
      ctx.strokeRect(puz.x - 15, puz.y - 15, 30, 30);
      ctx.fillStyle = puz.solved ? '#86efac' : '#fcd34d';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(puz.solved ? 'ON' : 'PWR', puz.x, puz.y + 3);
    }

    // 6. Collectible items
    for (const item of level.items) {
      if (item.collected) continue;
      const bob = Math.sin(time * 3.5 + item.x) * 2;
      ctx.save();
      ctx.translate(item.x, item.y + bob);
      if (item.type === 'battery') {
        ctx.fillStyle = '#e5b82e';
        ctx.fillRect(-6, -9, 12, 18);
        ctx.fillStyle = '#9aa8b8';
        ctx.fillRect(-3, -12, 6, 3);
      } else if (item.type === 'key') {
        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath();
        ctx.arc(-4, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(0, -2, 11, 4);
        ctx.fillRect(7, 2, 3, 4);
      } else if (item.type === 'note') {
        ctx.fillStyle = '#e6dec5';
        ctx.fillRect(-7, -9, 14, 18);
        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-4, -4);
        ctx.lineTo(4, -4);
        ctx.moveTo(-4, 1);
        ctx.lineTo(4, 1);
        ctx.stroke();
      } else if (item.type === 'medkit') {
        ctx.fillStyle = '#e5e7eb';
        ctx.fillRect(-9, -7, 18, 14);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-2, -5, 4, 10);
        ctx.fillRect(-5, -2, 10, 4);
      }
      ctx.restore();
    }

    // 7. Water splash ripples
    for (const rp of this.ripples) {
      ctx.strokeStyle = rp.color.replace(/[\d.]+\)$/, `${rp.alpha})`);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 8. Monster (drawn with visibility fade into darkness)
    if (monster) {
      this._drawMonster(ctx, monster, time);
    }

    // 9. Player
    this._drawPlayer(ctx, player);

    // 10. Flickering fluorescent fixture bars
    for (const fl of level.lights) {
      const wave = Math.sin(time * 13 + fl.phase) * Math.sin(time * 5.7 + fl.phase * 2);
      const on = fl.broken ? wave > 0.55 : wave > -0.75;
      ctx.fillStyle = on ? '#cce6ff' : '#2a3442';
      ctx.fillRect(fl.x - 10, fl.y - 3, 20, 6);
    }

    ctx.restore();

    // 11. Dynamic Darkness & Raycasted Flashlight Mask
    const monsterDist = monster ? Math.hypot(monster.x - player.x, monster.y - player.y) : 9999;
    const monsterNearness = monster ? Math.max(0, 1 - monsterDist / 260) : 0;
    lighting.renderDarkness(ctx, viewW, viewH, camX, camY, level, player, time, monsterNearness);

    // 12. Above-darkness horror effects: glowing monster eyes if close/chasing, dust, fog, sound detection arcs!
    if (monster && (monster.visibility > 0.08 || (monster.state === 'chase' && monsterDist < 320))) {
      const mx = monster.x - camX;
      const my = monster.y - camY;
      const eyeAlpha = Math.max(monster.visibility, monster.state === 'chase' ? 0.78 : 0);
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(monster.angle);
      ctx.fillStyle = `rgba(255, 45, 45, ${eyeAlpha})`;
      ctx.shadowColor = '#ff1a1a';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(9, -4.5, 2.3, 0, Math.PI * 2);
      ctx.arc(9, 4.5, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating dust & subtle fog overlay
    if (this.gfxQuality !== 'low') {
      ctx.save();
      for (const p of this.particles) {
        ctx.fillStyle = `rgba(180, 200, 225, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 13. Sound Detection Directional Arcs & Ripples (visible even in darkness!)
    this._drawSoundDetectionOverlay(ctx, viewW, viewH, camX, camY, player, monster);
  }

  _drawPlayer(ctx, player) {
    ctx.save();
    ctx.translate(player.x, player.y);

    if (player.isDead) {
      ctx.rotate(player.deathProgress * 1.4);
      ctx.fillStyle = '#5c2020';
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (player.isHiding) {
      ctx.globalAlpha = 0.45;
    }

    ctx.rotate(player.angle);
    const bob = Math.sin(player.animPhase) * (player.isSprinting ? 3.2 : 1.6);

    // Legs / stride
    ctx.fillStyle = '#24303f';
    ctx.beginPath();
    ctx.arc(bob, -7, 4.5, 0, Math.PI * 2);
    ctx.arc(-bob, 7, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Shoulders / jacket
    ctx.fillStyle = player.hurtFlash > 0.2 ? '#992b2b' : '#3a4f66';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Arm & Flashlight
    ctx.fillStyle = '#526b85';
    ctx.fillRect(4, 3, 11, 4);
    ctx.fillStyle = '#9aa8b8';
    ctx.fillRect(12, 2.5, 6, 5);

    // Head
    ctx.fillStyle = '#c4b4a3';
    ctx.beginPath();
    ctx.arc(1, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawMonster(ctx, monster, time) {
    if (monster.visibility <= 0.02) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, monster.visibility);
    ctx.translate(monster.x, monster.y);
    ctx.rotate(monster.angle);

    const twitch = Math.sin(time * 24) * (monster.state === 'chase' ? 2.2 : 0.6);
    const limb = Math.sin(monster.animPhase) * 6;

    // Shadow wisps
    ctx.fillStyle = 'rgba(10, 8, 12, 0.78)';
    ctx.beginPath();
    ctx.arc(-4, 0, 18, 0, Math.PI * 2);
    ctx.fill();

    // Elongated clawed arms
    ctx.strokeStyle = '#3b2429';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(14 + limb, -14);
    ctx.moveTo(0, 10);
    ctx.lineTo(14 - limb, 14);
    ctx.stroke();

    // Gaunt torso
    ctx.fillStyle = '#1e161b';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pale skull-like head
    ctx.fillStyle = '#8b7d7b';
    ctx.beginPath();
    ctx.arc(6, twitch * 0.5, 7.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawSoundDetectionOverlay(ctx, viewW, viewH, camX, camY, player, monster) {
    ctx.save();
    for (const se of this.soundEvents) {
      const dist = Math.hypot(se.x - player.x, se.y - player.y);
      const visibleRange = player.isListening ? 680 : 340;
      if (dist > visibleRange) continue;

      const sx = se.x - camX;
      const sy = se.y - camY;
      const isDanger = se.kind.startsWith('monster');
      const alpha = se.life * (player.isListening ? 0.75 : 0.35);

      ctx.strokeStyle = isDanger
        ? `rgba(235, 68, 68, ${alpha})`
        : `rgba(105, 185, 245, ${alpha})`;
      ctx.lineWidth = player.isListening ? 2 : 1.2;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.min(se.r, 54), 0, Math.PI * 2);
      ctx.stroke();

      // Directional arc indicator around player when listening!
      if (player.isListening && dist > 60) {
        const ang = Math.atan2(se.y - player.y, se.x - player.x);
        const px = player.x - camX;
        const py = player.y - camY;
        const ringR = 52;
        ctx.strokeStyle = isDanger
          ? `rgba(245, 72, 72, ${se.life * 0.9})`
          : `rgba(110, 190, 250, ${se.life * 0.7})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(px, py, ringR, ang - 0.25, ang + 0.25);
        ctx.stroke();
      }
    }

    // Active Listen Sonar Ring around player
    if (player.isListening) {
      const px = player.x - camX;
      const py = player.y - camY;
      const pulse = (performance.now() * 0.0018) % 1;
      ctx.strokeStyle = `rgba(101, 182, 237, ${(1 - pulse) * 0.38})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, py, 24 + pulse * 140, 0, Math.PI * 2);
      ctx.stroke();

      if (monster) {
        const md = Math.hypot(monster.x - player.x, monster.y - player.y);
        if (md < 650) {
          const ang = Math.atan2(monster.y - player.y, monster.x - player.x);
          ctx.fillStyle = 'rgba(255, 70, 70, 0.85)';
          ctx.beginPath();
          ctx.arc(px + Math.cos(ang) * 62, py + Math.sin(ang) * 62, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }
}
