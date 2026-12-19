import { useEffect, useRef } from 'react';
import { BRICK_PALETTE } from '../game/constants';

interface DemoBrick {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  isTnt: boolean;
}

interface DemoParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface DemoShock {
  x: number;
  y: number;
  r: number;
  life: number;
}

/**
 * Lightweight background brick-breaker demo played by an AI paddle behind the Main Menu.
 * Gives players instant visual excitement while keeping CPU usage minimal.
 */
export function AttractCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let width = 1280;
    let height = 720;
    let lastTime = performance.now();

    const cols = 12;
    const rows = 4;
    let bricks: DemoBrick[] = [];
    let particles: DemoParticle[] = [];
    let shocks: DemoShock[] = [];
    const trail: Array<{ x: number; y: number }> = [];

    let ballX = 0;
    let ballY = 0;
    let ballVx = 260;
    let ballVy = -260;
    let paddleX = 0;
    let paddleW = 120;

    const buildBricks = () => {
      bricks = [];
      const padX = Math.max(40, width * 0.08);
      const gap = 8;
      const bw = (width - padX * 2 - gap * (cols - 1)) / cols;
      const bh = Math.max(18, Math.min(26, height * 0.036));
      const top = Math.max(66, height * 0.11);

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if ((r === rows - 1 && (c === 0 || c === cols - 1)) || (r === 0 && (c === 5 || c === 6))) {
            continue;
          }
          const isTnt = r === 2 && (c === 3 || c === cols - 4);
          bricks.push({
            x: padX + c * (bw + gap),
            y: top + r * (bh + gap),
            w: bw,
            h: bh,
            color: isTnt ? '#E04F45' : BRICK_PALETTE[(r + c) % BRICK_PALETTE.length],
            isTnt,
          });
        }
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(320, Math.round(rect.width || window.innerWidth));
      height = Math.max(320, Math.round(rect.height || window.innerHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paddleW = Math.max(96, Math.min(156, width * 0.14));
      if (paddleX === 0) paddleX = width / 2;
      if (ballX === 0) {
        ballX = width / 2;
        ballY = height * 0.72;
      }
      if (bricks.length === 0) {
        buildBricks();
      }
    };

    const spawnBurst = (x: number, y: number, color: string, count: number) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const sp = 60 + Math.random() * 190;
        const life = 0.35 + Math.random() * 0.35;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp - 30,
          size: 3 + Math.random() * 4,
          color,
          life,
          maxLife: life,
        });
      }
    };

    resize();
    window.addEventListener('resize', resize);

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);

      // Bricks
      for (const b of bricks) {
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(b.x, b.y, b.w, 3);
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.fillRect(b.x, b.y + b.h - 3, b.w, 3);
        if (b.isTnt) {
          ctx.fillStyle = '#F5B731';
          ctx.fillRect(b.x + 4, b.y + 5, b.w - 8, b.h - 10);
        }
      }

      // Shockwaves
      for (const sw of shocks) {
        ctx.strokeStyle = '#F07C2E';
        ctx.globalAlpha = Math.max(0, sw.life / 0.45);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Ball trail
      for (let i = 0; i < trail.length; i++) {
        const pt = trail[i];
        const ratio = (i + 1) / (trail.length + 1);
        ctx.globalAlpha = ratio * 0.28;
        ctx.fillStyle = '#F5B731';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4 + ratio * 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Ball
      ctx.fillStyle = '#FFF5D1';
      ctx.beginPath();
      ctx.arc(ballX, ballY, 8, 0, Math.PI * 2);
      ctx.fill();

      // AI Paddle
      const py = height - Math.max(58, height * 0.09);
      ctx.fillStyle = '#C9D2E0';
      ctx.fillRect(paddleX - paddleW / 2, py, paddleW, 13);
      ctx.fillStyle = '#E04F45';
      ctx.fillRect(paddleX - paddleW / 2, py, 14, 13);
      ctx.fillRect(paddleX + paddleW / 2 - 14, py, 14, 13);
      ctx.fillStyle = '#F5B731';
      ctx.fillRect(paddleX - 12, py + 2, 24, 9);

      // Particles
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;
    };

    if (prefersReduced) {
      drawFrame();
      return () => {
        window.removeEventListener('resize', resize);
      };
    }

    const tick = (now: number) => {
      const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // AI paddle smoothly follows ball
      const targetX = ballX + Math.sin(now * 0.0014) * (paddleW * 0.22);
      paddleX += (targetX - paddleX) * Math.min(1, dt * 8.5);
      paddleX = Math.max(paddleW / 2 + 12, Math.min(width - paddleW / 2 - 12, paddleX));

      trail.push({ x: ballX, y: ballY });
      if (trail.length > 10) trail.shift();

      ballX += ballVx * dt;
      ballY += ballVy * dt;

      if (ballX <= 12) {
        ballX = 12;
        ballVx = Math.abs(ballVx);
      } else if (ballX >= width - 12) {
        ballX = width - 12;
        ballVx = -Math.abs(ballVx);
      }
      if (ballY <= 52) {
        ballY = 52;
        ballVy = Math.abs(ballVy);
      }

      const py = height - Math.max(58, height * 0.09);
      if (ballVy > 0 && ballY + 8 >= py && ballY - 8 <= py + 14 && Math.abs(ballX - paddleX) <= paddleW / 2 + 12) {
        ballY = py - 9;
        const rel = Math.max(-0.85, Math.min(0.85, (ballX - paddleX) / (paddleW / 2)));
        const speed = 355;
        ballVx = Math.sin(rel * 1.05) * speed;
        ballVy = -Math.cos(rel * 1.05) * speed;
      }

      if (ballY > height + 20) {
        ballX = paddleX;
        ballY = py - 24;
        ballVx = (Math.random() > 0.5 ? 1 : -1) * 230;
        ballVy = -290;
      }

      // Brick hit check
      for (let i = bricks.length - 1; i >= 0; i--) {
        const b = bricks[i];
        if (ballX + 8 >= b.x && ballX - 8 <= b.x + b.w && ballY + 8 >= b.y && ballY - 8 <= b.y + b.h) {
          bricks.splice(i, 1);
          ballVy = -ballVy;
          const cx = b.x + b.w / 2;
          const cy = b.y + b.h / 2;
          if (b.isTnt) {
            shocks.push({ x: cx, y: cy, r: 10, life: 0.45 });
            spawnBurst(cx, cy, '#F5B731', 16);
            spawnBurst(cx, cy, '#E04F45', 14);
            bricks = bricks.filter((other) => {
              const dist = Math.hypot(other.x + other.w / 2 - cx, other.y + other.h / 2 - cy);
              if (dist < b.w * 1.75) {
                spawnBurst(other.x + other.w / 2, other.y + other.h / 2, other.color, 6);
                return false;
              }
              return true;
            });
          } else {
            spawnBurst(cx, cy, b.color, 9);
          }
          break;
        }
      }

      if (bricks.length < 6) {
        buildBricks();
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.vy += 260 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      for (let i = shocks.length - 1; i >= 0; i--) {
        const sw = shocks[i];
        sw.life -= dt;
        sw.r += 240 * dt;
        if (sw.life <= 0) shocks.splice(i, 1);
      }

      drawFrame();
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[1] h-full w-full opacity-40"
    />
  );
}
