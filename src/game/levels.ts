import {
  BRICK_GAP,
  BRICK_HEIGHT,
  BRICK_PALETTE,
  BRICK_WIDTH,
  GRID_COLS,
  GRID_MARGIN_X,
  GRID_TOP,
} from './constants';
import { Brick, BrickKind } from './types';

export interface GeneratedLevel {
  level: number;
  name: string;
  isBoss: boolean;
  baseSpeed: number;
  paddleWidth: number;
  bricks: Brick[];
  destructibleCount: number;
}

// Legend:
// . = empty
// 1 = normal (1 HP)
// 2 = armor (2 HP)
// 3 = heavy armor (3 HP)
// 4 = mega armor (4 HP)
// T = TNT explosive brick (chain 3x3 blast)
// G = Gold bonus brick (high points + guaranteed coin drop)
// S = Unbreakable Steel barrier
const HANDCRAFTED_PATTERNS: Array<{ name: string; rows: string[] }> = [
  {
    name: 'Classic Wall',
    rows: [
      '111111111111',
      '11111G1G1111',
      '1111T11T1111',
      '111111111111',
      '.1111111111.',
    ],
  },
  {
    name: 'Twin Peaks',
    rows: [
      '..11....11..',
      '.1221..1221.',
      '12G21TT12G21',
      '122111111221',
      '11111..11111',
      '.111....111.',
    ],
  },
  {
    name: 'Checker Matrix',
    rows: [
      '2.1.2.2.1.2.',
      '.1.2.GG.2.1.',
      '1.2.T11T.2.1',
      '.2.1.22.1.2.',
      '1.1.2..2.1.1',
      '.1.1.11.1.1.',
    ],
  },
  {
    name: 'Diamond Core',
    rows: [
      '.....GG.....',
      '....2222....',
      '...21TT12...',
      '..21333312..',
      '.2121..1212.',
      '..21111112..',
      '...11..11...',
    ],
  },
  {
    name: 'TNT Fortress',
    rows: [
      'SS.33GG33.SS',
      '.23T2222T32.',
      '.2232TT2322.',
      '112222222211',
      '1..1T..T1..1',
      '111111111111',
    ],
  },
  {
    name: 'Arcade Invader',
    rows: [
      '..1......1..',
      '...1.GG.1...',
      '..22222222..',
      '.22.3223.22.',
      '222T2222T222',
      '2.22222222.2',
      '2.2......2.2',
      '...22..22...',
    ],
  },
  {
    name: 'Arrowhead',
    rows: [
      '.....33.....',
      '....3GG3....',
      '...23TT32...',
      '..22222222..',
      '.1212..2121.',
      '1111....1111',
      'S..111111..S',
    ],
  },
  {
    name: 'Citadel Gate',
    rows: [
      '333.GGGG.333',
      '3T3.2222.3T3',
      '323.2TT2.323',
      '222S2222S222',
      '.111.11.111.',
      '.1111111111.',
      '..11.11.11..',
    ],
  },
  {
    name: 'Blast Corridor',
    rows: [
      'S222GGGG222S',
      '.2T22TT22T2.',
      '.3223223223.',
      'S.22222222.S',
      '.1T112211T1.',
      '.1111111111.',
      '11..1111..11',
    ],
  },
  {
    name: 'Iron Bastion',
    rows: [
      'S.44GGGG44.S',
      'S33T3333T33S',
      '.323T44T323.',
      '.2222222222.',
      'SS.2T..T2.SS',
      '..22222222..',
      '.1111..1111.',
    ],
  },
  {
    name: 'Spiral Reactor',
    rows: [
      '333333333333',
      '3..........3',
      '3.222GG222.3',
      '3.2T.44.T2.3',
      '3.2.2TT2.2.3',
      '3.22222222.3',
      '2..111111..2',
    ],
  },
  {
    name: 'Grand Foundry',
    rows: [
      'SS44GGGG44SS',
      '.3T34TT43T3.',
      '333333333333',
      '.22T2222T22.',
      'S.22333322.S',
      '112222222211',
      '.11T1111T11.',
    ],
  },
];

