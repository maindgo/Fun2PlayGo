import { GameModeConfig, GameModeId, PaddleSkinPreview, PowerUpMeta, PowerUpType } from './types';

export const ARCADE_TICKER_ITEMS = [
  'Endless Retro Brick Breaker',
  'TNT Chain Explosions',
  '9 Classic Power-Ups',
  '4 Arcade Game Modes',
  'Unlock Custom Paddles in the Store',
];

export const ARENA_WIDTH = 900;
export const ARENA_HEIGHT = 600;
export const GRID_COLS = 12;
export const BRICK_GAP = 6;
export const GRID_MARGIN_X = 48;
export const GRID_TOP = 64;
export const BRICK_HEIGHT = 24;
export const BRICK_WIDTH = (ARENA_WIDTH - GRID_MARGIN_X * 2 - BRICK_GAP * (GRID_COLS - 1)) / GRID_COLS;

export const GAME_MODES: Record<GameModeId, GameModeConfig> = {
  CLASSIC: {
    id: 'CLASSIC',
    name: 'Classic Endless',
    tagline: 'Balanced arcade climb',
    description: 'Start with 3 lives and climb endless levels where each wave grows faster and tougher.',
    lives: 3,
    speedMultiplier: 1.0,
    paddleScale: 1.0,
    powerUpDropChance: 0.3,
    coinMultiplier: 1,
    scoreMultiplier: 1,
    endlessRetryOnMiss: false,
  },
  RUSH: {
    id: 'RUSH',
    name: 'Brick Mania Rush',
    tagline: 'Fast speed · Frequent drops',
    description: 'Higher ball speed, heavy TNT chain reactions, 2× score multiplier, and packed power-up drops.',
    lives: 3,
    speedMultiplier: 1.24,
    paddleScale: 1.04,
    powerUpDropChance: 0.44,
    coinMultiplier: 1.5,
    scoreMultiplier: 2,
    endlessRetryOnMiss: false,
  },
  ZEN: {
    id: 'ZEN',
    name: 'Zen Chill',
    tagline: 'Wide paddle · No game over',
    description: 'Relaxed ball pace, wider paddle, and instant relaunch on miss so you can break bricks freely.',
    lives: 3,
    speedMultiplier: 0.8,
    paddleScale: 1.32,
    powerUpDropChance: 0.28,
    coinMultiplier: 0.5,
    scoreMultiplier: 0.75,
    endlessRetryOnMiss: true,
  },
  HARDCORE: {
    id: 'HARDCORE',
    name: 'One-Ball Hardcore',
    tagline: '1 life · 2× coins',
    description: 'Zero spare lives and aggressive speed scaling. Built for high-score chasers earning extra coins.',
    lives: 1,
    speedMultiplier: 1.2,
    paddleScale: 0.88,
    powerUpDropChance: 0.2,
    coinMultiplier: 2,
    scoreMultiplier: 2.5,
    endlessRetryOnMiss: false,
  },
};

export const GAME_MODE_LIST: GameModeConfig[] = [
  GAME_MODES.CLASSIC,
  GAME_MODES.RUSH,
  GAME_MODES.ZEN,
  GAME_MODES.HARDCORE,
];

export const POWER_UP_META: Record<PowerUpType, PowerUpMeta> = {
  WIDE: {
    type: 'WIDE',
    code: 'W',
    label: 'Wide Paddle',
    color: '#36B37E',
    textColor: '#062116',
    duration: 13,
  },
  MULTI: {
    type: 'MULTI',
    code: 'M',
    label: 'Multi-Ball',
    color: '#3B82C4',
    textColor: '#F2F4F8',
    duration: 0,
  },
  FIRE: {
    type: 'FIRE',
    code: 'F',
    label: 'Fireball',
    color: '#F07C2E',
    textColor: '#1E0D02',
    duration: 9,
  },
  LASER: {
    type: 'LASER',
    code: 'L',
    label: 'Laser',
    color: '#E04F45',
    textColor: '#FFFFFF',
    duration: 10,
  },
  SLOW: {
    type: 'SLOW',
    code: 'S',
    label: 'Slow Ball',
    color: '#6CA6CD',
    textColor: '#0B1824',
    duration: 11,
  },
  LIFE: {
    type: 'LIFE',
    code: '+',
    label: 'Extra Life',
    color: '#E86A8C',
    textColor: '#250711',
    duration: 0,
  },
  CATCH: {
    type: 'CATCH',
    code: 'C',
    label: 'Catch Paddle',
    color: '#9C82E8',
    textColor: '#160E2E',
    duration: 12,
  },
  SHIELD: {
    type: 'SHIELD',
    code: 'G',
    label: 'Floor Shield',
    color: '#4CC9B0',
    textColor: '#05221D',
    duration: 0,
  },
  COINS: {
    type: 'COINS',
    code: '$',
    label: 'Coin Burst',
    color: '#F5B731',
    textColor: '#1E1402',
    duration: 0,
  },
  MAGNET: {
    type: 'MAGNET',
    code: 'U',
    label: 'Loot Magnet',
    color: '#FFB703',
    textColor: '#231400',
    duration: 12,
  },
  BOMB: {
    type: 'BOMB',
    code: 'B',
    label: 'Bomb Ball',
    color: '#FF5A36',
    textColor: '#FFFFFF',
    duration: 8,
  },
  GIANT: {
    type: 'GIANT',
    code: 'X',
    label: 'Giant Ball',
    color: '#E8873E',
    textColor: '#1F0D02',
    duration: 10,
  },
  PIERCE: {
    type: 'PIERCE',
    code: 'Z',
    label: 'Lightning Chain',
    color: '#5BC0EB',
    textColor: '#05202E',
    duration: 9,
  },
  FREEZE: {
    type: 'FREEZE',
    code: 'I',
    label: 'Row Freeze',
    color: '#7EE8FA',
    textColor: '#05262E',
    duration: 10,
  },
  NUKE: {
    type: 'NUKE',
    code: 'N',
    label: 'Row Blaster',
    color: '#FF4D8D',
    textColor: '#290414',
    duration: 0,
  },
};

