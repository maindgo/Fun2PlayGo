import { arcadeAudio } from './audio';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  GAME_MODES,
  PADDLE_SKINS,
  POWER_UP_META,
  POWER_UP_WEIGHTS,
} from './constants';
import { generateLevel } from './levels';
import {
  ActivePowerUpStatus,
  Ball,
  Brick,
  CoinDrop,
  FallingPowerUp,
  FloatingText,
  GameModeId,
  GameSettings,
  HudSnapshot,
  LaserBolt,
  PaddleSkinPreview,
  Particle,
  PlayPhase,
  PowerUpType,
  Shockwave,
} from './types';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onCoinsEarned: (amount: number) => void;
  onLevelComplete: (data: {
    level: number;
    score: number;
    stars: number;
    bonusCoins: number;
    bricksBroken: number;
  }) => void;
  onGameOver: (data: {
    level: number;
    score: number;
    bricksBroken: number;
  }) => void;
}

interface AmbientStar {
  x: number;
  y: number;
  size: number;
  alpha: number;
  twinklePhase: number;
}

const PADDLE_Y = ARENA_HEIGHT - 44;
const PADDLE_H = 16;
const BALL_RADIUS = 8;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function shadeHex(hex: string, percent: number): string {
  const num = Number.parseInt(hex.replace('#', ''), 16);
  const r = clamp(((num >> 16) & 255) + percent, 0, 255);
  const g = clamp(((num >> 8) & 255) + percent, 0, 255);
  const b = clamp((num & 255) + percent, 0, 255);
  return `rgb(${r}, ${g}, ${b})`;
}