const PROCEDURAL_NAMES = [
  'Neon Foundry',
  'Crimson Wall',
  'Amber Spire',
  'Steel Rift',
  'Blast Grid',
  'Obsidian Vault',
  'TNT Gauntlet',
  'Titan Keep',
  'Volt Matrix',
  'Solar Siege',
];

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildProceduralRows(level: number): string[] {
  const rand = seededRandom(level * 997 + 131);
  const rowsCount = Math.min(9, 6 + Math.floor((level - 12) / 5));
  const halfCols = GRID_COLS / 2;
  const rows: string[] = [];
  const tier = Math.min(4, 2 + Math.floor((level - 10) / 6));
  const isBoss = level % 5 === 0;

  for (let r = 0; r < rowsCount; r++) {
    let left = '';
    for (let c = 0; c < halfCols; c++) {
      const roll = rand();
      const density = isBoss ? 0.88 : 0.72 + Math.min(0.18, (level - 12) * 0.01);
      if (roll > density) {
        left += '.';
      } else if (roll < 0.075) {
        left += 'T';
      } else if (roll < 0.145) {
        left += 'G';
      } else if (r >= 1 && r <= rowsCount - 2 && c <= 1 && level >= 14 && roll < 0.195 && !isBoss) {
        left += 'S';
      } else if (r === 0 && roll < 0.45) {
        left += String(Math.min(4, tier));
      } else if (r < rowsCount / 2) {
        const hp = Math.max(1, Math.min(4, tier - Math.floor(rand() * 2)));
        left += String(hp);
      } else {
        const hp = Math.max(1, Math.min(3, tier - 1));
        left += String(hp);
      }
    }
    const right = left.split('').reverse().join('');
    rows.push(left + right);
  }

  // Ensure bottom row isn't sealed with steel
  rows[rows.length - 1] = rows[rows.length - 1].replace(/S/g, '2');

  // Ensure at least two TNT bricks for fun chain reactions
  const joined = rows.join('');
  if (!joined.includes('T')) {
    const midRow = Math.floor(rowsCount / 2);
    const arr = rows[midRow].split('');
    arr[3] = 'T';
    arr[GRID_COLS - 4] = 'T';
    rows[midRow] = arr.join('');
  }

  if (isBoss) {
    const topArr = rows[0].split('');
    topArr[4] = 'G';
    topArr[5] = '4';
    topArr[6] = '4';
    topArr[7] = 'G';
    rows[0] = topArr.join('');
  }

  return rows;
}

export function generateLevel(level: number): GeneratedLevel {
  const safeLevel = Math.max(1, Math.floor(level));
  const isBoss = safeLevel % 5 === 0;
  const pattern =
    safeLevel <= HANDCRAFTED_PATTERNS.length
      ? HANDCRAFTED_PATTERNS[safeLevel - 1]
      : {
          name: isBoss
            ? `Boss Wave ${safeLevel}`
            : PROCEDURAL_NAMES[(safeLevel - 1) % PROCEDURAL_NAMES.length],
          rows: buildProceduralRows(safeLevel),
        };

  // Progressive difficulty scaling: every level is noticeably brisker & tougher
  const baseSpeed = Math.min(620, 355 + (safeLevel - 1) * 18);
  const paddleWidth = Math.max(92, 132 - Math.floor((safeLevel - 1) / 3) * 4);

  const bricks: Brick[] = [];
  let idCounter = 1;
  let destructibleCount = 0;

  const extraHpTier = safeLevel > 12 ? Math.min(2, Math.floor((safeLevel - 10) / 8)) : 0;

  pattern.rows.forEach((rowStr, r) => {
    for (let c = 0; c < Math.min(GRID_COLS, rowStr.length); c++) {
      const ch = rowStr[c];
      if (ch === '.' || ch === ' ') continue;

      let kind: BrickKind = 'NORMAL';
      let hp = 1;
      let color = BRICK_PALETTE[(r + safeLevel - 1) % BRICK_PALETTE.length];
      let points = 100;

      if (ch === 'S') {
        kind = 'STEEL';
        hp = 999;
        color = '#657084';
        points = 0;
      } else if (ch === 'T') {
        kind = 'TNT';
        hp = 1;
        color = '#E04F45';
        points = 180;
      } else if (ch === 'G') {
        kind = 'GOLD';
        hp = 1;
        color = '#F5B731';
        points = 260;
      } else {
        const parsedHp = Number.parseInt(ch, 10);
        hp = Math.min(5, (Number.isNaN(parsedHp) ? 1 : parsedHp) + (parsedHp >= 2 ? extraHpTier : 0));
        kind = hp >= 2 ? 'ARMOR' : 'NORMAL';
        points = hp * 100;
        if (hp === 2) color = '#3B82C4';
        if (hp === 3) color = '#9C82E8';
        if (hp >= 4) color = '#E06C9F';
      }

      if (kind !== 'STEEL') {
        destructibleCount += 1;
      }

      const x = GRID_MARGIN_X + c * (BRICK_WIDTH + BRICK_GAP);
      const y = GRID_TOP + r * (BRICK_HEIGHT + BRICK_GAP);

      // Gentle horizontal oscillation on higher levels or boss waves
      const shouldMove = (safeLevel >= 7 && r === 1) || (isBoss && (r === 2 || r === 3));
      const moveAmp = shouldMove ? Math.min(20, 8 + safeLevel * 0.6) : 0;
      const moveSpeed = shouldMove ? 1.15 + Math.min(1.4, safeLevel * 0.05) : 0;

      bricks.push({
        id: idCounter++,
        x,
        y,
        baseX: x,
        w: BRICK_WIDTH,
        h: BRICK_HEIGHT,
        kind,
        hp,
        maxHp: hp,
        color,
        points,
        row: r,
        col: c,
        moveAmp,
        moveSpeed,
        movePhase: r * 1.1,
        hitFlash: 0,
      });
    }
  });

  return {
    level: safeLevel,
    name: isBoss && safeLevel <= HANDCRAFTED_PATTERNS.length ? `${pattern.name} (Boss)` : pattern.name,
    isBoss,
    baseSpeed,
    paddleWidth,
    bricks,
    destructibleCount,
  };
}
