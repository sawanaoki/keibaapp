/**
 * お年玉ダービー - Versioned localStorage Persistence
 * Wrapped safely in try/catch for restricted/sandboxed browsing contexts.
 */

import {
  COAT_COLORS,
  DEFAULT_RULES,
  RUNNING_STYLES,
  clonePresetHorses,
  sanitizeHorseName,
  sanitizeOdds,
  sanitizePickedWinBoost,
} from './engine.js?v=6';

export const STORAGE_KEY = 'otoshidama_derby_v1';
export const STORAGE_VERSION = 6;

const VALID_STYLES = new Set(Object.keys(RUNNING_STYLES));
const VALID_COATS = new Set(COAT_COLORS.map((c) => c.id));
const VALID_ROUNDING = new Set(['ceil100', 'round100', 'exact']);

const LEGACY_FICTIONAL_NAMES = new Set([
  'カガミモチオー',
  'オトシダマインパクト',
  'ハツユメスペシャル',
  'フクブクロウ',
  'コタツデミカン',
  'オオアナポチブクロ',
  'マツタケロイヤル',
  'タカラブネエース',
  'エマフクキタル',
  'ハネツキクイーン',
  'オセチオールスター',
  'シシマイダッシュ',
  'タコアゲスカイ',
  'ユメノゴセンエン',
  'ニンジンダイスキ',
  'ポンポンシロウマ',
  'ミカンコロコロ',
  'オモチビョーン',
]);

export function createDefaultState() {
  return {
    version: STORAGE_VERSION,
    horses: clonePresetHorses('newyear'),
    rules: { ...DEFAULT_RULES },
    soundEnabled: true,
    history: [],
    roundNumber: 1,
  };
}

function sanitizeHorses(rawHorses) {
  if (!Array.isArray(rawHorses) || rawHorses.length < 2) {
    return clonePresetHorses('newyear');
  }
  const sliced = rawHorses.slice(0, 8);
  return sliced.map((h, idx) => {
    const fallbackCoat = COAT_COLORS[idx % COAT_COLORS.length].id;
    const rawId = typeof h?.id === 'string' && h.id.trim() ? h.id.trim() : `h-${idx + 1}`;
    return {
      id: rawId,
      gate: idx + 1,
      name: sanitizeHorseName(h?.name, `ウマ${idx + 1}`),
      odds: sanitizeOdds(h?.odds),
      style: VALID_STYLES.has(h?.style) ? h.style : 'senko',
      coat: VALID_COATS.has(h?.coat) ? h.coat : fallbackCoat,
    };
  });
}

function sanitizeRules(rawRules) {
  const src = rawRules && typeof rawRules === 'object' ? rawRules : {};
  const defaultBet = Math.max(100, Math.min(100000, Math.round(Number(src.defaultBet) || DEFAULT_RULES.defaultBet)));
  const rawConsolation = Number(src.consolationPrize);
  const consolationPrize = Number.isFinite(rawConsolation)
    ? Math.max(0, Math.min(100000, Math.round(rawConsolation)))
    : DEFAULT_RULES.consolationPrize;
  const rawMax = Number(src.maxPayout);
  const maxPayout = Number.isFinite(rawMax)
    ? Math.max(0, Math.min(500000, Math.round(rawMax)))
    : DEFAULT_RULES.maxPayout;
  return {
    defaultBet,
    consolationPrize,
    maxPayout,
    roundingMode: VALID_ROUNDING.has(src.roundingMode) ? src.roundingMode : DEFAULT_RULES.roundingMode,
    lockBet: Boolean(src.lockBet),
    pickedWinBoost: sanitizePickedWinBoost(src.pickedWinBoost),
  };
}

function sanitizeHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) return [];
  return rawHistory
    .slice(0, 100)
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      round: Math.max(1, Math.round(Number(item.round) || 1)),
      timestamp: typeof item.timestamp === 'string' ? item.timestamp : '',
      challenger: String(item.challenger || '').slice(0, 20),
      pickedGate: Math.max(1, Math.min(8, Math.round(Number(item.pickedGate) || 1))),
      pickedName: sanitizeHorseName(item.pickedName, 'ウマ'),
      pickedOdds: sanitizeOdds(item.pickedOdds),
      winnerGate: Math.max(1, Math.min(8, Math.round(Number(item.winnerGate) || 1))),
      winnerName: sanitizeHorseName(item.winnerName, 'ウマ'),
      betAmount: Math.max(0, Math.round(Number(item.betAmount) || 0)),
      won: Boolean(item.won),
      payout: Math.max(0, Math.round(Number(item.payout) || 0)),
      capped: Boolean(item.capped),
      isConsolation: Boolean(item.isConsolation),
    }));
}

