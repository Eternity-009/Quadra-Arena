/**
 * QUADRA ARENA v3.0.0 — Lightweight 60 FPS Particle, Confetti & Haptics FX Engine
 * Zero external dependencies, auto-pauses when idle (0% CPU at rest), respects Reduced Motion.
 */

class ArenaFXEngine {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.particles = [];
    this.rafId = null;
    this.hapticsEnabled = true;
    this._resizeBound = () => this._resize();
  }

  _ensureCanvas() {
    if (typeof document === 'undefined') return false;
    if (!this.canvas) {
      this.canvas = document.getElementById('fx-canvas');
      if (!this.canvas) {
        this.canvas = document.createElement('canvas');
        this.canvas.id = 'fx-canvas';
        this.canvas.setAttribute('aria-hidden', 'true');
        document.body.appendChild(this.canvas);
      }
      this.ctx = this.canvas.getContext('2d');
      this._resize();
      window.addEventListener('resize', this._resizeBound, { passive: true });
    }
    return Boolean(this.ctx);
  }

  _resize() {
    if (!this.canvas || typeof window === 'undefined') return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(window.innerWidth * dpr);
    this.canvas.height = Math.floor(window.innerHeight * dpr);
    if (this.ctx) this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _isReducedMotion() {
    return typeof document !== 'undefined' && document.body.classList.contains('reduced-motion');
  }

  haptic(pattern = 12) {
    if (!this.hapticsEnabled || this._isReducedMotion()) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {}
  }

  burst(x, y, color = '#a78bfa', count = 16) {
    if (this._isReducedMotion() || !this._ensureCanvas()) return;
    const cx = typeof x === 'number' ? x : window.innerWidth * 0.5;
    const cy = typeof y === 'number' ? y : window.innerHeight * 0.45;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 2.2 + Math.random() * 4.8;
      this.particles.push({
        kind: 'spark',
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        size: 3 + Math.random() * 4,
        color,
        alpha: 1,
        decay: 0.025 + Math.random() * 0.018,
        gravity: 0.14,
      });
    }
    this._kickLoop();
  }

  confetti(count = 85) {
    if (this._isReducedMotion() || !this._ensureCanvas()) return;
    const colors = ['#8b5cf6', '#38bdf8', '#f59e0b', '#ec4899', '#4ade80', '#facc15', '#f43f5e'];
    const w = window.innerWidth;
    for (let i = 0; i < count; i++) {
      this.particles.push({
        kind: 'confetti',
        x: Math.random() * w,
        y: -20 - Math.random() * 140,
        vx: (Math.random() - 0.5) * 4.5,
        vy: 2.6 + Math.random() * 4.4,
        w: 6 + Math.random() * 6,
        h: 10 + Math.random() * 8,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.24,
        color: colors[i % colors.length],
        alpha: 1,
        decay: 0.006 + Math.random() * 0.005,
        gravity: 0.065,
      });
    }
    this._kickLoop();
  }

  popText(text, color = '#4ade80', anchorEl = null) {
    if (typeof document === 'undefined' || this._isReducedMotion()) return;
    const el = document.createElement('div');
    el.className = 'fx-float-pop';
    el.style.color = color;
    if (anchorEl && typeof anchorEl.getBoundingClientRect === 'function') {
      const r = anchorEl.getBoundingClientRect();
      if (r.width > 0 || r.height > 0) {
        const cx = Math.max(58, Math.min(window.innerWidth - 58, Math.round(r.left + r.width * 0.5)));
        el.style.left = `${cx}px`;
        el.style.top = `${Math.round(r.bottom + 6)}px`;
        el.style.fontSize = '1.02rem';
      }
    }
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 950);
  }

  _kickLoop() {
    if (this.rafId !== null) return;
    const tick = () => {
      if (!this.ctx || !this.canvas) { this.rafId = null; return; }
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.ctx.clearRect(0, 0, w, h);

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.alpha -= p.decay;
        if (p.alpha <= 0 || p.y > h + 40) {
          this.particles.splice(i, 1);
          continue;
        }
        this.ctx.save();
        this.ctx.globalAlpha = Math.max(0, p.alpha);
        if (p.kind === 'confetti') {
          p.rot += p.vrot;
          this.ctx.translate(p.x, p.y);
          this.ctx.rotate(p.rot);
          this.ctx.fillStyle = p.color;
          this.ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        } else {
          this.ctx.beginPath();
          this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          this.ctx.fillStyle = p.color;
          this.ctx.shadowColor = p.color;
          this.ctx.shadowBlur = 8;
          this.ctx.fill();
        }
        this.ctx.restore();
      }

      if (this.particles.length > 0) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.ctx.clearRect(0, 0, w, h);
        this.rafId = null;
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }
}

export const fx = new ArenaFXEngine();
