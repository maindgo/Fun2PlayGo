export type AppScreen = 'SPLASH' | 'MENU' | 'PLAYING';

export type MenuModal = 'NONE' | 'LEVELS' | 'MODES' | 'SETTINGS' | 'STORE' | 'DOWNLOAD';

export type PlayPhase = 'READY' | 'ACTIVE' | 'PAUSED' | 'LEVEL_CLEAR' | 'GAME_OVER';

export type GameModeId = 'CLASSIC' | 'RUSH' | 'ZEN' | 'HARDCORE';

export interface GameModeConfig {
  id: GameModeId;
  name: string;
  tagline: string;
  description: string;
  lives: number;
  speedMultiplier: number;
  paddleScale: number;
  powerUpDropChance: number;
  coinMultiplier: number;
  scoreMultiplier: number;
  endlessRetryOnMiss: boolean;
}

export type BrickKind = 'NORMAL' | 'ARMOR' | 'STEEL' | 'TNT' | 'GOLD';

export interface Brick {
  id: number;
  x: number;
  y: number;
  baseX: number;
  w: number;
  h: number;
  kind: BrickKind;
  hp: number;
  maxHp: number;
  color: string;
  points: number;
  row: number;
  col: number;
  moveAmp: number;
  moveSpeed: number;
  movePhase: number;
  hitFlash: number;
}

export type PowerUpType =
  | 'WIDE'
  | 'MULTI'
  | 'FIRE'
  | 'LASER'
  | 'SLOW'
  | 'LIFE'
  | 'CATCH'
  | 'SHIELD'
  | 'COINS'
  | 'MAGNET'
  | 'BOMB'
  | 'GIANT'
  | 'PIERCE'
  | 'FREEZE'
  | 'NUKE';

export interface PowerUpMeta {
  type: PowerUpType;
  code: string;
  label: string;
  color: string;
  textColor: string;
  duration: number; // seconds, 0 = instant/charges
}

export interface FallingPowerUp {
  id: number;
  type: PowerUpType;
  x: number;
  y: number;
  w: number;
  h: number;
  vy: number;
  pulse: number;
}

export interface CoinDrop {
  id: number;
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  value: number;
  spin: number;
}

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  stuck: boolean;
  stickOffset: number;
  trail: Array<{ x: number; y: number }>;
}

export interface LaserBolt {
  x: number;
  y: number;
  vy: number;
  w: number;
  h: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
}

export interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface ActivePowerUpStatus {
  type: PowerUpType;
  label: string;
  code: string;
  color: string;
  remaining: number;
  total: number;
}

export interface HudSnapshot {
  phase: PlayPhase;
  score: number;
  bestScore: number;
  level: number;
  levelName: string;
  isBossLevel: boolean;
  mode: GameModeId;
  lives: number;
  maxLives: number;
  coinsRun: number;
  coinsTotal: number;
  bricksRemaining: number;
  bricksTotal: number;
  combo: number;
  maxCombo: number;
  shieldActive: boolean;
  catchReady: boolean;
  activePowerUps: ActivePowerUpStatus[];
  starsEarned: number;
  levelBonus: number;
}

export interface GameSettings {
  sfxEnabled: boolean;
  sfxVolume: number; // 0..1
  musicEnabled: boolean;
  musicVolume: number; // 0..1
  sensitivity: number; // 0.5..2.0
}

export interface LevelRecord {
  bestScore: number;
  stars: number; // 1..3
}

export interface PlayerProgress {
  playerId: string;
  coins: number;
  highScore: number;
  maxUnlockedLevel: number;
  selectedLevel: number;
  selectedMode: GameModeId;
  levelRecords: Record<number, LevelRecord>;
  totalBricksBroken: number;
  totalRuns: number;
  unlockedSkins: string[];
  equippedSkin: string;
  lastDailyClaim?: string;
}

export interface PaddleSkinPreview {
  id: string;
  name: string;
  price: number;
  description: string;
  bodyGradient: [string, string];
  accentColor: string;
  tipColor: string;
  rivetColor: string;
  glowColor: string;
}