export const POWER_UP_WEIGHTS: Array<{ type: PowerUpType; weight: number }> = [
  { type: 'WIDE', weight: 13 },
  { type: 'MULTI', weight: 13 },
  { type: 'FIRE', weight: 9 },
  { type: 'LASER', weight: 9 },
  { type: 'SLOW', weight: 8 },
  { type: 'SHIELD', weight: 9 },
  { type: 'CATCH', weight: 7 },
  { type: 'COINS', weight: 10 },
  { type: 'MAGNET', weight: 10 },
  { type: 'BOMB', weight: 8 },
  { type: 'GIANT', weight: 9 },
  { type: 'PIERCE', weight: 9 },
  { type: 'FREEZE', weight: 7 },
  { type: 'NUKE', weight: 6 },
  { type: 'LIFE', weight: 4 },
];

export const PADDLE_SKINS: PaddleSkinPreview[] = [
  {
    id: 'classic-steel',
    name: 'Classic Arcade Steel',
    price: 0,
    description: 'Balanced brushed alloy paddle issued to every player.',
    bodyGradient: ['#D7DEE9', '#7B879B'],
    accentColor: '#F5B731',
    tipColor: '#E04F45',
    rivetColor: '#2F394A',
    glowColor: 'rgba(245,183,49,0.22)',
  },
  {
    id: 'tnt-striker',
    name: 'TNT Blast Red',
    price: 150,
    description: 'Forged crimson crate frame with hazard brass end-caps.',
    bodyGradient: ['#E55C52', '#9D261F'],
    accentColor: '#F5B731',
    tipColor: '#F5B731',
    rivetColor: '#3E110E',
    glowColor: 'rgba(224,79,69,0.28)',
  },
  {
    id: 'golden-sovereign',
    name: 'Golden Sovereign',
    price: 350,
    description: 'Burnished cabinet gold bar plated for high-score veterans.',
    bodyGradient: ['#F8CA57', '#B87A14'],
    accentColor: '#FFF0C2',
    tipColor: '#E04F45',
    rivetColor: '#5B3A04',
    glowColor: 'rgba(245,183,49,0.34)',
  },
  {
    id: 'emerald-circuit',
    name: 'Emerald Pulse',
    price: 250,
    description: 'Retro PCB green rail with crisp copper contact bumpers.',
    bodyGradient: ['#48C994', '#1F7A56'],
    accentColor: '#E4F9EE',
    tipColor: '#F07C2E',
    rivetColor: '#0E3B29',
    glowColor: 'rgba(54,179,126,0.28)',
  },
  {
    id: 'walnut-cabinet',
    name: '1984 Walnut Trim',
    price: 200,
    description: 'Warm arcade parlor wood grain inspired by early cabinets.',
    bodyGradient: ['#B87E4E', '#6B3F22'],
    accentColor: '#F2C17A',
    tipColor: '#3B82C4',
    rivetColor: '#351D0E',
    glowColor: 'rgba(240,124,46,0.22)',
  },
  {
    id: 'cobalt-vanguard',
    name: 'Cobalt Vanguard',
    price: 450,
    description: 'Reinforced deep-blue chassis with titanium rebound rails.',
    bodyGradient: ['#589CE0', '#255282'],
    accentColor: '#BFE0FF',
    tipColor: '#F5B731',
    rivetColor: '#10263D',
    glowColor: 'rgba(59,130,196,0.30)',
  },
];

export const BRICK_PALETTE = [
  '#E04F45', // Brick coral red
  '#F07C2E', // Tangerine
  '#F5B731', // Amber gold
  '#36B37E', // Arcade emerald
  '#3B82C4', // Cobalt blue
  '#9C82E8', // Retro violet
  '#E06C9F', // Arcade rose
];