export class BrickBreakerEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedTime = 0;
  private lastHudPush = 0;

  private mode: GameModeId = 'CLASSIC';
  private settings: GameSettings = {
    sfxEnabled: true,
    sfxVolume: 0.75,
    musicEnabled: true,
    musicVolume: 0.42,
    sensitivity: 1.0,
  };

  private phase: PlayPhase = 'READY';
  private level = 1;
  private levelName = 'Classic Wall';
  private isBossLevel = false;
  private baseSpeed = 360;
  private basePaddleWidth = 132;

  private paddleX = ARENA_WIDTH / 2;
  private paddleWidth = 132;
  private paddleSquash = 0;
  private pointerTargetX: number | null = null;
  private lastPointerRawX: number | null = null;

  private keysLeft = false;
  private keysRight = false;
  private spaceHeld = false;
  private laserCooldown = 0;

  private score = 0;
  private bestScore = 0;
  private lives = 3;
  private maxLives = 5;
  private coinsRun = 0;
  private coinsTotal = 0;
  private bricksTotal = 0;
  private bricksBrokenRun = 0;
  private bricksBrokenSinceFlush = 0;
  private combo = 0;
  private maxCombo = 0;
  private levelBonus = 0;
  private starsEarned = 0;
  private missedBallInLevel = false;

  private bricks: Brick[] = [];
  private balls: Ball[] = [];
  private powerUps: FallingPowerUp[] = [];
  private coins: CoinDrop[] = [];
  private lasers: LaserBolt[] = [];
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private floatingTexts: FloatingText[] = [];
  private stars: AmbientStar[] = [];
  private lightningArcs: Array<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    life: number;
    maxLife: number;
  }> = [];
  private rowBeams: Array<{
    y: number;
    h: number;
    color: string;
    life: number;
    maxLife: number;
  }> = [];
  private brickMoveTime = 0;

  private nextEntityId = 1;

  // Active timed power-up timers (in seconds remaining)
  private timers: Partial<Record<PowerUpType, number>> = {};
  private shieldActive = false;

  private shakeMagnitude = 0;
  private hitPause = 0;
  private equippedSkin: PaddleSkinPreview = PADDLE_SKINS[0];
  private phaseBeforeAd: PlayPhase | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: EngineCallbacks,
    initialBestScore: number,
    initialCoins: number,
    settings: GameSettings,
    equippedSkinId = 'classic-steel',
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context.');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.bestScore = initialBestScore;
    this.coinsTotal = initialCoins;
    this.settings = { ...settings };
    this.setPaddleSkin(equippedSkinId);

    this.initStars();
    this.bindEvents();
    this.resizeCanvas();
  }

  private initStars(): void {
    this.stars = [];
    for (let i = 0; i < 42; i++) {
      this.stars.push({
        x: Math.random() * ARENA_WIDTH,
        y: Math.random() * (ARENA_HEIGHT - 80),
        size: Math.random() > 0.72 ? 2 : 1.5,
        alpha: 0.1 + Math.random() * 0.28,
        twinklePhase: Math.random() * Math.PI * 2,
      });
    }
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
  }

  public updateBestScore(score: number): void {
    this.bestScore = Math.max(this.bestScore, score);
  }

  public syncTotalCoins(total: number): void {
    this.coinsTotal = total;
    this.pushHud(true);
  }

  public startNewRun(level: number, mode: GameModeId): void {
    this.mode = mode;
    const modeCfg = GAME_MODES[mode];
    this.score = 0;
    this.coinsRun = 0;
    this.bricksBrokenRun = 0;
    this.bricksBrokenSinceFlush = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.lives = modeCfg.lives;
    this.maxLives = mode === 'HARDCORE' ? 1 : 5;
    this.loadLevel(level, true);
    this.startLoop();
  }

  public nextLevel(): void {
    this.loadLevel(this.level + 1, false);
  }

  public restartLevel(): void {
    const modeCfg = GAME_MODES[this.mode];
    if (this.phase === 'GAME_OVER') {
      this.score = 0;
      this.coinsRun = 0;
      this.bricksBrokenRun = 0;
      this.bricksBrokenSinceFlush = 0;
      this.lives = modeCfg.lives;
    }
    this.loadLevel(this.level, true);
  }

  public setPaddleSkin(skinId: string): void {
    const found = PADDLE_SKINS.find((s) => s.id === skinId);
    this.equippedSkin = found ?? PADDLE_SKINS[0];
  }

  public pauseForAd(): void {
    if (this.phaseBeforeAd === null) {
      this.phaseBeforeAd = this.phase;
    }
    if (this.phase === 'ACTIVE' || this.phase === 'READY') {
      this.phase = 'PAUSED';
      this.pushHud(true);
    }
  }

  public resumeAfterAd(): void {
    if (this.phaseBeforeAd !== null) {
      const prev = this.phaseBeforeAd;
      this.phaseBeforeAd = null;
      if (this.phase === 'PAUSED' && (prev === 'ACTIVE' || prev === 'READY')) {
        this.phase = this.balls.some((b) => b.stuck) ? 'READY' : 'ACTIVE';
        this.lastTimestamp = performance.now();
        this.pushHud(true);
      }
    }
  }

  public reviveFromAd(): void {
    if (this.phase !== 'GAME_OVER') return;
    this.lives = this.mode === 'HARDCORE' ? 1 : 2;
    this.shieldActive = true;
    this.paddleX = ARENA_WIDTH / 2;
    this.spawnInitialBall();
    this.phase = 'READY';
    this.lastTimestamp = performance.now();
    this.spawnFloatingText(ARENA_WIDTH / 2, PADDLE_Y - 42, 'REVIVED!', '#36B37E', 1.25);
    this.pushHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'ACTIVE' || this.phase === 'READY') {
      this.phase = 'PAUSED';
      this.pushHud(true);
    } else if (this.phase === 'PAUSED') {
      this.phase = this.balls.some((b) => b.stuck) ? 'READY' : 'ACTIVE';
      this.lastTimestamp = performance.now();
      this.pushHud(true);
    }
  }

  public launchOrFire(): void {
    arcadeAudio.unlock();
    if (this.phase === 'PAUSED' || this.phase === 'LEVEL_CLEAR' || this.phase === 'GAME_OVER') {
      return;
    }
    let launched = false;
    for (const ball of this.balls) {
      if (ball.stuck) {
        ball.stuck = false;
        const speed = this.getCurrentTargetSpeed();
        const offsetRatio = clamp(ball.stickOffset / (this.paddleWidth * 0.5), -0.8, 0.8);
        const angle = -Math.PI / 2 + offsetRatio * 0.72;
        ball.vx = Math.cos(angle) * speed;
        ball.vy = Math.sin(angle) * speed;
        launched = true;
      }
    }
    if (launched) {
      this.phase = 'ACTIVE';
      arcadeAudio.playPaddleHit();
      this.pushHud(true);
    } else if ((this.timers.LASER ?? 0) > 0) {
      this.tryFireLaser();
    }
  }

  private loadLevel(levelNumber: number, resetLivesIfNeeded: boolean): void {
    const modeCfg = GAME_MODES[this.mode];
    if (resetLivesIfNeeded && this.lives <= 0) {
      this.lives = modeCfg.lives;
    }
    const gen = generateLevel(levelNumber);
    this.level = gen.level;
    this.levelName = gen.name;
    this.isBossLevel = gen.isBoss;
    this.baseSpeed = gen.baseSpeed * modeCfg.speedMultiplier;
    this.basePaddleWidth = clamp(gen.paddleWidth * modeCfg.paddleScale, 84, 195);
    this.bricks = gen.bricks;
    this.bricksTotal = gen.destructibleCount;
    this.missedBallInLevel = false;
    this.levelBonus = 0;
    this.starsEarned = 0;
    this.combo = 0;

    this.timers = {};
    this.shieldActive = this.mode === 'ZEN';
    this.powerUps = [];
    this.coins = [];
    this.lasers = [];
    this.particles = [];
    this.shockwaves = [];
    this.floatingTexts = [];
    this.lightningArcs = [];
    this.rowBeams = [];
    this.brickMoveTime = 0;
    this.paddleWidth = this.basePaddleWidth;
    this.paddleX = ARENA_WIDTH / 2;
    this.pointerTargetX = null;
    this.lastPointerRawX = null;

    this.spawnInitialBall();
    this.phase = 'READY';
    this.pushHud(true);
  }

  private spawnInitialBall(): void {
    this.balls = [
      {
        id: this.nextEntityId++,
        x: this.paddleX,
        y: PADDLE_Y - BALL_RADIUS - 2,
        vx: 0,
        vy: 0,
        r: BALL_RADIUS,
        stuck: true,
        stickOffset: 0,
        trail: [],
      },
    ];
  }

  private getCurrentTargetSpeed(): number {
    let speed = this.baseSpeed;
    if ((this.timers.SLOW ?? 0) > 0) {
      speed *= 0.7;
    }
    if ((this.timers.FREEZE ?? 0) > 0) {
      speed *= 0.76;
    }
    return clamp(speed, 220, 740);
  }

  private startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(0.035, Math.max(0.001, rawDt));

      this.update(dt);
      this.render();

      if (now - this.lastHudPush > 75) {
        this.pushHud(false);
        this.lastHudPush = now;
      }

      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.unbindEvents();
  }

  private handleResize = (): void => {
    this.resizeCanvas();
  };

  private resizeCanvas(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = ARENA_WIDTH * dpr;
    this.canvas.height = ARENA_HEIGHT * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private toArenaX(clientX: number): number {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0) return ARENA_WIDTH / 2;
    return ((clientX - rect.left) / rect.width) * ARENA_WIDTH;
  }

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.phase === 'PAUSED' || this.phase === 'LEVEL_CLEAR' || this.phase === 'GAME_OVER') {
      return;
    }
    const rawX = this.toArenaX(e.clientX);
    if (this.lastPointerRawX === null) {
      this.lastPointerRawX = rawX;
      this.pointerTargetX = rawX;
      return;
    }
    const delta = (rawX - this.lastPointerRawX) * this.settings.sensitivity;
    this.lastPointerRawX = rawX;
    if (this.settings.sensitivity === 1.0) {
      this.pointerTargetX = rawX;
    } else {
      const base = this.pointerTargetX ?? this.paddleX;
      this.pointerTargetX = clamp(
        base + delta,
        this.paddleWidth / 2 + 6,
        ARENA_WIDTH - this.paddleWidth / 2 - 6,
      );
    }
  };

  private handlePointerLeave = (): void => {
    this.lastPointerRawX = null;
  };

  public setExternalPointerX(
    clientX: number,
    rectLeft: number,
    rectWidth: number,
    isDown = false,
  ): void {
    if (this.phase === 'PAUSED' || this.phase === 'LEVEL_CLEAR' || this.phase === 'GAME_OVER') {
      return;
    }
    if (rectWidth <= 0) return;
    const rawX = ((clientX - rectLeft) / rectWidth) * ARENA_WIDTH;
    const minX = this.paddleWidth / 2 + 6;
    const maxX = ARENA_WIDTH - this.paddleWidth / 2 - 6;

    if (isDown || this.lastPointerRawX === null) {
      arcadeAudio.unlock();
      this.lastPointerRawX = rawX;
      this.pointerTargetX = clamp(rawX, minX, maxX);
      return;
    }

    const delta = (rawX - this.lastPointerRawX) * this.settings.sensitivity;
    this.lastPointerRawX = rawX;
    if (this.settings.sensitivity === 1.0) {
      this.pointerTargetX = clamp(rawX, minX, maxX);
    } else {
      const base = this.pointerTargetX ?? this.paddleX;
      this.pointerTargetX = clamp(base + delta, minX, maxX);
    }
  }

  public clearExternalPointer(): void {
    this.lastPointerRawX = null;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    arcadeAudio.unlock();
    const rawX = this.toArenaX(e.clientX);
    this.lastPointerRawX = rawX;
    if (this.settings.sensitivity === 1.0) {
      this.pointerTargetX = rawX;
    } else {
      this.pointerTargetX = clamp(rawX, this.paddleWidth / 2 + 6, ARENA_WIDTH - this.paddleWidth / 2 - 6);
    }
    this.launchOrFire();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (
      e.key === 'ArrowLeft' ||
      e.key === 'ArrowRight' ||
      e.key === 'ArrowUp' ||
      e.key === 'ArrowDown' ||
      e.key === ' '
    ) {
      e.preventDefault();
    }
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      this.keysLeft = true;
      this.pointerTargetX = null;
      this.lastPointerRawX = null;
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      this.keysRight = true;
      this.pointerTargetX = null;
      this.lastPointerRawX = null;
    } else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      if (this.phase === 'READY' || this.phase === 'ACTIVE') {
        this.spaceHeld = true;
        this.launchOrFire();
      }
    } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
      if (this.phase === 'READY' || this.phase === 'ACTIVE' || this.phase === 'PAUSED') {
        this.togglePause();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      this.keysLeft = false;
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      this.keysRight = false;
    } else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      this.spaceHeld = false;
    }
  };

  private handleVisibility = (): void => {
    if (document.hidden && this.phase === 'ACTIVE') {
      this.phase = 'PAUSED';
      this.pushHud(true);
    }
  };

  private handleWindowBlur = (): void => {
    this.keysLeft = false;
    this.keysRight = false;
    this.spaceHeld = false;
    if (this.phase === 'ACTIVE') {
      this.phase = 'PAUSED';
      this.pushHud(true);
    }
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
  }

  private update(dt: number): void {
    this.elapsedTime += dt;
    this.shakeMagnitude = Math.max(0, this.shakeMagnitude - dt * 32);
    this.paddleSquash = Math.max(0, this.paddleSquash - dt * 6);

    if (this.phase === 'PAUSED') return;

    if (this.hitPause > 0) {
      this.hitPause -= dt;
      return;
    }

    // Update particles / shockwaves / floating texts in all non-paused phases
    this.updateParticles(dt);

    if (this.phase === 'LEVEL_CLEAR' || this.phase === 'GAME_OVER') {
      return;
    }

    // Update moving bricks (paused while Row Freeze is active)
    const isFrozen = (this.timers.FREEZE ?? 0) > 0;
    if (!isFrozen) {
      this.brickMoveTime += dt;
    }
    for (const brick of this.bricks) {
      if (brick.hitFlash > 0) brick.hitFlash = Math.max(0, brick.hitFlash - dt * 6);
      if (!isFrozen && brick.moveAmp > 0) {
        brick.x =
          brick.baseX + Math.sin(this.brickMoveTime * brick.moveSpeed + brick.movePhase) * brick.moveAmp;
        brick.x = clamp(brick.x, 12, ARENA_WIDTH - brick.w - 12);
      }
    }

    // Update timed power-ups
    const timerKeys = Object.keys(this.timers) as PowerUpType[];
    for (const key of timerKeys) {
      const rem = (this.timers[key] ?? 0) - dt;
      if (rem <= 0) {
        delete this.timers[key];
      } else {
        this.timers[key] = rem;
      }
    }

    // Smoothly interpolate paddle width (Wide power-up)
    const targetPaddleW =
      (this.timers.WIDE ?? 0) > 0 ? Math.min(240, this.basePaddleWidth * 1.48) : this.basePaddleWidth;
    this.paddleWidth += (targetPaddleW - this.paddleWidth) * Math.min(1, dt * 10);

    // Paddle movement
    const keySpeed = 590 * this.settings.sensitivity;
    if (this.keysLeft) this.paddleX -= keySpeed * dt;
    if (this.keysRight) this.paddleX += keySpeed * dt;
    if (this.pointerTargetX !== null) {
      const diff = this.pointerTargetX - this.paddleX;
      this.paddleX += diff * Math.min(1, dt * 26);
    }
    this.paddleX = clamp(
      this.paddleX,
      this.paddleWidth / 2 + 8,
      ARENA_WIDTH - this.paddleWidth / 2 - 8,
    );

    // Automatically fire dual lasers whenever Laser power-up is active
    if (this.laserCooldown > 0) this.laserCooldown -= dt;
    if (this.phase === 'ACTIVE' && (this.timers.LASER ?? 0) > 0) {
      this.tryFireLaser();
    }

    // Update lasers
    this.updateLasers(dt);

    // Update falling power-ups & coin drops
    this.updatePowerUps(dt);
    this.updateCoins(dt);

    // Update balls
    this.updateBalls(dt);

    // Check level completion
    if (this.phase === 'ACTIVE' && this.countRemainingBricks() === 0) {
      this.handleLevelClear();
    }
  }

  private tryFireLaser(): void {
    if (this.laserCooldown > 0) return;
    this.laserCooldown = 0.28;
    const offset = this.paddleWidth * 0.38;
    this.lasers.push(
      { x: this.paddleX - offset, y: PADDLE_Y - 10, vy: -680, w: 4, h: 14 },
      { x: this.paddleX + offset, y: PADDLE_Y - 10, vy: -680, w: 4, h: 14 },
    );
    arcadeAudio.playLaser();
  }

  private updateLasers(dt: number): void {
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const bolt = this.lasers[i];
      bolt.y += bolt.vy * dt;
      if (bolt.y + bolt.h < 0) {
        this.lasers.splice(i, 1);
        continue;
      }
      let hit = false;
      for (let j = this.bricks.length - 1; j >= 0; j--) {
        const brick = this.bricks[j];
        if (
          bolt.x + bolt.w / 2 >= brick.x &&
          bolt.x - bolt.w / 2 <= brick.x + brick.w &&
          bolt.y <= brick.y + brick.h &&
          bolt.y + bolt.h >= brick.y
        ) {
          this.damageBrick(brick, 1, false);
          hit = true;
          break;
        }
      }
      if (hit) {
        this.lasers.splice(i, 1);
      }
    }
  }

  private updateBalls(dt: number): void {
    const targetSpeed = this.getCurrentTargetSpeed();
    const targetBallRadius = (this.timers.GIANT ?? 0) > 0 ? 14 : BALL_RADIUS;

    for (let i = this.balls.length - 1; i >= 0; i--) {
      const ball = this.balls[i];
      ball.r += (targetBallRadius - ball.r) * Math.min(1, dt * 12);
      if (ball.stuck) {
        ball.x = this.paddleX + clamp(ball.stickOffset, -this.paddleWidth * 0.4, this.paddleWidth * 0.4);
        ball.y = PADDLE_Y - ball.r - 2;
        ball.trail = [];
        continue;
      }

      // Normalize speed smoothly towards current target speed (handles Slow toggle nicely)
      const currentSpeed = Math.hypot(ball.vx, ball.vy);
      if (currentSpeed > 1) {
        const blended = currentSpeed + (targetSpeed - currentSpeed) * Math.min(1, dt * 4);
        ball.vx = (ball.vx / currentSpeed) * blended;
        ball.vy = (ball.vy / currentSpeed) * blended;
      }

      // Push trail
      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 9) ball.trail.shift();

      // Sub-step high speeds to prevent tunneling through thin bricks
      const steps = Math.max(1, Math.ceil((Math.hypot(ball.vx, ball.vy) * dt) / 7));
      const subDt = dt / steps;

      for (let s = 0; s < steps; s++) {
        ball.x += ball.vx * subDt;
        ball.y += ball.vy * subDt;

        // Walls
        if (ball.x - ball.r <= 8) {
          ball.x = 8 + ball.r;
          ball.vx = Math.abs(ball.vx);
          // Anti-stuck: nudge flat horizontal bounces gently downward/upward
          if (Math.abs(ball.vy) < targetSpeed * 0.22) {
            ball.vy = (ball.vy >= 0 ? 1 : -1) * targetSpeed * 0.28;
          }
          arcadeAudio.playWallHit();
        } else if (ball.x + ball.r >= ARENA_WIDTH - 8) {
          ball.x = ARENA_WIDTH - 8 - ball.r;
          ball.vx = -Math.abs(ball.vx);
          if (Math.abs(ball.vy) < targetSpeed * 0.22) {
            ball.vy = (ball.vy >= 0 ? 1 : -1) * targetSpeed * 0.28;
          }
          arcadeAudio.playWallHit();
        }

        if (ball.y - ball.r <= 8) {
          ball.y = 8 + ball.r;
          ball.vy = Math.abs(ball.vy);
          arcadeAudio.playWallHit();
        }

        // Floor shield bounce
        if (this.shieldActive && ball.y + ball.r >= ARENA_HEIGHT - 12 && ball.vy > 0) {
          ball.y = ARENA_HEIGHT - 12 - ball.r;
          ball.vy = -Math.abs(ball.vy);
          if (this.mode !== 'ZEN') {
            this.shieldActive = false;
          }
          arcadeAudio.playShieldBounce();
          this.spawnShockwave(ball.x, ARENA_HEIGHT - 12, '#4CC9B0', 48);
          this.spawnFloatingText(ball.x, ARENA_HEIGHT - 28, 'SHIELD SAVED!', '#4CC9B0', 1);
          this.pushHud(true);
        }

        // Paddle collision
        const pLeft = this.paddleX - this.paddleWidth / 2;
        const pRight = this.paddleX + this.paddleWidth / 2;
        if (
          ball.vy > 0 &&
          ball.y + ball.r >= PADDLE_Y &&
          ball.y - ball.r <= PADDLE_Y + PADDLE_H &&
          ball.x >= pLeft - 4 &&
          ball.x <= pRight + 4
        ) {
          ball.y = PADDLE_Y - ball.r - 0.5;
          this.paddleSquash = 1;
          this.combo = 0;

          if ((this.timers.CATCH ?? 0) > 0) {
            ball.stuck = true;
            ball.stickOffset = ball.x - this.paddleX;
            ball.vx = 0;
            ball.vy = 0;
            arcadeAudio.playPaddleHit();
            break;
          } else {
            const rel = clamp((ball.x - this.paddleX) / (this.paddleWidth / 2), -0.92, 0.92);
            const bounceAngle = rel * 1.12; // ~64 deg max spread
            const speed = this.getCurrentTargetSpeed();
            ball.vx = Math.sin(bounceAngle) * speed;
            ball.vy = -Math.cos(bounceAngle) * speed;
            // Ensure minimum vertical velocity
            if (Math.abs(ball.vy) < speed * 0.34) {
              ball.vy = -speed * 0.34;
              const remX = Math.sqrt(Math.max(1, speed * speed - ball.vy * ball.vy));
              ball.vx = Math.sign(ball.vx || 1) * remX;
            }
            arcadeAudio.playPaddleHit();
            this.spawnParticles(ball.x, PADDLE_Y, '#F5B731', 5, 110);
          }
        }

        // Brick collisions
        const isFireball = (this.timers.FIRE ?? 0) > 0;
        const isPierce = (this.timers.PIERCE ?? 0) > 0;
        const isBomb = (this.timers.BOMB ?? 0) > 0;
        const isGiant = (this.timers.GIANT ?? 0) > 0;
        const passThrough = isFireball || isPierce;
        let collidedBrick: Brick | null = null;
        for (let bIdx = 0; bIdx < this.bricks.length; bIdx++) {
          const brick = this.bricks[bIdx];
          const closestX = clamp(ball.x, brick.x, brick.x + brick.w);
          const closestY = clamp(ball.y, brick.y, brick.y + brick.h);
          const dx = ball.x - closestX;
          const dy = ball.y - closestY;
          if (dx * dx + dy * dy <= ball.r * ball.r) {
            collidedBrick = brick;
            if (!passThrough || brick.kind === 'STEEL') {
              const overlapLeft = ball.x + ball.r - brick.x;
              const overlapRight = brick.x + brick.w - (ball.x - ball.r);
              const overlapTop = ball.y + ball.r - brick.y;
              const overlapBottom = brick.y + brick.h - (ball.y - ball.r);
              const minOverlapX = Math.min(overlapLeft, overlapRight);
              const minOverlapY = Math.min(overlapTop, overlapBottom);
              if (minOverlapX < minOverlapY) {
                ball.vx = overlapLeft < overlapRight ? -Math.abs(ball.vx) : Math.abs(ball.vx);
                ball.x += overlapLeft < overlapRight ? -minOverlapX - 0.2 : minOverlapX + 0.2;
              } else {
                ball.vy = overlapTop < overlapBottom ? -Math.abs(ball.vy) : Math.abs(ball.vy);
                ball.y += overlapTop < overlapBottom ? -minOverlapY - 0.2 : minOverlapY + 0.2;
              }
            }
            break;
          }
        }

        if (collidedBrick) {
          const hitCx = collidedBrick.x + collidedBrick.w / 2;
          const hitCy = collidedBrick.y + collidedBrick.h / 2;
          const wasDestructible = collidedBrick.kind !== 'STEEL';
          const dmg = isFireball || isGiant || isPierce ? 2 : 1;
          this.damageBrick(collidedBrick, dmg, passThrough, false);

          if (wasDestructible && isBomb) {
            this.triggerBombSplash(hitCx, hitCy, collidedBrick);
          }
          if (wasDestructible && isPierce) {
            this.triggerLightningChain(hitCx, hitCy, collidedBrick);
          }
        }
      }

      // Fell below arena
      if (ball.y - ball.r > ARENA_HEIGHT + 16) {
        this.balls.splice(i, 1);
      }
    }

    if (this.balls.length === 0 && this.phase === 'ACTIVE') {
      this.missedBallInLevel = true;
      this.combo = 0;
      const modeCfg = GAME_MODES[this.mode];
      if (modeCfg.endlessRetryOnMiss) {
        this.spawnInitialBall();
        this.phase = 'READY';
        this.spawnFloatingText(ARENA_WIDTH / 2, PADDLE_Y - 40, 'RELAUNCH READY', '#36B37E', 1.1);
        this.pushHud(true);
      } else {
        this.lives -= 1;
        arcadeAudio.playLifeLost();
        this.shakeMagnitude = 8;
        if (this.lives <= 0) {
          this.handleGameOver();
        } else {
          this.spawnInitialBall();
          this.phase = 'READY';
          this.spawnFloatingText(ARENA_WIDTH / 2, PADDLE_Y - 40, 'BALL LOST', '#E04F45', 1.15);
          this.pushHud(true);
        }
      }
    }
  }

  private damageBrick(brick: Brick, amount: number, isFire: boolean, _fromAoE = false): void {
    const idx = this.bricks.indexOf(brick);
    if (idx === -1) return;

    if (brick.kind === 'STEEL') {
      brick.hitFlash = 1;
      arcadeAudio.playSteelHit();
      this.spawnParticles(brick.x + brick.w / 2, brick.y + brick.h / 2, '#B0B9C9', 4, 90);
      return;
    }

    brick.hp -= amount;
    brick.hitFlash = 1;
    this.combo += 1;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;

    if (brick.hp > 0 && !isFire) {
      arcadeAudio.playBrickHit(this.combo);
      this.spawnParticles(brick.x + brick.w / 2, brick.y + brick.h / 2, brick.color, 5, 110);
      return;
    }

    // Destroy brick
    this.bricks.splice(idx, 1);
    this.bricksBrokenRun += 1;
    this.bricksBrokenSinceFlush += 1;

    const modeCfg = GAME_MODES[this.mode];
    const comboMult = 1 + Math.min(2.5, Math.floor(this.combo / 3) * 0.25);
    const pts = Math.round(brick.points * modeCfg.scoreMultiplier * comboMult);
    this.score += pts;
    if (this.score > this.bestScore) this.bestScore = this.score;

    const cx = brick.x + brick.w / 2;
    const cy = brick.y + brick.h / 2;

    if (brick.kind === 'TNT') {
      this.triggerTntExplosion(cx, cy, brick);
    } else {
      arcadeAudio.playBrickBreak(this.combo);
      this.spawnParticles(cx, cy, brick.color, 11, 175);
      if (this.combo >= 4 && this.combo % 3 === 0) {
        this.spawnFloatingText(cx, cy - 8, `${this.combo}× COMBO`, '#F5B731', 1.05);
      } else {
        this.spawnFloatingText(cx, cy - 4, `+${pts}`, brick.color, 0.85);
      }
    }

    // Coin drops (Gold bricks always drop 2 coins; normal bricks have a chance)
    if (brick.kind === 'GOLD') {
      this.spawnCoin(cx - 10, cy, 2);
      this.spawnCoin(cx + 10, cy, 2);
    } else if (Math.random() < 0.17) {
      this.spawnCoin(cx, cy, 1);
    }

    // Power-up drops
    if (brick.kind !== 'TNT' && Math.random() < modeCfg.powerUpDropChance) {
      this.spawnPowerUp(cx, cy);
    }
  }

  private triggerTntExplosion(cx: number, cy: number, sourceBrick: Brick): void {
    arcadeAudio.playTntExplosion();
    this.shakeMagnitude = 12;
    this.hitPause = 0.035;
    this.spawnShockwave(cx, cy, '#F07C2E', 130);
    this.spawnParticles(cx, cy, '#E04F45', 22, 260);
    this.spawnParticles(cx, cy, '#F5B731', 14, 210);
    this.spawnFloatingText(cx, cy - 10, 'BOOM!', '#F5B731', 1.35);

    const blastRadiusX = sourceBrick.w * 1.65;
    const blastRadiusY = sourceBrick.h * 2.1;

    const victims = this.bricks.filter((b) => {
      if (b.kind === 'STEEL') return false;
      const bx = b.x + b.w / 2;
      const by = b.y + b.h / 2;
      return Math.abs(bx - cx) <= blastRadiusX && Math.abs(by - cy) <= blastRadiusY;
    });

    for (const victim of victims) {
      this.damageBrick(victim, 3, true, true);
    }
  }

  private triggerBombSplash(cx: number, cy: number, sourceBrick: Brick): void {
    this.shakeMagnitude = Math.max(this.shakeMagnitude, 6);
    this.spawnShockwave(cx, cy, '#FF5A36', 78);
    this.spawnParticles(cx, cy, '#FF5A36', 10, 195);
    this.spawnParticles(cx, cy, '#FFB703', 6, 150);

    const blastRadiusX = sourceBrick.w * 1.25;
    const blastRadiusY = sourceBrick.h * 1.6;
    const victims = this.bricks.filter((b) => {
      if (b === sourceBrick || b.kind === 'STEEL') return false;
      const bx = b.x + b.w / 2;
      const by = b.y + b.h / 2;
      return Math.abs(bx - cx) <= blastRadiusX && Math.abs(by - cy) <= blastRadiusY;
    });
    for (const victim of victims) {
      this.damageBrick(victim, 2, true, true);
    }
  }

  private triggerLightningChain(cx: number, cy: number, sourceBrick: Brick): void {
    const candidates = this.bricks
      .filter((b) => b !== sourceBrick && b.kind !== 'STEEL')
      .map((b) => {
        const bx = b.x + b.w / 2;
        const by = b.y + b.h / 2;
        return { brick: b, bx, by, dist: Math.hypot(bx - cx, by - cy) };
      })
      .filter((entry) => entry.dist <= 185)
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 2);

    for (const entry of candidates) {
      this.lightningArcs.push({
        x1: cx,
        y1: cy,
        x2: entry.bx,
        y2: entry.by,
        life: 0.22,
        maxLife: 0.22,
      });
      this.spawnParticles(entry.bx, entry.by, '#5BC0EB', 5, 140);
      this.damageBrick(entry.brick, 1, false, true);
    }
  }

  private triggerRowBlaster(): void {
    const destructibles = this.bricks.filter((b) => b.kind !== 'STEEL');
    if (destructibles.length === 0) return;

    const rows = new Map<number, Brick[]>();
    for (const b of destructibles) {
      const key = Math.round(b.y / 24);
      const bucket = rows.get(key) ?? [];
      bucket.push(b);
      rows.set(key, bucket);
    }

    let bestRow: Brick[] = [];
    for (const list of rows.values()) {
      if (list.length > bestRow.length) {
        bestRow = list;
      }
    }
    if (bestRow.length === 0) return;

    const targetY = bestRow[0].y;
    const targetH = bestRow[0].h;
    this.rowBeams.push({
      y: targetY - 4,
      h: targetH + 8,
      color: '#FF4D8D',
      life: 0.38,
      maxLife: 0.38,
    });
    arcadeAudio.playTntExplosion();
    this.shakeMagnitude = 11;
    this.hitPause = 0.03;
    this.spawnFloatingText(ARENA_WIDTH / 2, targetY - 8, 'ROW BLAST!', '#FF4D8D', 1.3);

    for (const victim of [...bestRow]) {
      this.damageBrick(victim, 99, true, true);
    }
  }

  private spawnPowerUp(x: number, y: number): void {
    const totalWeight = POWER_UP_WEIGHTS.reduce((sum, item) => sum + item.weight, 0);
    let r = Math.random() * totalWeight;
    let chosen: PowerUpType = 'WIDE';
    for (const entry of POWER_UP_WEIGHTS) {
      r -= entry.weight;
      if (r <= 0) {
        chosen = entry.type;
        break;
      }
    }
    this.powerUps.push({
      id: this.nextEntityId++,
      type: chosen,
      x,
      y,
      w: 50,
      h: 20,
      vy: 145 + Math.min(45, this.level * 2),
      pulse: Math.random() * Math.PI * 2,
    });
  }

  private spawnCoin(x: number, y: number, baseValue: number): void {
    const mult = GAME_MODES[this.mode].coinMultiplier;
    const value = Math.max(1, Math.round(baseValue * mult));
    this.coins.push({
      id: this.nextEntityId++,
      x,
      y,
      r: 8,
      vy: 120 + Math.random() * 55,
      vx: (Math.random() - 0.5) * 44,
      value,
      spin: Math.random() * Math.PI * 2,
    });
  }

  private updatePowerUps(dt: number): void {
    const pLeft = this.paddleX - this.paddleWidth / 2 - 4;
    const pRight = this.paddleX + this.paddleWidth / 2 + 4;
    const fallMult = (this.timers.FREEZE ?? 0) > 0 ? 0.62 : 1;
    const magnetOn = (this.timers.MAGNET ?? 0) > 0;

    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const pu = this.powerUps[i];
      if (magnetOn && pu.y > 70) {
        const dx = this.paddleX - pu.x;
        const dy = PADDLE_Y - pu.y;
        const dist = Math.hypot(dx, dy) || 1;
        const pullSpeed = 380;
        pu.x += (dx / dist) * pullSpeed * dt;
        pu.y += Math.max(pu.vy * fallMult, (dy / dist) * pullSpeed) * dt;
      } else {
        pu.y += pu.vy * fallMult * dt;
      }
      pu.pulse += dt * 7;

      if (
        pu.y + pu.h / 2 >= PADDLE_Y &&
        pu.y - pu.h / 2 <= PADDLE_Y + PADDLE_H &&
        pu.x + pu.w / 2 >= pLeft &&
        pu.x - pu.w / 2 <= pRight
      ) {
        this.applyPowerUp(pu.type);
        this.powerUps.splice(i, 1);
        continue;
      }
      if (pu.y > ARENA_HEIGHT + 24) {
        this.powerUps.splice(i, 1);
      }
    }
  }

  private applyPowerUp(type: PowerUpType): void {
    const meta = POWER_UP_META[type];
    arcadeAudio.playPowerUp();
    this.spawnFloatingText(this.paddleX, PADDLE_Y - 22, meta.label.toUpperCase(), meta.color, 1.05);
    this.score += 120 * GAME_MODES[this.mode].scoreMultiplier;

    if (meta.duration > 0) {
      this.timers[type] = meta.duration;
    }

    if (type === 'MULTI') {
      const source = this.balls[0];
      if (source) {
        const speed = this.getCurrentTargetSpeed();
        const extraAngles = [-0.45, 0.45];
        for (const offset of extraAngles) {
          if (this.balls.length >= 6) break;
          const baseAngle = source.stuck ? -Math.PI / 2 : Math.atan2(source.vy, source.vx);
          const ang = baseAngle + offset;
          this.balls.push({
            id: this.nextEntityId++,
            x: source.x,
            y: source.y,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            r: BALL_RADIUS,
            stuck: false,
            stickOffset: 0,
            trail: [],
          });
        }
        if (source.stuck) {
          source.stuck = false;
          source.vx = 0;
          source.vy = -speed;
          this.phase = 'ACTIVE';
        }
      }
    } else if (type === 'LIFE') {
      if (this.mode !== 'HARDCORE') {
        this.lives = Math.min(this.maxLives, this.lives + 1);
      } else {
        this.score += 500;
      }
    } else if (type === 'SHIELD') {
      this.shieldActive = true;
    } else if (type === 'COINS') {
      const bonus = Math.round(6 * GAME_MODES[this.mode].coinMultiplier);
      this.awardCoins(bonus);
      arcadeAudio.playCoinDrop();
      for (let i = 0; i < 4; i++) {
        this.spawnCoin(this.paddleX + (i - 1.5) * 24, PADDLE_Y - 120, 1);
      }
    } else if (type === 'NUKE') {
      this.triggerRowBlaster();
    } else if (type === 'MAGNET') {
      this.spawnShockwave(this.paddleX, PADDLE_Y, '#FFB703', 110);
    } else if (type === 'FREEZE') {
      this.spawnShockwave(ARENA_WIDTH / 2, ARENA_HEIGHT * 0.4, '#7EE8FA', 220);
    }
    this.pushHud(true);
  }

  private awardCoins(amount: number): void {
    if (amount <= 0) return;
    this.coinsRun += amount;
    this.coinsTotal += amount;
    this.callbacks.onCoinsEarned(amount);
  }

  private updateCoins(dt: number): void {
    const pLeft = this.paddleX - this.paddleWidth / 2 - 8;
    const pRight = this.paddleX + this.paddleWidth / 2 + 8;
    const fallMult = (this.timers.FREEZE ?? 0) > 0 ? 0.62 : 1;
    const magnetOn = (this.timers.MAGNET ?? 0) > 0;

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const coin = this.coins[i];
      const dx = this.paddleX - coin.x;
      const dy = PADDLE_Y - coin.y;
      const dist = Math.hypot(dx, dy);

      if (magnetOn && coin.y > 60 && dist > 1) {
        const pull = 1200;
        coin.vx += (dx / dist) * pull * dt;
        coin.vy += (dy / dist) * pull * dt;
        const speed = Math.hypot(coin.vx, coin.vy);
        if (speed > 460) {
          coin.vx = (coin.vx / speed) * 460;
          coin.vy = (coin.vy / speed) * 460;
        }
      } else if (dist > 1 && dist < 145 && coin.y > ARENA_HEIGHT * 0.56) {
        const pull = (1 - dist / 145) * 420;
        coin.vx += (dx / dist) * pull * dt;
        coin.vy += (dy / dist) * pull * dt * 0.35;
      }

      coin.y += coin.vy * fallMult * dt;
      coin.x += coin.vx * dt;
      coin.spin += dt * 7;

      if (coin.x < 16 || coin.x > ARENA_WIDTH - 16) {
        coin.vx *= -0.8;
      }

      if (
        coin.y + coin.r >= PADDLE_Y - 2 &&
        coin.y - coin.r <= PADDLE_Y + PADDLE_H + 4 &&
        coin.x >= pLeft &&
        coin.x <= pRight
      ) {
        arcadeAudio.playCoin();
        this.awardCoins(coin.value);
        this.score += coin.value * 50;
        this.spawnFloatingText(coin.x, PADDLE_Y - 16, `+${coin.value} COIN`, '#F5B731', 0.9);
        this.spawnParticles(coin.x, PADDLE_Y, '#F5B731', 6, 95);
        this.coins.splice(i, 1);
        continue;
      }

      if (coin.y > ARENA_HEIGHT + 24) {
        this.coins.splice(i, 1);
      }
    }
  }

  private spawnParticles(x: number, y: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const mag = (0.35 + Math.random() * 0.85) * speed;
      const life = 0.25 + Math.random() * 0.35;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * mag,
        vy: Math.sin(ang) * mag - 40,
        size: 3 + Math.random() * 4,
        color,
        life,
        maxLife: life,
        gravity: 340,
      });
    }
  }

  private spawnShockwave(x: number, y: number, color: string, maxR: number): void {
    this.shockwaves.push({
      x,
      y,
      r: 8,
      maxR,
      color,
      life: 0.36,
      maxLife: 0.36,
    });
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({
      x: clamp(x, 60, ARENA_WIDTH - 60),
      y,
      vy: -42,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
      scale,
    });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const prog = 1 - sw.life / sw.maxLife;
      sw.r = 8 + (sw.maxR - 8) * prog;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
    }

    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].life -= dt;
      if (this.lightningArcs[i].life <= 0) {
        this.lightningArcs.splice(i, 1);
      }
    }

    for (let i = this.rowBeams.length - 1; i >= 0; i--) {
      this.rowBeams[i].life -= dt;
      if (this.rowBeams[i].life <= 0) {
        this.rowBeams.splice(i, 1);
      }
    }
  }

  private countRemainingBricks(): number {
    let count = 0;
    for (const b of this.bricks) {
      if (b.kind !== 'STEEL') count += 1;
    }
    return count;
  }

  private handleLevelClear(): void {
    this.phase = 'LEVEL_CLEAR';
    arcadeAudio.playLevelClear();

    const modeCfg = GAME_MODES[this.mode];
    const stars = !this.missedBallInLevel ? 3 : this.lives >= 2 ? 2 : 1;
    const bonusCoins = Math.round((5 + this.level * 2 + (this.isBossLevel ? 8 : 0)) * modeCfg.coinMultiplier);
    this.levelBonus = bonusCoins;
    this.starsEarned = stars;
    this.score += Math.round(500 * this.level * modeCfg.scoreMultiplier);
    if (this.score > this.bestScore) this.bestScore = this.score;

    this.awardCoins(bonusCoins);

    // Celebratory pixel confetti burst on stage clear
    const confettiColors = ['#F5B731', '#E04F45', '#36B37E', '#3B82C4', '#FFF0B3'];
    for (let i = 0; i < 4; i++) {
      const fx = 160 + i * 190;
      const fy = 170 + (i % 2) * 55;
      confettiColors.forEach((c) => {
        this.spawnParticles(fx, fy, c, 4, 240);
      });
    }

    const flushedBricks = this.bricksBrokenSinceFlush;
    this.bricksBrokenSinceFlush = 0;

    this.callbacks.onLevelComplete({
      level: this.level,
      score: Math.round(this.score),
      stars,
      bonusCoins,
      bricksBroken: flushedBricks,
    });
    this.pushHud(true);
  }

  private handleGameOver(): void {
    this.phase = 'GAME_OVER';
    arcadeAudio.playGameOver();
    if (this.score > this.bestScore) this.bestScore = this.score;
    const flushedBricks = this.bricksBrokenSinceFlush;
    this.bricksBrokenSinceFlush = 0;
    this.callbacks.onGameOver({
      level: this.level,
      score: Math.round(this.score),
      bricksBroken: flushedBricks,
    });
    this.pushHud(true);
  }

  private pushHud(force: boolean): void {
    if (!force && this.phase === 'PAUSED') return;
    const activePowerUps: ActivePowerUpStatus[] = [];
    for (const key of Object.keys(this.timers) as PowerUpType[]) {
      const rem = this.timers[key];
      const meta = POWER_UP_META[key];
      if (rem && rem > 0 && meta.duration > 0) {
        activePowerUps.push({
          type: key,
          label: meta.label,
          code: meta.code,
          color: meta.color,
          remaining: rem,
          total: meta.duration,
        });
      }
    }

    this.callbacks.onHudUpdate({
      phase: this.phase,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      level: this.level,
      levelName: this.levelName,
      isBossLevel: this.isBossLevel,
      mode: this.mode,
      lives: this.lives,
      maxLives: this.maxLives,
      coinsRun: this.coinsRun,
      coinsTotal: this.coinsTotal,
      bricksRemaining: this.countRemainingBricks(),
      bricksTotal: this.bricksTotal,
      combo: this.combo,
      maxCombo: this.maxCombo,
      shieldActive: this.shieldActive,
      catchReady: (this.timers.CATCH ?? 0) > 0,
      activePowerUps,
      starsEarned: this.starsEarned,
      levelBonus: this.levelBonus,
    });
  }

  // -------------------- RENDER --------------------

  private render(): void {
    const ctx = this.ctx;
    ctx.save();

    if (this.shakeMagnitude > 0.2) {
      const sx = (Math.random() - 0.5) * this.shakeMagnitude;
      const sy = (Math.random() - 0.5) * this.shakeMagnitude;
      ctx.translate(sx, sy);
    }

    // Background deep arcade slate
    const bgGrad = ctx.createLinearGradient(0, 0, 0, ARENA_HEIGHT);
    bgGrad.addColorStop(0, '#0D121B');
    bgGrad.addColorStop(0.55, '#111824');
    bgGrad.addColorStop(1, '#0B0F17');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Subtle arcade grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
    ctx.lineWidth = 1;
    for (let x = 48; x < ARENA_WIDTH; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, ARENA_HEIGHT);
      ctx.stroke();
    }
    for (let y = 64; y < ARENA_HEIGHT; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(ARENA_WIDTH, y);
      ctx.stroke();
    }

    // Twinkling ambient pixel specks
    for (const st of this.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(this.elapsedTime * 2 + st.twinklePhase);
      ctx.fillStyle = `rgba(245, 224, 179, ${st.alpha * twinkle})`;
      ctx.fillRect(st.x, st.y, st.size, st.size);
    }

    // Arena border rails (classic arcade frame with combo heat glow)
    const isHotCombo = this.combo >= 5;
    const railPulse = isHotCombo ? 0.55 + 0.35 * Math.sin(this.elapsedTime * 10) : 0.35;
    ctx.fillStyle = '#252E3F';
    ctx.fillRect(0, 0, 8, ARENA_HEIGHT);
    ctx.fillRect(ARENA_WIDTH - 8, 0, 8, ARENA_HEIGHT);
    ctx.fillRect(0, 0, ARENA_WIDTH, 8);
    ctx.fillStyle = isHotCombo
      ? `rgba(240, 124, 46, ${railPulse})`
      : `rgba(245, 183, 49, ${railPulse})`;
    ctx.fillRect(6, 0, 2, ARENA_HEIGHT);
    ctx.fillRect(ARENA_WIDTH - 8, 0, 2, ARENA_HEIGHT);
    ctx.fillRect(0, 6, ARENA_WIDTH, 2);

    // Stage clear progress bar tucked along top rail
    if (this.bricksTotal > 0) {
      const doneRatio = clamp(1 - this.countRemainingBricks() / this.bricksTotal, 0, 1);
      const barW = (ARENA_WIDTH - 16) * doneRatio;
      ctx.fillStyle = doneRatio > 0.75 ? '#36B37E' : '#F5B731';
      ctx.fillRect(8, 2, barW, 3);
    }

    // Floor Shield energy barrier
    if (this.shieldActive) {
      const shieldAlpha = 0.65 + 0.25 * Math.sin(this.elapsedTime * 8);
      ctx.fillStyle = `rgba(76, 201, 176, ${shieldAlpha * 0.28})`;
      ctx.fillRect(8, ARENA_HEIGHT - 16, ARENA_WIDTH - 16, 8);
      ctx.fillStyle = `rgba(76, 201, 176, ${shieldAlpha})`;
      ctx.fillRect(8, ARENA_HEIGHT - 13, ARENA_WIDTH - 16, 3);
    }

    // Subtle frost border tint while Row Freeze is active
    if ((this.timers.FREEZE ?? 0) > 0) {
      const frostAlpha = 0.22 + 0.08 * Math.sin(this.elapsedTime * 5);
      ctx.strokeStyle = `rgba(126, 232, 250, ${frostAlpha})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(10, 10, ARENA_WIDTH - 20, ARENA_HEIGHT - 20);
    }

    // Bricks
    for (const brick of this.bricks) {
      this.drawBrick(ctx, brick);
    }

    // Horizontal Row Blaster beams
    for (const beam of this.rowBeams) {
      const alpha = Math.max(0, beam.life / beam.maxLife);
      ctx.globalAlpha = alpha * 0.72;
      ctx.fillStyle = beam.color;
      ctx.fillRect(8, beam.y, ARENA_WIDTH - 16, beam.h);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(8, beam.y + beam.h * 0.34, ARENA_WIDTH - 16, beam.h * 0.32);
      ctx.globalAlpha = 1;
    }

    // Chain lightning arcs
    for (const arc of this.lightningArcs) {
      const alpha = Math.max(0, arc.life / arc.maxLife);
      const segments = 5;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#5BC0EB';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(arc.x1, arc.y1);
      for (let s = 1; s < segments; s++) {
        const t = s / segments;
        const jx = (Math.random() - 0.5) * 18;
        const jy = (Math.random() - 0.5) * 18;
        ctx.lineTo(arc.x1 + (arc.x2 - arc.x1) * t + jx, arc.y1 + (arc.y2 - arc.y1) * t + jy);
      }
      ctx.lineTo(arc.x2, arc.y2);
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Shockwaves
    for (const sw of this.shockwaves) {
      const alpha = sw.life / sw.maxLife;
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 4 * alpha;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Power-up capsules
    for (const pu of this.powerUps) {
      this.drawPowerUp(ctx, pu);
    }

    // Coin drops
    for (const coin of this.coins) {
      this.drawCoin(ctx, coin);
    }

    // Lasers
    for (const bolt of this.lasers) {
      ctx.fillStyle = '#F5B731';
      ctx.fillRect(bolt.x - bolt.w / 2, bolt.y, bolt.w, bolt.h);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(bolt.x - 1, bolt.y + 2, 2, bolt.h - 4);
    }

    // Paddle
    this.drawPaddle(ctx);

    // Balls + trails
    for (const ball of this.balls) {
      this.drawBall(ctx, ball);
    }

    // Particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Floating score/callout text
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${Math.round(13 * ft.scale)}px "Silkscreen", monospace`;
      ctx.fillStyle = '#090C12';
      ctx.fillText(ft.text, ft.x + 2, ft.y + 2);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    // Aim trajectory dots & crisp ready prompt when ball is waiting to launch
    if (this.phase === 'READY') {
      const stuckBall = this.balls.find((b) => b.stuck);
      if (stuckBall) {
        const offsetRatio = clamp(stuckBall.stickOffset / (this.paddleWidth * 0.5), -0.8, 0.8);
        const angle = -Math.PI / 2 + offsetRatio * 0.72;
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        for (let step = 1; step <= 6; step++) {
          const dotX = stuckBall.x + dx * (step * 22);
          const dotY = stuckBall.y + dy * (step * 22);
          ctx.globalAlpha = 0.85 - step * 0.11;
          ctx.fillStyle = '#F5B731';
          ctx.beginPath();
          ctx.arc(dotX, dotY, Math.max(1.8, 3.6 - step * 0.3), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      const pulse = 0.65 + 0.35 * Math.sin(this.elapsedTime * 5);
      ctx.globalAlpha = pulse;
      ctx.font = '700 13px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#F5B731';
      ctx.fillText('TAP, CLICK, OR SPACE TO LAUNCH', ARENA_WIDTH / 2, PADDLE_Y - 58);
      ctx.globalAlpha = 1;
    }

    // Live Combo Heat callout tucked subtly in top-right inner corner during active streaks
    if (this.phase === 'ACTIVE' && this.combo >= 3) {
      const mult = 1 + Math.min(2.5, Math.floor(this.combo / 3) * 0.25);
      ctx.save();
      ctx.textAlign = 'right';
      ctx.font = '700 14px "Silkscreen", monospace';
      ctx.fillStyle = '#090C12';
      ctx.fillText(`${this.combo}× (${mult.toFixed(2).replace(/\.00$/, '')}x)`, ARENA_WIDTH - 20, 34);
      ctx.fillStyle = this.combo >= 8 ? '#E04F45' : '#F5B731';
      ctx.fillText(`${this.combo}× (${mult.toFixed(2).replace(/\.00$/, '')}x)`, ARENA_WIDTH - 22, 32);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawBrick(ctx: CanvasRenderingContext2D, brick: Brick): void {
    const { x, y, w, h, kind, hp, maxHp, hitFlash } = brick;
    const baseColor = hitFlash > 0.25 ? '#FFF3D1' : brick.color;

    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fillRect(x + 2, y + 3, w, h);

    // Main body
    ctx.fillStyle = baseColor;
    ctx.fillRect(x, y, w, h);

    // Retro pixel bevel highlight & shadow
    ctx.fillStyle = hitFlash > 0.25 ? '#FFFFFF' : shadeHex(brick.color, 42);
    ctx.fillRect(x, y, w, 3);
    ctx.fillRect(x, y, 3, h);

    ctx.fillStyle = shadeHex(brick.color, -45);
    ctx.fillRect(x, y + h - 3, w, 3);
    ctx.fillRect(x + w - 3, y, 3, h);

    if (kind === 'STEEL') {
      ctx.fillStyle = '#2B3444';
      ctx.fillRect(x + 6, y + 6, 3, 3);
      ctx.fillRect(x + w - 9, y + 6, 3, 3);
      ctx.fillRect(x + 6, y + h - 9, 3, 3);
      ctx.fillRect(x + w - 9, y + h - 9, 3, 3);
    } else if (kind === 'TNT') {
      // Gold band + TNT text
      ctx.fillStyle = '#F5B731';
      ctx.fillRect(x + 3, y + 6, w - 6, h - 12);
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#3B0D0A';
      ctx.fillText('TNT', x + w / 2, y + h / 2 + 0.5);
      // Animated fuse spark dot
      if (Math.sin(this.elapsedTime * 14 + brick.id) > 0) {
        ctx.fillStyle = '#FFE88A';
        ctx.fillRect(x + w / 2 - 2, y - 2, 4, 4);
      }
    } else if (kind === 'GOLD') {
      const shimmerX = x + ((this.elapsedTime * 48 + brick.id * 23) % (w + 18)) - 9;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + 2, y + 2, w - 4, h - 4);
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.moveTo(shimmerX, y);
      ctx.lineTo(shimmerX + 8, y);
      ctx.lineTo(shimmerX - 2, y + h);
      ctx.lineTo(shimmerX - 10, y + h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.font = '700 11px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#3F2700';
      ctx.fillText('$', x + w / 2, y + h / 2 + 0.5);
    } else if (kind === 'ARMOR') {
      // Inner armor plate + HP pips
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);

      // Show cracks when damaged
      if (hp < maxHp) {
        ctx.strokeStyle = '#0E1117';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.35, y + 3);
        ctx.lineTo(x + w * 0.48, y + h * 0.5);
        ctx.lineTo(x + w * 0.4, y + h - 3);
        if (maxHp - hp >= 2) {
          ctx.moveTo(x + w * 0.72, y + 4);
          ctx.lineTo(x + w * 0.58, y + h * 0.62);
        }
        ctx.stroke();
      } else {
        // Small HP dots
        const dotCount = Math.min(4, hp);
        const startX = x + w / 2 - ((dotCount - 1) * 7) / 2;
        ctx.fillStyle = 'rgba(255,255,255,0.82)';
        for (let i = 0; i < dotCount; i++) {
          ctx.fillRect(startX + i * 7 - 1.5, y + h / 2 - 1.5, 3, 3);
        }
      }
    }
    ctx.textBaseline = 'alphabetic';
  }

  private drawPaddle(ctx: CanvasRenderingContext2D): void {
    const squashY = this.paddleSquash * 3;
    const w = this.paddleWidth + this.paddleSquash * 8;
    const h = PADDLE_H - squashY * 0.4;
    const x = this.paddleX - w / 2;
    const y = PADDLE_Y + squashY;
    const skin = this.equippedSkin;

    // Ground glow
    ctx.fillStyle =
      (this.timers.LASER ?? 0) > 0
        ? 'rgba(224, 79, 69, 0.28)'
        : (this.timers.FIRE ?? 0) > 0
          ? 'rgba(240, 124, 46, 0.28)'
          : skin.glowColor;
    ctx.fillRect(x - 4, y - 3, w + 8, h + 8);

    // Equipped custom paddle body gradient
    const bodyGrad = ctx.createLinearGradient(0, y, 0, y + h);
    bodyGrad.addColorStop(0, skin.bodyGradient[0]);
    bodyGrad.addColorStop(1, skin.bodyGradient[1]);
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(x, y, w, h);

    // End bumpers
    ctx.fillStyle = (this.timers.LASER ?? 0) > 0 ? '#E04F45' : skin.tipColor;
    ctx.fillRect(x, y, 12, h);
    ctx.fillRect(x + w - 12, y, 12, h);

    // Center accent notch
    ctx.fillStyle = (this.timers.CATCH ?? 0) > 0 ? '#9C82E8' : skin.accentColor;
    ctx.fillRect(this.paddleX - 10, y + 3, 20, h - 6);

    // Decorative rivets matching Store preview
    ctx.fillStyle = skin.rivetColor;
    ctx.fillRect(x + 17, y + h / 2 - 2, 4, 4);
    ctx.fillRect(x + w - 21, y + h / 2 - 2, 4, 4);

    // Laser turrets when active
    if ((this.timers.LASER ?? 0) > 0) {
      ctx.fillStyle = '#E04F45';
      ctx.fillRect(x + 8, y - 7, 6, 8);
      ctx.fillRect(x + w - 14, y - 7, 6, 8);
      ctx.fillStyle = '#F5B731';
      ctx.fillRect(x + 9.5, y - 9, 3, 3);
      ctx.fillRect(x + w - 12.5, y - 9, 3, 3);
    }

    // Magnet field arc hovering above paddle
    if ((this.timers.MAGNET ?? 0) > 0) {
      const pulse = 0.45 + 0.35 * Math.sin(this.elapsedTime * 9);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 183, 3, ${pulse})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.paddleX, y + 2, w * 0.46, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.restore();
    }

    // Top specular line
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(x + 1, y + 1, w - 2, 2);
  }

  private drawBall(ctx: CanvasRenderingContext2D, ball: Ball): void {
    const isFire = (this.timers.FIRE ?? 0) > 0;
    const isBomb = (this.timers.BOMB ?? 0) > 0;
    const isPierce = (this.timers.PIERCE ?? 0) > 0;
    const isGiant = (this.timers.GIANT ?? 0) > 0;
    const trailColor = isFire
      ? '#F07C2E'
      : isBomb
        ? '#FF5A36'
        : isPierce
          ? '#5BC0EB'
          : isGiant
            ? '#E8873E'
            : '#F5B731';

    // Trail
    ball.trail.forEach((pt, idx) => {
      const ratio = (idx + 1) / (ball.trail.length + 1);
      ctx.globalAlpha = ratio * 0.35;
      ctx.fillStyle = trailColor;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, ball.r * (0.45 + ratio * 0.45), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Outer glow for powered balls
    if (isFire || isBomb || isPierce || isGiant) {
      ctx.fillStyle = isFire
        ? 'rgba(240, 124, 46, 0.35)'
        : isBomb
          ? 'rgba(255, 90, 54, 0.35)'
          : isPierce
            ? 'rgba(91, 192, 235, 0.35)'
            : 'rgba(232, 135, 62, 0.28)';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r + 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ball body
    const grad = ctx.createRadialGradient(
      ball.x - 2.5,
      ball.y - 2.5,
      1,
      ball.x,
      ball.y,
      ball.r,
    );
    if (isFire) {
      grad.addColorStop(0, '#FFF6C9');
      grad.addColorStop(0.55, '#F5B731');
      grad.addColorStop(1, '#E04F45');
    } else if (isBomb) {
      grad.addColorStop(0, '#FFE8A3');
      grad.addColorStop(0.5, '#FF5A36');
      grad.addColorStop(1, '#611308');
    } else if (isPierce) {
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.55, '#7EE8FA');
      grad.addColorStop(1, '#0F6B94');
    } else if (isGiant) {
      grad.addColorStop(0, '#FFF0D6');
      grad.addColorStop(0.6, '#E8873E');
      grad.addColorStop(1, '#6B330C');
    } else {
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.6, '#E4E9F2');
      grad.addColorStop(1, '#8C9AB0');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawPowerUp(ctx: CanvasRenderingContext2D, pu: FallingPowerUp): void {
    const meta = POWER_UP_META[pu.type];
    const halfW = pu.w / 2;
    const halfH = pu.h / 2;
    const shortLabels: Record<PowerUpType, string> = {
      WIDE: 'WIDE',
      MULTI: '×3',
      FIRE: 'FIRE',
      LASER: 'LASER',
      SLOW: 'SLOW',
      LIFE: '+1UP',
      CATCH: 'HOLD',
      SHIELD: 'SHLD',
      COINS: 'COIN',
      MAGNET: 'MAG',
      BOMB: 'BOMB',
      GIANT: 'BIG',
      PIERCE: 'ZAP',
      FREEZE: 'ICE',
      NUKE: 'NOVA',
    };

    // Soft outer halo so players spot drops instantly
    ctx.fillStyle = meta.color;
    ctx.globalAlpha = 0.22 + 0.08 * Math.sin(pu.pulse);
    ctx.fillRect(pu.x - halfW - 3, pu.y - halfH - 3, pu.w + 6, pu.h + 6);
    ctx.globalAlpha = 1;

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.fillRect(pu.x - halfW + 2, pu.y - halfH + 3, pu.w, pu.h);

    // Capsule box
    ctx.fillStyle = meta.color;
    ctx.fillRect(pu.x - halfW, pu.y - halfH, pu.w, pu.h);

    // Retro highlight border
    ctx.strokeStyle = Math.sin(pu.pulse) > 0 ? '#FFFFFF' : 'rgba(14,17,23,0.75)';
    ctx.lineWidth = 2;
    ctx.strokeRect(pu.x - halfW + 1, pu.y - halfH + 1, pu.w - 2, pu.h - 2);

    ctx.font = '700 9.5px "Silkscreen", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = meta.textColor;
    ctx.fillText(shortLabels[pu.type], pu.x, pu.y + 0.5);
    ctx.textBaseline = 'alphabetic';
  }

  private drawCoin(ctx: CanvasRenderingContext2D, coin: CoinDrop): void {
    const scaleX = Math.max(0.32, Math.abs(Math.cos(coin.spin)));
    ctx.save();
    ctx.translate(coin.x, coin.y);
    ctx.scale(scaleX, 1);

    ctx.fillStyle = '#B87A14';
    ctx.beginPath();
    ctx.arc(0, 1.5, coin.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F5B731';
    ctx.beginPath();
    ctx.arc(0, 0, coin.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FFF0B3';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, coin.r - 2.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }
}
