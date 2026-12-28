/**
 * お年玉ダービー - High-DPI Canvas Track Renderer
 * Crisp emerald turf, Mt. Fuji sunrise backdrop, 紅白幕 grandstand, furlong poles,
 * opening starting gates, iconic ゴール板, animated vector horses & jockeys.
 */

import { RACE_DISTANCE_METERS, getCoatColor, getWakuColor } from './engine.js';

const WORLD_LENGTH = 3400; // px from start line (progress=0) to finish line (progress=1); 1馬身 ≈ 44px
const START_X = 240;
const FINISH_X = START_X + WORLD_LENGTH;

export class RaceRenderer {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 800;
    this.height = 360;
    this.dpr = 1;
    this.particles = [];
    this.theme = options.theme || 'light';
    this.cameraX = 0;
    this.lastRenderArgs = null;
    this.reducedMotionQuery =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    this.resize();
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(() => {
        this.resize();
        this.redrawLast();
      });
      this.ro.observe(canvas);
    }
  }

  destroy() {
    if (this.ro) {
      this.ro.disconnect();
      this.ro = null;
    }
  }

  isReducedMotion() {
    return Boolean(this.reducedMotionQuery && this.reducedMotionQuery.matches);
  }

  setTheme(theme) {
    this.theme = theme === 'dark' ? 'dark' : 'light';
    this.redrawLast();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(300, Math.round(rect.width));
    this.height = Math.max(220, Math.round(rect.height));
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
  }

  redrawLast() {
    if (!this.lastRenderArgs) return;
    if (this.lastRenderArgs.mode === 'pre') {
      this.renderPreRace(this.lastRenderArgs.horses, this.lastRenderArgs.pickedHorseId);
    } else if (this.lastRenderArgs.mode === 'snapshot') {
      this.renderSnapshot(this.lastRenderArgs.sim, this.lastRenderArgs.snapshot);
    }
  }

  clearParticles() {
    this.particles = [];
  }

  getLayout(horseCount) {
    const count = Math.max(2, Math.min(8, horseCount || 6));
    const skyH = Math.round(this.height * 0.25);
    const standH = Math.round(this.height * 0.13);
    const turfTop = skyH + standH;
    const turfBottom = this.height - 20;
    const turfH = Math.max(120, turfBottom - turfTop);
    const laneH = turfH / count;
    return { skyH, standH, turfTop, turfBottom, turfH, laneH, count };
  }

  computePalette() {
    const dark = this.theme === 'dark';
    return {
      skyTop: dark ? '#243B55' : '#9ED0EC',
      skyMid: dark ? '#4B6680' : '#DCEEF7',
      skyHorizon: dark ? '#A46A56' : '#FBEEDB',
      sun: dark ? '#F6B966' : '#FFF4C4',
      sunGlow: dark ? 'rgba(246, 185, 102, 0.28)' : 'rgba(255, 224, 130, 0.48)',
      fuji: dark ? '#40536E' : '#6483A1',
      fujiSnow: dark ? '#E2E8F0' : '#FFFFFF',
      cloud: dark ? 'rgba(255,244,230,0.18)' : 'rgba(255,255,255,0.78)',
      standBg: dark ? '#2A2F2D' : '#F2ECE1',
      standRoof: dark ? '#183C2B' : '#14452F',
      standShadow: dark ? '#1D2220' : '#D9D0C0',
      crowdColors: ['#D32F2F', '#1565C0', '#FBC02D', '#2E7D32', '#EF6C00', '#FFFFFF', '#7E57C2'],
      turfA: dark ? '#175437' : '#1D6B44',
      turfB: dark ? '#1C6240' : '#247B50',
      laneLine: 'rgba(255, 255, 255, 0.20)',
      rail: '#FFFFFF',
      railPost: dark ? '#CBD5E1' : '#E2E8F0',
      apron: dark ? '#123A27' : '#14452F',
      gold: '#F5C443',
      vermilion: '#C62828',
    };
  }

  renderPreRace(horses, pickedHorseId) {
    this.lastRenderArgs = { mode: 'pre', horses, pickedHorseId };
    this.clearParticles();
    const safeHorses = Array.isArray(horses) && horses.length > 0 ? horses : [];
    this.cameraX = 0;

    const states = safeHorses.map((h, idx) => ({
      id: h.id,
      gate: Number(h.gate) || idx + 1,
      name: h.name,
      odds: h.odds,
      style: h.style,
      coat: h.coat,
      progress: 0,
      speed: 0,
      surging: false,
      finished: false,
      liveRank: idx + 1,
    }));

    this.drawScene({
      time: 0,
      states,
      pickedHorseId,
      gateOpenFactor: 0,
      leaderProgress: 0,
      cameraX: 0,
      showPreBanner: true,
    });
  }

  renderSnapshot(sim, snapshot, extra = {}) {
    this.lastRenderArgs = { mode: 'snapshot', sim, snapshot, extra };
    const leaderP = snapshot.leaderProgress;
    const leaderWorldX = START_X + leaderP * WORLD_LENGTH;
    const photoFreezeProgress = extra?.photoFreezeProgress || 0;

    // Keep leader near ~64% of viewport on desktop, ~60% on narrow screens; clamp cleanly to finish line
    const anchorRatio = this.width < 520 ? 0.58 : 0.65;
    const maxCamera = FINISH_X + Math.min(200, this.width * 0.22) - this.width;
    let targetCam = leaderWorldX - this.width * anchorRatio;

    // Frame start nicely at t=0
    targetCam = Math.max(0, Math.min(Math.max(0, maxCamera), targetCam));

    // Gently pull camera back slightly if picked horse is close behind leader
    const pickedState = snapshot.states.find((s) => s.id === sim.pickedHorseId);
    if (pickedState && snapshot.phase === 'racing') {
      const pickedX = START_X + pickedState.progress * WORLD_LENGTH;
      const desiredMin = pickedX - this.width * 0.22;
      if (targetCam > desiredMin && leaderWorldX - desiredMin < this.width * 0.90) {
        targetCam = Math.max(0, desiredMin);
      }
    }

    if (snapshot.time <= 0.05) {
      this.cameraX = targetCam;
    } else {
      const alpha = this.isReducedMotion() ? 0.22 : 0.16;
      this.cameraX += (targetCam - this.cameraX) * alpha;
    }

    const gateOpenFactor = Math.min(1, snapshot.time / 0.45);

    // Emit turf particles behind hooves when moving (freeze particles during photo freeze)
    if (snapshot.phase === 'racing' && photoFreezeProgress <= 0 && !this.isReducedMotion()) {
      const layout = this.getLayout(snapshot.states.length);
      for (let i = 0; i < snapshot.states.length; i++) {
        const s = snapshot.states[i];
        const emitChance = s.inDuel ? 0.72 : s.surging ? 0.58 : 0.30;
        if (s.speed > 0.03 && Math.random() < emitChance) {
          const wx = START_X + s.progress * WORLD_LENGTH - 52;
          const wy = layout.turfTop + (i + 0.68) * layout.laneH + (Math.random() - 0.5) * 6;
          let color = '#523A24';
          if (s.inDuel && Math.random() < 0.42) {
            color = s.id === sim.pickedHorseId ? '#F5C443' : '#FDE68A';
          } else if (s.surging && Math.random() < 0.30) {
            color = '#F5C443';
          }
          this.particles.push({
            x: wx,
            y: wy,
            vx: -(45 + Math.random() * 80),
            vy: -(20 + Math.random() * 38),
            life: 0,
            maxLife: 0.36 + Math.random() * 0.25,
            size: s.inDuel ? 3.4 : s.surging ? 3.2 : 2.3,
            color,
          });
        }
      }
    }

    // Update existing particles
    if (photoFreezeProgress <= 0) {
      const nextParticles = [];
      for (const p of this.particles) {
        p.life += 0.016;
        if (p.life < p.maxLife) {
          p.x += p.vx * 0.016;
          p.y += p.vy * 0.016;
          p.vy += 120 * 0.016;
          nextParticles.push(p);
        }
      }
      this.particles = nextParticles.slice(-160);
    }

    this.drawScene({
      time: snapshot.time,
      states: snapshot.states,
      rankings: snapshot.rankings,
      pickedHorseId: sim.pickedHorseId,
      gateOpenFactor,
      leaderProgress: leaderP,
      remainingMeters: snapshot.remainingMeters,
      displayClockLabel: snapshot.displayClockLabel,
      photoFinishZone: snapshot.photoFinishZone,
      duelIntensity: snapshot.duelIntensity || 0,
      duelType: snapshot.duelType || null,
      duelLabel: snapshot.duelLabel || '',
      photoFreezeProgress,
      phase: snapshot.phase,
      cameraX: this.cameraX,
      showPreBanner: false,
      winnerCrossed: snapshot.winnerCrossed,
    });
  }

  drawScene({
    time,
    states,
    rankings = [],
    pickedHorseId,
    gateOpenFactor,
    leaderProgress = 0,
    remainingMeters = 1600,
    displayClockLabel = '0:00.0',
    photoFinishZone = false,
    duelIntensity = 0,
    duelType = null,
    duelLabel = '',
    photoFreezeProgress = 0,
    phase = 'pre',
    cameraX,
    winnerCrossed = false,
  }) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const palette = this.computePalette();
    const layout = this.getLayout(states.length);
    const reduced = this.isReducedMotion();
    const leaderSX = rankings.length > 0
      ? START_X + rankings[0].progress * WORLD_LENGTH - cameraX
      : w * 0.6;
    const zoom = reduced ? 1 : 1 + duelIntensity * (w < 500 ? 0.07 : 0.11) + (photoFreezeProgress > 0 ? 0.06 : 0);

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Zoomed world layer (HUD, duel/photo pills, and vignette stay unscaled & razor sharp)
    ctx.save();
    if (zoom > 1.001) {
      const pivotX = Math.max(w * 0.35, Math.min(w * 0.75, leaderSX));
      const pivotY = layout.turfTop + layout.turfH * 0.52;
      ctx.translate(pivotX, pivotY);
      ctx.scale(zoom, zoom);
      ctx.translate(-pivotX, -pivotY);
    }

    // 1. Sky Gradient with 初日の出 glow
    const skyGrad = ctx.createLinearGradient(0, 0, 0, layout.skyH + 14);
    skyGrad.addColorStop(0, palette.skyTop);
    skyGrad.addColorStop(0.65, palette.skyMid);
    skyGrad.addColorStop(1, palette.skyHorizon);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, layout.skyH + 16);

    // Subtle rising sun
    const sunX = w * 0.78 - (reduced ? 0 : cameraX * 0.015);
    const sunY = layout.skyH * 0.76;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, layout.skyH * 0.9);
    sunGlow.addColorStop(0, palette.sunGlow);
    sunGlow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, layout.skyH * 0.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = palette.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, Math.max(16, layout.skyH * 0.23), 0, Math.PI * 2);
    ctx.fill();

    // Soft parallax clouds
    ctx.fillStyle = palette.cloud;
    const cloudOffset = reduced ? 0 : cameraX * 0.04;
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 290 + 110 - cloudOffset) % (w + 260) + (w + 260)) % (w + 260) - 130;
      const cy = 18 + (i % 2) * 20;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 42, 11, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 22, cy - 5, 26, 10, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 22, cy + 2, 24, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Iconic Mt. Fuji Silhouette (parallax)
    const fujiX = w * 0.56 - (reduced ? 0 : cameraX * 0.06);
    const fujiBaseY = layout.skyH + 6;
    const fujiH = Math.max(46, layout.skyH * 0.86);
    const fujiHalfW = fujiH * 1.9;
    ctx.fillStyle = palette.fuji;
    ctx.beginPath();
    ctx.moveTo(fujiX - fujiHalfW, fujiBaseY);
    ctx.quadraticCurveTo(fujiX - fujiHalfW * 0.35, fujiBaseY - fujiH * 0.35, fujiX - fujiHalfW * 0.14, fujiBaseY - fujiH);
    ctx.lineTo(fujiX + fujiHalfW * 0.14, fujiBaseY - fujiH);
    ctx.quadraticCurveTo(fujiX + fujiHalfW * 0.35, fujiBaseY - fujiH * 0.35, fujiX + fujiHalfW, fujiBaseY);
    ctx.closePath();
    ctx.fill();

    // Snow cap
    ctx.fillStyle = palette.fujiSnow;
    ctx.beginPath();
    ctx.moveTo(fujiX - fujiHalfW * 0.14, fujiBaseY - fujiH);
    ctx.lineTo(fujiX + fujiHalfW * 0.14, fujiBaseY - fujiH);
    ctx.lineTo(fujiX + fujiHalfW * 0.34, fujiBaseY - fujiH * 0.62);
    ctx.lineTo(fujiX + fujiHalfW * 0.15, fujiBaseY - fujiH * 0.69);
    ctx.lineTo(fujiX, fujiBaseY - fujiH * 0.58);
    ctx.lineTo(fujiX - fujiHalfW * 0.15, fujiBaseY - fujiH * 0.69);
    ctx.lineTo(fujiX - fujiHalfW * 0.34, fujiBaseY - fujiH * 0.62);
    ctx.closePath();
    ctx.fill();

    // 2. Grandstand with festive New Year 紅白幕
    const standY = layout.skyH;
    const standH = layout.standH;
    ctx.fillStyle = palette.standBg;
    ctx.fillRect(0, standY, w, standH);

    // Roof eaves
    ctx.fillStyle = palette.standRoof;
    ctx.fillRect(0, standY - 5, w, 12);
    ctx.fillStyle = palette.gold;
    ctx.fillRect(0, standY + 7, w, 2);

    // Scrolling grandstand columns & crowd silhouettes
    const bayW = 90;
    const standScroll = reduced ? 0 : cameraX * 0.42;
    const firstBay = Math.floor(standScroll / bayW) - 1;
    const lastBay = firstBay + Math.ceil(w / bayW) + 3;

    for (let b = firstBay; b <= lastBay; b++) {
      const bx = b * bayW - standScroll;
      ctx.fillStyle = palette.standShadow;
      ctx.fillRect(bx, standY + 9, 4, standH - 9);

      // Stylized cheerful crowd dots (bounce & wave flags during stretch battles!)
      const seed = Math.abs(b * 37);
      const cheering = phase === 'racing' && leaderProgress > 0.65 && !reduced;
      for (let c = 0; c < 6; c++) {
        const dotX = bx + 12 + c * 12;
        const bounce = cheering
          ? Math.sin(time * 10 + b * 1.7 + c) * 2.2 * (0.45 + duelIntensity * 0.8)
          : 0;
        const dotY = standY + standH * 0.48 + ((seed + c * 11) % 7) - 3 + bounce;
        const col = palette.crowdColors[(seed + c * 3) % palette.crowdColors.length];
        ctx.fillStyle = col;
        ctx.globalAlpha = cheering ? 0.88 : 0.68;
        ctx.beginPath();
        ctx.arc(dotX, dotY, 3.1, 0, Math.PI * 2);
        ctx.fill();

        if (duelIntensity > 0.35 && Math.abs(b) % 2 === 0 && (c === 1 || c === 4) && !reduced) {
          const sway = Math.sin(time * 9 + b + c) * 3.5;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(dotX, dotY - 2);
          ctx.lineTo(dotX + sway * 0.4, dotY - 12);
          ctx.stroke();
          ctx.fillStyle = c === 1 ? '#F5C443' : '#C62828';
          ctx.beginPath();
          ctx.moveTo(dotX + sway * 0.4, dotY - 12);
          ctx.lineTo(dotX + sway * 0.4 + 7, dotY - 9.5);
          ctx.lineTo(dotX + sway * 0.4, dotY - 7);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    // Festive 紅白幕 (Red & White New Year Bunting) along lower grandstand wall
    const curtainH = Math.max(10, Math.round(standH * 0.28));
    const curtainY = standY + standH - curtainH;
    const stripeW = 24;
    const firstStripe = Math.floor(standScroll / stripeW) - 1;
    const lastStripe = firstStripe + Math.ceil(w / stripeW) + 3;
    for (let s = firstStripe; s <= lastStripe; s++) {
      const sx = s * stripeW - standScroll;
      ctx.fillStyle = Math.abs(s) % 2 === 0 ? '#C62828' : '#FFFFFF';
      ctx.fillRect(sx, curtainY, stripeW, curtainH);
    }
    ctx.fillStyle = palette.gold;
    ctx.fillRect(0, curtainY, w, 2);

    // Golden festive banner in center-ish grandstand area
    const bannerX = 480 - standScroll;
    if (bannerX > -260 && bannerX < w + 60) {
      ctx.fillStyle = '#14452F';
      ctx.fillRect(bannerX, standY + 12, 220, Math.max(18, standH * 0.42));
      ctx.strokeStyle = palette.gold;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bannerX, standY + 12, 220, Math.max(18, standH * 0.42));
      ctx.fillStyle = '#FCE69B';
      ctx.font = 'bold 12px "Hiragino Mincho ProN", "Yu Mincho", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('祝・お年玉ダービー', bannerX + 110, standY + 12 + Math.max(18, standH * 0.42) / 2);
    }

    // 3. Turf stripes (world space)
    ctx.fillStyle = palette.turfA;
    ctx.fillRect(0, layout.turfTop, w, layout.turfH);

    const mowerW = 75;
    const firstMow = Math.floor(cameraX / mowerW) - 1;
    const lastMow = firstMow + Math.ceil(w / mowerW) + 2;
    ctx.fillStyle = palette.turfB;
    for (let m = firstMow; m <= lastMow; m++) {
      if (Math.abs(m) % 2 === 0) {
        ctx.fillRect(m * mowerW - cameraX, layout.turfTop, mowerW, layout.turfH);
      }
    }

    // Highlight lane of the player's picked horse
    const pickedLaneIdx = states.findIndex((s) => s.id === pickedHorseId);
    if (pickedLaneIdx >= 0) {
      const ly = layout.turfTop + pickedLaneIdx * layout.laneH;
      const glowGrad = ctx.createLinearGradient(0, ly, 0, ly + layout.laneH);
      glowGrad.addColorStop(0, 'rgba(245, 196, 67, 0.24)');
      glowGrad.addColorStop(0.5, 'rgba(245, 196, 67, 0.12)');
      glowGrad.addColorStop(1, 'rgba(245, 196, 67, 0.24)');
      ctx.fillStyle = glowGrad;
      ctx.fillRect(0, ly, w, layout.laneH);
    }

    // Lane dividers
    ctx.strokeStyle = palette.laneLine;
    ctx.lineWidth = 1;
    for (let i = 1; i < layout.count; i++) {
      const y = layout.turfTop + i * layout.laneH;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Outer white rail (top of turf)
    ctx.fillStyle = palette.rail;
    ctx.fillRect(0, layout.turfTop - 4, w, 4);
    const postSpacing = 60;
    const firstPost = Math.floor(cameraX / postSpacing) - 1;
    const lastPost = firstPost + Math.ceil(w / postSpacing) + 2;
    ctx.fillStyle = palette.railPost;
    for (let p = firstPost; p <= lastPost; p++) {
      ctx.fillRect(p * postSpacing - cameraX, layout.turfTop - 10, 3, 10);
    }

    // Red-and-white Furlong distance poles (remaining meters)
    const markers = [1200, 1000, 800, 600, 400, 200];
    for (const meters of markers) {
      const p = 1 - meters / RACE_DISTANCE_METERS;
      const sx = START_X + p * WORLD_LENGTH - cameraX;
      if (sx < -40 || sx > w + 40) continue;

      // Subtle vertical turf tick
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(sx, layout.turfTop);
      ctx.lineTo(sx, layout.turfBottom);
      ctx.stroke();
      ctx.setLineDash([]);

      // Furlong pole
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(sx - 2, layout.turfTop - 26, 4, 24);
      ctx.fillStyle = '#C62828';
      ctx.beginPath();
      ctx.arc(sx, layout.turfTop - 28, 6, 0, Math.PI * 2);
      ctx.fill();

      // Distance badge
      ctx.fillStyle = 'rgba(20, 69, 47, 0.90)';
      ctx.fillRect(sx - 22, layout.turfTop - 47, 44, 16);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 10px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${meters}m`, sx, layout.turfTop - 39);
    }

    // Starting line & Gate structure at START_X
    const startSX = START_X - cameraX;
    if (startSX > -160 && startSX < w + 120) {
      // Starting line
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(startSX - 1, layout.turfTop, 2, layout.turfH);

      // Gate box frames aligned to nose-at-startSX horses
      for (let i = 0; i < states.length; i++) {
        const y = layout.turfTop + i * layout.laneH;
        const gateW = 68;
        const gx = startSX - gateW;
        const waku = getWakuColor(states[i].gate);

        ctx.fillStyle = 'rgba(30, 34, 38, 0.65)';
        ctx.fillRect(gx, y + 3, gateW, layout.laneH - 6);
        ctx.strokeStyle = '#E5E7EB';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(gx, y + 3, gateW, layout.laneH - 6);

        // Waku color number plate at top back
        ctx.fillStyle = waku.bg;
        ctx.fillRect(gx + 3, y + 5, 16, Math.min(14, layout.laneH - 10));
        ctx.fillStyle = waku.text;
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(states[i].gate), gx + 11, y + 5 + Math.min(14, layout.laneH - 10) / 2);

        // Swinging front doors
        const doorLen = (layout.laneH - 6) * 0.45 * (1 - gateOpenFactor * 0.85);
        ctx.strokeStyle = '#F3F4F6';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(gx + gateW, y + 3);
        ctx.lineTo(gx + gateW + gateOpenFactor * 14, y + 3 + doorLen);
        ctx.moveTo(gx + gateW, y + layout.laneH - 3);
        ctx.lineTo(gx + gateW + gateOpenFactor * 14, y + layout.laneH - 3 - doorLen);
        ctx.stroke();
      }
    }

    // Finish line & iconic ゴール板 at FINISH_X
    const finishSX = FINISH_X - cameraX;
    if (finishSX > -80 && finishSX < w + 80) {
      // Crisp checkered turf strip
      const sq = Math.max(6, Math.round(layout.turfH / 20));
      for (let row = 0; row * sq < layout.turfH; row++) {
        ctx.fillStyle = row % 2 === 0 ? '#FFFFFF' : '#C62828';
        ctx.fillRect(finishSX - 3, layout.turfTop + row * sq, 3, sq);
        ctx.fillStyle = row % 2 === 0 ? '#C62828' : '#FFFFFF';
        ctx.fillRect(finishSX, layout.turfTop + row * sq, 3, sq);
      }

      // Precision photo-finish slit guide line as pack closes in
      if (leaderProgress >= 0.94) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(finishSX, layout.turfTop - 44);
        ctx.lineTo(finishSX, layout.turfBottom);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(198, 40, 40, 0.65)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(finishSX + 1, layout.turfTop - 44);
        ctx.lineTo(finishSX + 1, layout.turfBottom);
        ctx.stroke();
        ctx.restore();
      }

      // Photo-finish slit-camera wire flash sweep on freeze frame
      if (photoFreezeProgress > 0) {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 250, 224, ${(0.92 * (1 - photoFreezeProgress * 0.65)).toFixed(3)})`;
        ctx.lineWidth = 3.5 - photoFreezeProgress * 1.5;
        ctx.beginPath();
        ctx.moveTo(finishSX, layout.turfTop - 44);
        ctx.lineTo(finishSX, layout.turfBottom);
        ctx.stroke();
        ctx.restore();
      }

      // Finish board pole (above top rail)
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(finishSX - 3, layout.turfTop - 52, 6, 52);
      // Iconic red diamond/board at top
      ctx.save();
      ctx.translate(finishSX, layout.turfTop - 58);
      ctx.fillStyle = winnerCrossed ? '#F5C443' : '#C62828';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = winnerCrossed ? '#1C1E21' : '#FFFFFF';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GOAL', 0, 0.5);
      ctx.restore();
    }

    // 4. Nose-comparison vertical guide during tight stretch duels
    if (duelIntensity >= 0.45 && !winnerCrossed && rankings.length >= 2) {
      const leadX = START_X + rankings[0].progress * WORLD_LENGTH - cameraX;
      const secondX = START_X + rankings[1].progress * WORLD_LENGTH - cameraX;
      const span = leadX - secondX;
      ctx.save();
      if (span >= 0 && span <= 52) {
        ctx.fillStyle = 'rgba(245, 196, 67, 0.10)';
        ctx.fillRect(secondX, layout.turfTop, span, layout.turfH);
      }
      ctx.strokeStyle = 'rgba(245, 196, 67, 0.42)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(leadX, layout.turfTop);
      ctx.lineTo(leadX, layout.turfBottom);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 5. Particles (behind horses)
    for (const p of this.particles) {
      const px = p.x - cameraX;
      if (px < -10 || px > w + 10) continue;
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.globalAlpha = alpha * 0.78;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(px, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 6. Horses & Jockeys (top to bottom by lane; nose aligns strictly to START_X + progress * WORLD_LENGTH)
    for (let i = 0; i < states.length; i++) {
      const s = states[i];
      const worldX = START_X + s.progress * WORLD_LENGTH;
      const sx = worldX - cameraX;
      const cy = layout.turfTop + (i + 0.56) * layout.laneH;
      const isPicked = s.id === pickedHorseId;
      const scale = Math.max(0.68, Math.min(1.06, layout.laneH / 40));

      // Ground duel highlight ribbon under contending horses
      if (s.inDuel && duelIntensity >= 0.25) {
        const ly = layout.turfTop + i * layout.laneH;
        ctx.save();
        ctx.fillStyle = isPicked
          ? 'rgba(245, 196, 67, 0.18)'
          : 'rgba(255, 253, 245, 0.10)';
        ctx.fillRect(Math.max(0, sx - 80 * scale), ly + 1, 96 * scale, layout.laneH - 2);
        ctx.restore();
      }

      // Speed streak lines when surging or dueling in final stretch
      if ((s.surging || s.inDuel) && !reduced) {
        const duelBoost = s.inDuel ? 1 : 0;
        ctx.save();
        ctx.strokeStyle = isPicked
          ? (duelBoost ? 'rgba(245, 196, 67, 0.95)' : 'rgba(245, 196, 67, 0.85)')
          : (duelBoost ? 'rgba(255, 248, 220, 0.78)' : 'rgba(255, 255, 255, 0.55)');
        ctx.lineWidth = isPicked ? (duelBoost ? 2.8 : 2.4) : (duelBoost ? 2.1 : 1.6);
        const streakCount = duelBoost ? 4 : 3;
        for (let l = 0; l < streakCount; l++) {
          const ly = cy - 12 + l * (duelBoost ? 7 : 8);
          const len = (duelBoost ? 24 : 18) + ((time * 135 + l * 13 + i * 7) % 20);
          ctx.beginPath();
          ctx.moveTo(sx - 58 * scale, ly);
          ctx.lineTo(sx - 58 * scale - len, ly);
          ctx.stroke();
        }
        ctx.restore();
      }

      this.drawHorseAndJockey(ctx, sx, cy, scale, s, time, isPicked, reduced, duelIntensity);
    }

    // End zoomed world transform so lower apron, caption, and overlays remain crisp & uncropped
    ctx.restore();

    // 7. Lower apron / inner rail
    ctx.fillStyle = palette.rail;
    ctx.fillRect(0, layout.turfBottom, w, 4);
    ctx.fillStyle = palette.apron;
    ctx.fillRect(0, layout.turfBottom + 4, w, h - (layout.turfBottom + 4));

    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.font = '11px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('東京芝1600m（特設コース）', 12, layout.turfBottom + 12);

    // 8. Subtle cinematic edge vignette during intense stretch duels
    if (duelIntensity > 0.25 && !reduced) {
      const vigAlpha = (0.24 * duelIntensity).toFixed(3);
      const topVig = ctx.createLinearGradient(0, 0, 0, 26);
      topVig.addColorStop(0, `rgba(8, 28, 18, ${vigAlpha})`);
      topVig.addColorStop(1, 'rgba(8, 28, 18, 0)');
      ctx.fillStyle = topVig;
      ctx.fillRect(0, 0, w, 26);

      const botVig = ctx.createLinearGradient(0, h - 20, 0, h);
      botVig.addColorStop(0, 'rgba(8, 28, 18, 0)');
      botVig.addColorStop(1, `rgba(8, 28, 18, ${vigAlpha})`);
      ctx.fillStyle = botVig;
      ctx.fillRect(0, h - 20, w, 20);
    }

    // 9. Compact JRA Broadcast HUD overlay during racing/finished
    if ((phase === 'racing' || phase === 'finished') && rankings.length > 0) {
      this.drawBroadcastHud(ctx, w, {
        rankings,
        pickedHorseId,
        displayClockLabel,
        remainingMeters,
        leaderProgress,
        phase,
      });
    }

    // 10. Top-right PHOTO FINISH or Live Duel status pill (steady, zero rapid flashing per WCAG 2.3.1)
    if (photoFinishZone || photoFreezeProgress > 0) {
      const pillW = w < 440 ? 116 : 138;
      const pillH = 26;
      const px = w - pillW - 10;
      const py = w < 500 ? 6 : 10;
      ctx.save();
      ctx.fillStyle = 'rgba(150, 20, 20, 0.92)';
      ctx.strokeStyle = '#F5C443';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(px, py, pillW, pillH, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF5';
      ctx.font = 'bold 11px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('写真判定 / PHOTO', px + pillW / 2, py + pillH / 2 + 0.5);
      ctx.restore();
    } else if (duelLabel && duelIntensity >= 0.25 && phase === 'racing') {
      const compact = w < 440;
      ctx.save();
      ctx.font = `bold ${compact ? 10 : 11}px system-ui, -apple-system, sans-serif`;
      const pillW = Math.max(compact ? 94 : 112, ctx.measureText(duelLabel).width + 20);
      const pillH = compact ? 22 : 26;
      const px = w - pillW - 10;
      const py = compact ? 6 : 10;
      ctx.fillStyle = duelType === 'threeWay' ? 'rgba(130, 22, 22, 0.92)' : 'rgba(154, 27, 27, 0.90)';
      ctx.strokeStyle = '#F5C443';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(px, py, pillW, pillH, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF5';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(duelLabel, px + pillW / 2, py + pillH / 2 + 0.5);
      ctx.restore();
    }

    ctx.restore();
  }

  drawBroadcastHud(ctx, canvasWidth, { rankings, pickedHorseId, displayClockLabel, remainingMeters, leaderProgress, phase }) {
    const compact = canvasWidth < 500;
    const boxW = compact ? 132 : 168;
    const rowH = compact ? 13.5 : 17;
    const topCount = Math.min(3, rankings.length);
    const headerH = compact ? 17 : 22;
    const boxH = headerH + topCount * rowH + (compact ? 4 : 6);
    const x = compact ? 6 : 8;
    const y = compact ? 6 : 8;

    let stageLabel = '序盤';
    if (phase === 'finished' || remainingMeters <= 0) stageLabel = 'GOAL';
    else if (remainingMeters <= 200) stageLabel = '残り200m';
    else if (leaderProgress >= 0.72) stageLabel = '最後の直線';
    else if (leaderProgress >= 0.45) stageLabel = '3-4コーナー';
    else if (leaderProgress >= 0.18) stageLabel = '向こう正面';

    ctx.save();
    ctx.fillStyle = 'rgba(15, 42, 29, 0.84)';
    ctx.strokeStyle = 'rgba(245, 196, 67, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, boxW, boxH, 7);
    ctx.fill();
    ctx.stroke();

    // Header row: clock + stage
    ctx.fillStyle = '#F5C443';
    ctx.font = `bold ${compact ? 9.5 : 11}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(displayClockLabel, x + 7, y + headerH / 2 + 0.5);

    ctx.fillStyle = '#E5F2EA';
    ctx.font = `bold ${compact ? 8.5 : 10}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(stageLabel, x + boxW - 7, y + headerH / 2 + 0.5);

    // Subtle divider
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath();
    ctx.moveTo(x + 5, y + headerH);
    ctx.lineTo(x + boxW - 5, y + headerH);
    ctx.stroke();

    // Top 3 runners live order
    for (let i = 0; i < topCount; i++) {
      const r = rankings[i];
      const ry = y + headerH + (compact ? 2 : 3) + i * rowH + rowH / 2;
      const waku = getWakuColor(r.gate);
      const isPicked = r.id === pickedHorseId;

      if (isPicked) {
        ctx.fillStyle = 'rgba(245, 196, 67, 0.24)';
        ctx.fillRect(x + 3, ry - rowH / 2 + 1, boxW - 6, rowH - 2);
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `bold ${compact ? 8.5 : 10}px system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(String(i + 1), x + 7, ry + 0.5);

      const badgeSize = compact ? 9.5 : 11;
      ctx.fillStyle = waku.bg;
      ctx.fillRect(x + 17, ry - badgeSize / 2, badgeSize, badgeSize);
      ctx.strokeStyle = waku.border === '#FFFFFF' ? '#4B5563' : 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 0.7;
      ctx.strokeRect(x + 17, ry - badgeSize / 2, badgeSize, badgeSize);
      ctx.fillStyle = waku.text;
      ctx.font = `bold ${compact ? 7.5 : 8}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(String(r.gate), x + 17 + badgeSize / 2, ry + 0.5);

      const maxChars = compact ? 6 : 8;
      const shortName = r.name.length > maxChars ? `${r.name.slice(0, maxChars)}…` : r.name;
      ctx.fillStyle = isPicked ? '#FCE69B' : '#FFFFFF';
      ctx.font = `${isPicked ? 'bold' : 'normal'} ${compact ? 9 : 10}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(shortName, x + (compact ? 31 : 33), ry + 0.5);
    }

    ctx.restore();
  }

  drawHorseAndJockey(ctx, x, y, scale, state, time, isPicked, reduced, duelIntensity = 0) {
    const coat = getCoatColor(state.coat);
    const waku = getWakuColor(state.gate);
    const isMoving = state.speed > 0.015;
    const driving = isMoving && (state.progress > 0.72 || state.inDuel) && !state.finished;
    const gallopSpeed = 14 + state.speed * (driving ? 138 : 112);
    const phase = reduced ? 0 : time * gallopSpeed + state.gate * 1.1;
    const bob = isMoving && !reduced ? Math.sin(phase) * (driving ? 1.8 : 2.2) : 0;
    const stretch = isMoving && !reduced ? Math.cos(phase) * 0.65 : 0;
    const driveLean = driving ? 1 : 0;

    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(scale, scale);
    // Align exact tip of horse's nose to local x = 0 (progress wire precision)
    ctx.translate(-32, 0);

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(-2, 13 - bob * 0.6, 20 + driveLean * 2, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Picked horse golden highlight halo (intensifies in duels)
    if (isPicked) {
      ctx.strokeStyle = state.inDuel ? '#F5C443' : 'rgba(245, 196, 67, 0.85)';
      ctx.lineWidth = state.inDuel ? 2.6 : 2;
      ctx.beginPath();
      ctx.ellipse(-2, 13 - bob * 0.6, state.inDuel ? 26 : 24, state.inDuel ? 6.8 : 6.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Back legs (darker shadow)
    const legSwing = driving ? 0.70 : 0.58;
    const legAngle = (offset) => (isMoving && !reduced ? Math.sin(phase + offset) * legSwing : 0.05 * Math.sin(offset));
    this.drawLeg(ctx, -12, 4, legAngle(0.0), coat.shadow, 1.0);
    this.drawLeg(ctx, 8, 4, legAngle(Math.PI * 0.85), coat.shadow, 1.0);

    // Streaming tail
    const tailWag = isMoving && !reduced ? Math.sin(phase * 0.7) * 3 : 0;
    ctx.fillStyle = coat.mane;
    ctx.beginPath();
    ctx.moveTo(-18, -3);
    ctx.quadraticCurveTo(-29, -4 + tailWag, -34 - driveLean * 3, 4 + tailWag * 0.6);
    ctx.quadraticCurveTo(-26, 4 + tailWag * 0.3, -17, 1);
    ctx.closePath();
    ctx.fill();

    // Torso
    ctx.fillStyle = coat.body;
    ctx.beginPath();
    ctx.ellipse(-2, -1 + driveLean * 0.5, 18 + driveLean * 1.2, 8.2 - driveLean * 0.4, -0.05 + stretch * 0.04, 0, Math.PI * 2);
    ctx.fill();

    // Subtle rump/shoulder highlight
    ctx.fillStyle = coat.highlight;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.ellipse(-4, -4, 12, 3.2, -0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Front legs
    this.drawLeg(ctx, -9, 5, legAngle(Math.PI * 0.45), coat.body, 1.05);
    this.drawLeg(ctx, 11, 5, legAngle(Math.PI * 1.3), coat.body, 1.05);

    // Neck & head (stretches forward & lowers during final-straight drive!)
    const headPitch = isMoving && !reduced ? Math.sin(phase - 0.8) * (driving ? 1.4 : 1.8) : 0;
    const headDrop = driveLean * 3.0;
    const headReach = driveLean * 2.5;
    ctx.fillStyle = coat.body;
    ctx.beginPath();
    ctx.moveTo(10, -4);
    ctx.lineTo(22 + headReach, -14 + headPitch + headDrop);
    ctx.lineTo(27 + headReach, -10 + headPitch + headDrop);
    ctx.lineTo(15, 2);
    ctx.closePath();
    ctx.fill();

    // Mane
    ctx.fillStyle = coat.mane;
    ctx.beginPath();
    ctx.moveTo(10, -6);
    ctx.lineTo(21 + headReach, -15 + headPitch + headDrop);
    ctx.lineTo(19 + headReach, -11 + headPitch + headDrop);
    ctx.lineTo(9, -3);
    ctx.closePath();
    ctx.fill();

    // Head snout (tip hits x ≈ 32 - 32 = 0!)
    ctx.fillStyle = coat.body;
    ctx.beginPath();
    ctx.ellipse(25.8, -11 + headPitch + headDrop, 6.2, 3.7, 0.32 + driveLean * 0.14, 0, Math.PI * 2);
    ctx.fill();

    // Faint breath / steam puffs during hard stretch duel
    if (driving && state.inDuel && !reduced) {
      const puffT = (time * 3.2 + state.gate * 0.7) % 1;
      const puffAlpha = (1 - puffT) * 0.45;
      ctx.fillStyle = `rgba(255, 255, 255, ${puffAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(31.5 - puffT * 8, -8 + headPitch + headDrop - puffT * 4, 2 + puffT * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ear
    ctx.fillStyle = coat.shadow;
    ctx.beginPath();
    ctx.moveTo(21 + headReach * 0.6, -15 + headPitch + headDrop);
    ctx.lineTo(22.5 + headReach * 0.4, -20 + headPitch + headDrop);
    ctx.lineTo(24.5 + headReach * 0.6, -14 + headPitch + headDrop);
    ctx.closePath();
    ctx.fill();

    // White saddlecloth with gate number
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 0.7;
    ctx.fillRect(-10, -7, 13, 10);
    ctx.strokeRect(-10, -7, 13, 10);
    ctx.fillStyle = '#1C1E21';
    ctx.font = 'bold 8px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(state.gate), -3.5, -1.8);

    // Jockey silks (deeper crouch, whip action & rhythmic arm pumping during final-straight drive!)
    const pump = driving && !reduced ? Math.sin(phase * 1.15) * 3.0 : 0;
    ctx.save();
    ctx.translate(1 + driveLean * 1.5, -12 + driveLean * 1.8);
    // Boots/stirrup
    ctx.strokeStyle = '#1C1E21';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(-4, 7 - driveLean);
    ctx.stroke();

    // Whip sweep behind jockey when driving
    if (driving && !reduced) {
      const whipAngle = Math.sin(time * 16 + state.gate * 1.9) * 0.55;
      ctx.save();
      ctx.translate(-3, -3);
      ctx.rotate(-0.45 + whipAngle);
      ctx.strokeStyle = '#1F2937';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-14, -6);
      ctx.stroke();
      ctx.restore();
    }

    // Torso silks in Waku color
    ctx.fillStyle = waku.bg;
    ctx.strokeStyle = waku.border;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(1, -2 + driveLean * 0.8, 6.2 + driveLean * 0.4, 4.4 - driveLean * 0.3, -0.45 - driveLean * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Arms reaching / pumping toward reins
    ctx.strokeStyle = waku.silkStripe;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(4, -3);
    ctx.lineTo(13 + pump * 0.5, -1 + headPitch * 0.5 + headDrop * 0.4);
    ctx.stroke();

    // Helmet in authentic JRA Waku cap color
    ctx.fillStyle = waku.bg;
    ctx.strokeStyle = waku.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(6.5 + driveLean * 1.2, -8.5 + driveLean * 1.5, 4.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Visor
    ctx.beginPath();
    ctx.moveTo(9 + driveLean * 1.2, -9.5 + driveLean * 1.5);
    ctx.lineTo(13 + driveLean * 1.2, -8.5 + driveLean * 1.5);
    ctx.strokeStyle = waku.border;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // Reins line
    ctx.strokeStyle = 'rgba(30, 30, 36, 0.6)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(14 + pump * 0.4, -13 + driveLean * 1.8);
    ctx.lineTo(28.5, -9 + headPitch + headDrop);
    ctx.stroke();

    // Name / live rank badge above horse during duels
    if (isPicked) {
      const inLiveRankMode = state.inDuel && duelIntensity >= 0.30;
      const label = inLiveRankMode ? `★ ${state.liveRank}位` : '★ 本命';
      ctx.font = 'bold 10px system-ui, -apple-system, sans-serif';
      const tw = ctx.measureText(label).width + 10;
      const bx = -tw / 2 + 2;
      const by = -38;
      ctx.fillStyle = '#F5C443';
      ctx.strokeStyle = inLiveRankMode && state.liveRank === 1 ? '#C62828' : '#7A4F01';
      ctx.lineWidth = inLiveRankMode && state.liveRank === 1 ? 1.6 : 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 14, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1C1E21';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + tw / 2, by + 7.2);
    } else if (state.inDuel && duelIntensity >= 0.30 && state.liveRank <= 3) {
      const label = `${state.liveRank}位`;
      ctx.font = 'bold 9.5px system-ui, -apple-system, sans-serif';
      const tw = ctx.measureText(label).width + 9;
      const bx = -tw / 2 + 2;
      const by = -36;
      ctx.fillStyle = waku.bg;
      ctx.strokeStyle = waku.border === '#FFFFFF' ? '#4B5563' : '#FFFFFF';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 13, 6.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = waku.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + tw / 2, by + 6.8);
    }

    ctx.restore();
  }

  drawLeg(ctx, ox, oy, angle, color, widthScale) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-2 * widthScale, 0, 4 * widthScale, 11, 2);
    ctx.fill();
    // Hoof
    ctx.fillStyle = '#1A1816';
    ctx.fillRect(-2 * widthScale, 9.5, 4.2 * widthScale, 2.5);
    ctx.restore();
  }
}