const LEGACY_ODDS_MAP = {
  'h-1': { old: 2.2, next: 1.5 },
  'h-2': { old: 3.4, next: 2.0 },
  'h-3': { old: 4.8, next: 2.5 },
  'h-4': { old: 7.5, next: 3.2 },
  'h-5': { old: 12.0, next: 4.0 },
  'h-6': { old: 24.0, next: 5.0 },
  'u-1': { old: 2.4, next: 1.5 },
  'u-2': { old: 3.8, next: 1.8 },
  'u-3': { old: 5.5, next: 2.2 },
  'u-4': { old: 8.2, next: 2.6 },
  'u-5': { old: 13.5, next: 3.0 },
  'u-6': { old: 21.0, next: 3.6 },
  'u-7': { old: 33.0, next: 4.3 },
  'u-8': { old: 50.0, next: 5.0 },
  'k-1': { old: 1.8, next: 1.5 },
  'k-2': { old: 2.6, next: 2.2 },
  'k-3': { old: 4.2, next: 3.3 },
  'k-4': { old: 6.8, next: 5.0 },
};

/**
 * Pure migration helper from legacy saved payloads up to STORAGE_VERSION (6).
 * Preserves user-customized rosters when any horse name is not a legacy fictional default.
 */
export function migrateSavedState(parsed) {
  if (!parsed || typeof parsed !== 'object') {
    return { state: createDefaultState(), migrated: false };
  }
  const prevVersion = Number(parsed.version) || 1;
  let horses = sanitizeHorses(parsed.horses);
  const rules = sanitizeRules(parsed.rules);
  let migrated = false;

  if (prevVersion < 3 && (rules.maxPayout === 0 || rules.maxPayout > 5000)) {
    rules.maxPayout = 5000;
    migrated = true;
  }
  if (prevVersion < 3) {
    for (const h of horses) {
      const entry = LEGACY_ODDS_MAP[h.id];
      if (entry && Math.abs(h.odds - entry.old) < 1e-6) {
        h.odds = entry.next;
        migrated = true;
      }
    }
  }
  if (prevVersion < 4) {
    rules.defaultBet = 1000;
    rules.lockBet = true;
    migrated = true;
  }
  if (prevVersion < 5) {
    rules.pickedWinBoost = DEFAULT_RULES.pickedWinBoost;
    migrated = true;
  }
  if (prevVersion < 6) {
    const allLegacyNames = horses.length > 0 && horses.every((h) => LEGACY_FICTIONAL_NAMES.has(h.name));
    if (allLegacyNames) {
      if (horses.length === 8 && horses.every((h) => h.id.startsWith('u-'))) {
        horses = clonePresetHorses('upset');
      } else if (horses.length === 4 && horses.every((h) => h.id.startsWith('k-'))) {
        horses = clonePresetHorses('kids');
      } else {
        horses = clonePresetHorses('newyear');
      }
    }
    migrated = true;
  }

  return {
    state: {
      version: STORAGE_VERSION,
      horses,
      rules,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      history: sanitizeHistory(parsed.history),
      roundNumber: Math.max(1, Math.round(Number(parsed.roundNumber) || 1)),
    },
    migrated: migrated || prevVersion < STORAGE_VERSION,
  };
}

export function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    const { state, migrated } = migrateSavedState(parsed);
    if (migrated) {
      saveState(state);
    }
    return state;
  } catch {
    return createDefaultState();
  }
}

export function saveState(state) {
  try {
    const payload = {
      version: STORAGE_VERSION,
      horses: sanitizeHorses(state.horses),
      rules: sanitizeRules(state.rules),
      soundEnabled: Boolean(state.soundEnabled),
      history: sanitizeHistory(state.history),
      roundNumber: Math.max(1, Math.round(Number(state.roundNumber) || 1)),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}
