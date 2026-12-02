// Dynamic 2D Raycast Flashlight & Darkness Mask Renderer
import { TILE_SIZE } from './levels.js';

export class LightingSystem {
  constructor() {
    this.darkCanvas = document.createElement('canvas');
    this.darkCtx = this.darkCanvas.getContext('2d');
    this.scale = 0.85;
  }

  setQuality(quality) {
    this.scale = quality === 'low' ? 0.55 : quality === 'high' ? 1.0 : 0.8;
  }

  isOpaque(level, wx, wy) {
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

  castRay(level, ox, oy, angle, maxDist) {
    const step = 8;
    const dx = Math.cos(angle) * step;
    const dy = Math.sin(angle) * step;
    let x = ox;
    let y = oy;
    let dist = 0;
    while (dist < maxDist) {
      x += dx;
      y += dy;
      dist += step;
      if (this.isOpaque(level, x, y)) {
        // Binary refine once for crisp wall edge
        let rx = x - dx * 0.5;
        let ry = y - dy * 0.5;
        if (this.isOpaque(level, rx, ry)) {
          return { x: rx, y: ry, dist: dist - step * 0.5 };
        }
        return { x, y, dist };
      }
    }
    return { x: ox + Math.cos(angle) * maxDist, y: oy + Math.sin(angle) * maxDist, dist: maxDist };
  }

  hasLineOfSight(level, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) return true;
    const steps = Math.ceil(dist / 12);
    const sx = dx / steps;
    const sy = dy / steps;
    for (let i = 1; i < steps; i++) {
      if (this.isOpaque(level, x1 + sx * i, y1 + sy * i)) return false;
    }
    return true;
  }

  renderDarkness(mainCtx, viewW, viewH, camX, camY, level, player, time, monsterNearness) {
    const w = Math.max(1, Math.floor(viewW * this.scale));
    const h = Math.max(1, Math.floor(viewH * this.scale));
    if (this.darkCanvas.width !== w || this.darkCanvas.height !== h) {
      this.darkCanvas.width = w;
      this.darkCanvas.height = h;
    }

    const dctx = this.darkCtx;
    const s = this.scale;
    dctx.save();
    dctx.setTransform(1, 0, 0, 1, 0, 0);

    // Base darkness opacity (nearly pitch black)
    const darknessAlpha = 1 - (level.ambientLight || 0.03);
    dctx.globalCompositeOperation = 'source-over';
    dctx.fillStyle = `rgba(3, 4, 7, ${darknessAlpha})`;
    dctx.fillRect(0, 0, w, h);

    dctx.globalCompositeOperation = 'destination-out';

    const px = (player.x - camX) * s;
    const py = (player.y - camY) * s;

    // Tiny personal awareness aura even when flashlight is OFF (smaller if hiding)
    const auraRadius = (player.isHiding ? 28 : player.flashlightOn ? 64 : 36) * s;
    const auraGrad = dctx.createRadialGradient(px, py, 2, px, py, auraRadius);
    auraGrad.addColorStop(0, player.flashlightOn ? 'rgba(0,0,0,0.92)' : 'rgba(0,0,0,0.48)');
    auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = auraGrad;
    dctx.beginPath();
    dctx.arc(px, py, auraRadius, 0, Math.PI * 2);
    dctx.fill();

    // Flashlight cone with flicker & wall shadow casting
    let beamStrength = 0;
    if (player.flashlightOn && player.battery > 0 && !player.isDead) {
      beamStrength = 1;
      if (player.battery < 22) {
        const flicker = Math.sin(time * 34) * Math.cos(time * 19);
        beamStrength = flicker > -0.35 ? 0.85 : 0.18;
      } else if (monsterNearness > 0.65 && Math.sin(time * 28) > 0.82) {
        beamStrength = 0.3;
      }

      const maxRange = player.isHiding ? 130 : 290;
      const coneHalf = player.isHiding ? 0.25 : 0.56;
      const rayCount = this.scale < 0.7 ? 28 : 42;

      dctx.save();
      dctx.beginPath();
      dctx.moveTo(px, py);
      for (let i = 0; i <= rayCount; i++) {
        const ang = player.angle - coneHalf + (i / rayCount) * (coneHalf * 2);
        const hit = this.castRay(level, player.x, player.y, ang, maxRange);
        dctx.lineTo((hit.x - camX) * s, (hit.y - camY) * s);
      }
      dctx.closePath();

      const coneGrad = dctx.createRadialGradient(px, py, 8 * s, px, py, maxRange * s);
      coneGrad.addColorStop(0, `rgba(0,0,0,${0.98 * beamStrength})`);
      coneGrad.addColorStop(0.55, `rgba(0,0,0,${0.86 * beamStrength})`);
      coneGrad.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = coneGrad;
      dctx.fill();
      dctx.restore();
    }

    // Tunnel flickering fluorescent lights
    for (const fl of level.lights) {
      const fx = (fl.x - camX) * s;
      const fy = (fl.y - camY) * s;
      if (fx < -160 || fy < -160 || fx > w + 160 || fy > h + 160) continue;

      const wave = Math.sin(time * 13 + fl.phase) * Math.sin(time * 5.7 + fl.phase * 2);
      const on = fl.broken ? wave > 0.55 : wave > -0.75;
      if (!on) continue;

      const rad = fl.radius * s * (fl.broken ? 0.78 : 1.0);
      const lg = dctx.createRadialGradient(fx, fy, 4, fx, fy, rad);
      lg.addColorStop(0, 'rgba(0,0,0,0.82)');
      lg.addColorStop(0.55, 'rgba(0,0,0,0.38)');
      lg.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = lg;
      dctx.beginPath();
      dctx.arc(fx, fy, rad, 0, Math.PI * 2);
      dctx.fill();
    }

    // Subtle checkpoint lantern & exit beacon glow
    for (const cp of level.checkpoints) {
      const cx = (cp.x - camX) * s;
      const cy = (cp.y - camY) * s;
      const rad = (cp.activated ? 86 : 52) * s;
      const cg = dctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
      cg.addColorStop(0, 'rgba(0,0,0,0.68)');
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = cg;
      dctx.beginPath();
      dctx.arc(cx, cy, rad, 0, Math.PI * 2);
      dctx.fill();
    }

    if (level.exitTile) {
      const ex = (level.exitTile.x - camX) * s;
      const ey = (level.exitTile.y - camY) * s;
      const er = 80 * s;
      const eg = dctx.createRadialGradient(ex, ey, 2, ex, ey, er);
      eg.addColorStop(0, 'rgba(0,0,0,0.65)');
      eg.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = eg;
      dctx.beginPath();
      dctx.arc(ex, ey, er, 0, Math.PI * 2);
      dctx.fill();
    }

    dctx.restore();

    // Composite darkness onto main canvas
    mainCtx.save();
    mainCtx.drawImage(this.darkCanvas, 0, 0, viewW, viewH);

    // Subtle warm/cold flashlight beam tint overlay
    if (beamStrength > 0.1) {
      mainCtx.globalCompositeOperation = 'screen';
      const bx = player.x - camX;
      const by = player.y - camY;
      const tint = mainCtx.createRadialGradient(bx, by, 10, bx, by, 260);
      tint.addColorStop(0, `rgba(180, 212, 245, ${0.1 * beamStrength})`);
      tint.addColorStop(1, 'rgba(0,0,0,0)');
      mainCtx.fillStyle = tint;
      mainCtx.beginPath();
      mainCtx.arc(bx, by, 260, 0, Math.PI * 2);
      mainCtx.fill();
    }
    mainCtx.restore();
  }
}
