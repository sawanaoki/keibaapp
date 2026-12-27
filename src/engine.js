/**
 * お年玉ダービー (Otoshidama Derby) - Core Racing & Payout Engine
 * Pure, deterministic-friendly (injectable rng) ES module with zero DOM dependencies.
 */

export const RACE_DISTANCE_METERS = 1600;
export const WINNER_FINISH_TIME = 13.0;
export const COAST_OUT_DURATION = 1.4;

/**
 * Authentic JRA 1〜8枠 colors.
 * Gate number maps 1:1 to frame color for up to 8 runners.
 */
export const WAKU_COLORS = {
  1: { waku: 1, label: '1枠 白', bg: '#FFFFFF', text: '#1C1E21', border: '#8D9299', silkStripe: '#E5E7EB' },
  2: { waku: 2, label: '2枠 黒', bg: '#1E1E24', text: '#FFFFFF', border: '#111116', silkStripe: '#4B5563' },
  3: { waku: 3, label: '3枠 赤', bg: '#D32F2F', text: '#FFFFFF', border: '#9A0007', silkStripe: '#FF8A80' },
  4: { waku: 4, label: '4枠 青', bg: '#1565C0', text: '#FFFFFF', border: '#003C8F', silkStripe: '#82B1FF' },
  5: { waku: 5, label: '5枠 黄', bg: '#FBC02D', text: '#1C1E21', border: '#C49000', silkStripe: '#FFF59D' },
  6: { waku: 6, label: '6枠 緑', bg: '#2E7D32', text: '#FFFFFF', border: '#005005', silkStripe: '#A5D6A7' },
  7: { waku: 7, label: '7枠 橙', bg: '#EF6C00', text: '#FFFFFF', border: '#B53D00', silkStripe: '#FFCC80' },
  8: { waku: 8, label: '8枠 桃', bg: '#EC407A', text: '#FFFFFF', border: '#B4004E', silkStripe: '#F8BBD0' },
};

export function getWakuColor(gate) {
  const clamped = Math.max(1, Math.min(8, Math.round(Number(gate) || 1)));
  return WAKU_COLORS[clamped];
}

export const COAT_COLORS = [
  { id: 'bay', label: '鹿毛', body: '#8D5524', shadow: '#5C3312', mane: '#1E1A18', highlight: '#B5733B' },
  { id: 'chestnut', label: '栗毛', body: '#B85D2A', shadow: '#7D3B16', mane: '#8B3F14', highlight: '#D8804A' },
  { id: 'darkBay', label: '黒鹿毛', body: '#4A2C20', shadow: '#2B1810', mane: '#141212', highlight: '#6E4535' },
  { id: 'gray', label: '芦毛', body: '#C8CDD2', shadow: '#8A929B', mane: '#747B84', highlight: '#E7EBEF' },
  { id: 'black', label: '青鹿毛', body: '#2C2F36', shadow: '#17191E', mane: '#0D0E12', highlight: '#4B505B' },
  { id: 'white', label: '白毛', body: '#F7F5F0', shadow: '#CCC6BB', mane: '#E6DFD2', highlight: '#FFFFFF' },
];

export function getCoatColor(coatId) {
  return COAT_COLORS.find((c) => c.id === coatId) || COAT_COLORS[0];
}

/**
 * Running style pace profiles.
 * early/mid/late weights shape velocity across normalized race progress u in [0, 1].
 */
export const RUNNING_STYLES = {
  nige: {
    id: 'nige',
    label: '逃げ',
    shortLabel: '逃',
    description: 'スタートダッシュで先頭へ',
    paceCurve: (u) => 1.24 - 0.34 * u + 0.08 * Math.exp(-Math.pow((u - 0.14) / 0.16, 2)),
  },
  senko: {
    id: 'senko',
    label: '先行',
    shortLabel: '先',
    description: '好位で安定した運び',
    paceCurve: (u) => 1.07 - 0.08 * Math.cos(Math.PI * u) + 0.05 * Math.sin(Math.PI * u),
  },
  sashi: {
    id: 'sashi',
    label: '差し',
    shortLabel: '差',
    description: '中団から直線で伸びる',
    paceCurve: (u) => 0.90 + 0.24 * Math.pow(u, 1.6) + 0.10 * Math.exp(-Math.pow((u - 0.84) / 0.18, 2)),
  },
  oikomi: {
    id: 'oikomi',
    label: '追込',
    shortLabel: '追',
    description: '後方待機からの豪快な末脚',
    paceCurve: (u) => 0.78 + 0.44 * Math.pow(u, 2.3) + 0.18 * Math.exp(-Math.pow((u - 0.90) / 0.16, 2)),
  },
};

export function getRunningStyle(styleId) {
  return RUNNING_STYLES[styleId] || RUNNING_STYLES.senko;
}

export const PRESETS = [
  {
    id: 'newyear',
    label: 'お正月ダービー（6頭・バランス）',
    shortLabel: 'お正月 6頭',
    description: '本命から大穴までバランス良く楽しめる定番レース',
    horses: [
      { id: 'h-1', gate: 1, name: 'カガミモチオー', odds: 1.5, style: 'senko', coat: 'white' },
      { id: 'h-2', gate: 2, name: 'オトシダマインパクト', odds: 2.0, style: 'sashi', coat: 'darkBay' },
      { id: 'h-3', gate: 3, name: 'ハツユメスペシャル', odds: 2.5, style: 'nige', coat: 'chestnut' },
      { id: 'h-4', gate: 4, name: 'フクブクロウ', odds: 3.2, style: 'senko', coat: 'bay' },
      { id: 'h-5', gate: 5, name: 'コタツデミカン', odds: 4.0, style: 'oikomi', coat: 'gray' },
      { id: 'h-6', gate: 6, name: 'オオアナポチブクロ', odds: 5.0, style: 'oikomi', coat: 'black' },
    ],
  },
  {
    id: 'upset',
    label: '大波乱・8頭ダービー（最大5,000円）',
    shortLabel: '大波乱 8頭',
    description: 'フルゲート8頭立て！1.5〜5.0倍で狙う最大5,000円',
    horses: [
      { id: 'u-1', gate: 1, name: 'マツタケロイヤル', odds: 1.5, style: 'senko', coat: 'bay' },
      { id: 'u-2', gate: 2, name: 'タカラブネエース', odds: 1.8, style: 'nige', coat: 'white' },
      { id: 'u-3', gate: 3, name: 'エマフクキタル', odds: 2.2, style: 'sashi', coat: 'chestnut' },
      { id: 'u-4', gate: 4, name: 'ハネツキクイーン', odds: 2.6, style: 'senko', coat: 'darkBay' },
      { id: 'u-5', gate: 5, name: 'オセチオールスター', odds: 3.0, style: 'sashi', coat: 'gray' },
      { id: 'u-6', gate: 6, name: 'シシマイダッシュ', odds: 3.6, style: 'nige', coat: 'bay' },
      { id: 'u-7', gate: 7, name: 'タコアゲスカイ', odds: 4.3, style: 'oikomi', coat: 'black' },
      { id: 'u-8', gate: 8, name: 'ユメノゴセンエン', odds: 5.0, style: 'oikomi', coat: 'chestnut' },
    ],
  },
  {
    id: 'kids',
    label: 'ちびっこスプリント（4頭・堅実）',
    shortLabel: 'ちびっこ 4頭',
    description: '少頭数で当たりやすい！小さなお子さまにもおすすめ',
    horses: [
      { id: 'k-1', gate: 1, name: 'ニンジンダイスキ', odds: 1.5, style: 'senko', coat: 'chestnut' },
      { id: 'k-2', gate: 2, name: 'ポンポンシロウマ', odds: 2.2, style: 'nige', coat: 'white' },
      { id: 'k-3', gate: 3, name: 'ミカンコロコロ', odds: 3.3, style: 'sashi', coat: 'bay' },
      { id: 'k-4', gate: 4, name: 'オモチビョーン', odds: 5.0, style: 'oikomi', coat: 'gray' },
    ],
  },
];

export const DEFAULT_RULES = {
  defaultBet: 1000,
  consolationPrize: 500,
  maxPayout: 5000,
  roundingMode: 'ceil100',
  lockBet: false,
};

export function clonePresetHorses(presetId = 'newyear') {
  const preset = PRESETS.find((p) => p.id === presetId) || PRESETS[0];
  return preset.horses.map((h, idx) => ({
    id: h.id || `horse-${idx + 1}`,
    gate: idx + 1,
    name: h.name,
    odds: Number(h.odds),
    style: h.style,
    coat: h.coat,
  }));
}

export function sanitizeOdds(raw) {
  const num = Number(raw);
  if (!Number.isFinite(num)) return 2.0;
  return Math.round(Math.max(1.1, Math.min(99.9, num)) * 10) / 10;
}

export function sanitizeHorseName(raw, fallback = 'ウマ') {
  const s = String(raw ?? '').trim().replace(/\s+/g, ' ');
  return s.length > 0 ? s.slice(0, 16) : fallback;
}

/**
 * Returns implied win probabilities p_i = (1 / odds_i) / Σ(1 / odds_j)
 * both as an ordered array of numbers and via helper lookup.
 */
export function computeWinProbabilities(horses) {
  const map = new Map();
  if (!Array.isArray(horses) || horses.length === 0) {
    return map;
  }
  const weights = horses.map((h) => 1 / sanitizeOdds(h.odds));
  const sum = weights.reduce((acc, w) => acc + w, 0);
  horses.forEach((h, i) => {
    map.set(h.id, sum > 0 ? weights[i] / sum : 1 / horses.length);
  });
  return map;
}

/**
 * Returns 1-based popularity ranks keyed by horse.id.
 * Ascending by odds; ties broken by gate number ascending.
 */
export function computePopularityRanks(horses) {
  const map = new Map();
  if (!Array.isArray(horses) || horses.length === 0) return map;
  const sorted = [...horses].sort((a, b) => {
    const diff = sanitizeOdds(a.odds) - sanitizeOdds(b.odds);
    if (Math.abs(diff) > 1e-9) return diff;
    return (Number(a.gate) || 0) - (Number(b.gate) || 0);
  });
  sorted.forEach((h, i) => {
    map.set(h.id, i + 1);
  });
  return map;
}

export function applyRounding(amount, roundingMode = 'ceil100') {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  switch (roundingMode) {
    case 'round100':
      return Math.round(amount / 100) * 100;
    case 'exact':
      return Math.round(amount);
    case 'ceil100':
    default:
      return Math.ceil((amount - 1e-9) / 100) * 100;
  }
}

/**
 * Calculate Otoshidama payout for a Win (単勝) bet.
 */
export function calculatePayout({
  betAmount,
  odds,
  won,
  consolationPrize = 0,
  maxPayout = 0,
  roundingMode = 'ceil100',
}) {
  const safeBet = Math.max(0, Math.round(Number(betAmount) || 0));
  const safeOdds = sanitizeOdds(odds);
  const safeConsolation = Math.max(0, Math.round(Number(consolationPrize) || 0));
  const safeMax = Math.max(0, Math.round(Number(maxPayout) || 0));

  if (!won) {
    return {
      amount: safeConsolation,
      rawAmount: 0,
      capped: false,
      isConsolation: safeConsolation > 0,
    };
  }

  const rawAmount = safeBet * safeOdds;
  let amount = applyRounding(rawAmount, roundingMode);
  let capped = false;

  if (amount < safeConsolation) {
    amount = safeConsolation;
  }
  if (safeMax > 0 && amount > safeMax) {
    amount = safeMax;
    capped = true;
  }

  return {
    amount,
    rawAmount: Math.round(rawAmount),
    capped,
    isConsolation: false,
  };
}

/**
 * Host expected-value analysis for given horse roster & Otoshidama rules.
 */
export function computeHostStats(horses, rules = DEFAULT_RULES) {
  const probs = computeWinProbabilities(horses);
  const betAmount = Math.max(100, Math.round(Number(rules.defaultBet) || DEFAULT_RULES.defaultBet));
  const consolationPrize = Math.max(0, Math.round(Number(rules.consolationPrize) || 0));
  const maxPayout = Math.max(0, Math.round(Number(rules.maxPayout) || 0));
  const roundingMode = rules.roundingMode || 'ceil100';

  const perHorse = horses.map((h) => {
    const probability = probs.get(h.id) || 0;
    const winRes = calculatePayout({
      betAmount,
      odds: h.odds,
      won: true,
      consolationPrize,
      maxPayout,
      roundingMode,
    });
    const expectedValue = probability * winRes.amount + (1 - probability) * consolationPrize;
    return {
      id: h.id,
      name: h.name,
      gate: h.gate,
      odds: sanitizeOdds(h.odds),
      probability,
      winPayout: winRes.amount,
      capped: winRes.capped,
      expectedValue,
    };
  });

  if (perHorse.length === 0) {
    return {
      perHorse: [],
      minPayout: consolationPrize,
      maxPayout: consolationPrize,
      avgExpectedValue: consolationPrize,
      favoriteExpectedValue: consolationPrize,
      longshotExpectedValue: consolationPrize,
    };
  }

  const sortedByOdds = [...perHorse].sort((a, b) => a.odds - b.odds);
  const allPossiblePayouts = [consolationPrize, ...perHorse.map((h) => h.winPayout)];
  const avgExpectedValue = perHorse.reduce((sum, h) => sum + h.expectedValue, 0) / perHorse.length;

  return {
    perHorse,
    minPayout: Math.min(...allPossiblePayouts),
    maxPayout: Math.max(...allPossiblePayouts),
    avgExpectedValue,
    favoriteExpectedValue: sortedByOdds[0].expectedValue,
    longshotExpectedValue: sortedByOdds[sortedByOdds.length - 1].expectedValue,
  };
}

/**
 * Plackett-Luce weighted sampling without replacement using weight w_i = 1 / odds_i.
 * Guarantees 1st-place win probability equals (1 / odds_i) / Σ(1 / odds_j).
 */
export function sampleFinishOrder(horses, rng = Math.random) {
  const pool = horses.map((h) => ({
    id: h.id,
    weight: 1 / sanitizeOdds(h.odds),
  }));
  const order = [];

  while (pool.length > 0) {
    const totalWeight = pool.reduce((sum, item) => sum + item.weight, 0);
    let r = Math.min(0.999999999, Math.max(0, rng())) * totalWeight;
    let pickedIndex = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      r -= pool[i].weight;
      if (r <= 0) {
        pickedIndex = i;
        break;
      }
    }
    order.push(pool[pickedIndex].id);
    pool.splice(pickedIndex, 1);
  }

  return order;
}

/**
 * Formats time gap behind the horse ahead into authentic Japanese racing margin labels.
 */
export function formatMargin(deltaSec) {
  const d = Math.max(0, Number(deltaSec) || 0);
  if (d < 0.015) return 'ハナ';
  if (d < 0.04) return 'アタマ';
  if (d < 0.075) return 'クビ';
  if (d < 0.12) return '1/2馬身';
  if (d < 0.17) return '3/4馬身';
  if (d < 0.24) return '1馬身';
  if (d < 0.34) return '1馬身1/2';
  if (d < 0.44) return '2馬身';
  if (d < 0.56) return '2馬身1/2';
  if (d < 0.68) return '3馬身';
  if (d < 0.86) return '4馬身';
  if (d < 1.1) return '5馬身';
  if (d < 1.45) return '7馬身';
  return '大差';
}

const SAMPLE_STEPS = 260;

/**
 * Build a strictly monotonically increasing progress curve from (0,0) to (finishTime,1),
 * plus smooth coast-out past the finish line up to totalDuration.
 */
function buildHorseTrack(horse, finalRank, finishTime, prevFinishTime, rng) {
  const styleDef = getRunningStyle(horse.style);
  const phase = rng() * Math.PI * 2;
  const freq = (2.1 + rng() * 1.4) * Math.PI;
  const waveAmp = 0.07 + rng() * 0.09;
  const burstCenter = 0.62 + rng() * 0.26;
  const burstAmp = horse.style === 'oikomi' || horse.style === 'sashi'
    ? 0.09 + rng() * 0.10
    : 0.03 + rng() * 0.07;

  // Compute raw positive velocities on grid [0..SAMPLE_STEPS]
  const velocities = new Float64Array(SAMPLE_STEPS + 1);
  for (let i = 0; i <= SAMPLE_STEPS; i++) {
    const u = i / SAMPLE_STEPS;
    const base = styleDef.paceCurve(u);
    const wave = waveAmp * Math.sin(Math.PI * u) * Math.sin(freq * u + phase);
    const burst = burstAmp * Math.exp(-Math.pow((u - burstCenter) / 0.14, 2));
    // Clamp velocity strictly positive so no horse ever moves backward
    velocities[i] = Math.max(0.28, base + wave + burst);
  }

  // Integrate using trapezoidal rule & normalize so samples[SAMPLE_STEPS] === 1.0
  const samples = new Float64Array(SAMPLE_STEPS + 1);
  samples[0] = 0;
  let accum = 0;
  for (let i = 1; i <= SAMPLE_STEPS; i++) {
    accum += (velocities[i - 1] + velocities[i]) * 0.5;
    samples[i] = accum;
  }
  const invTotal = accum > 0 ? 1 / accum : 1;
  for (let i = 0; i <= SAMPLE_STEPS; i++) {
    samples[i] *= invTotal;
  }
  samples[0] = 0;
  samples[SAMPLE_STEPS] = 1;

  // End speed in progress-units per second for seamless coast-out
  const du = 1 / SAMPLE_STEPS;
  const endSpeed = Math.max(
    0.04,
    (samples[SAMPLE_STEPS] - samples[SAMPLE_STEPS - 1]) / (du * finishTime)
  );

  const marginFromPrev = finalRank === 1 ? 0 : Math.max(0, finishTime - prevFinishTime);

  return {
    id: horse.id,
    gate: horse.gate,
    name: horse.name,
    odds: sanitizeOdds(horse.odds),
    style: horse.style,
    coat: horse.coat,
    finalRank,
    finishTime,
    marginFromWinner: finalRank === 1 ? 0 : finishTime - WINNER_FINISH_TIME,
    marginFromPrev,
    marginLabel: finalRank === 1 ? '1着' : formatMargin(marginFromPrev),
    samples,
    endSpeed,
  };
}

/**
 * Evaluates a horse's race progress at time t (seconds).
 * Exact invariants:
 * - t <= 0 -> 0
 * - t === track.finishTime -> 1.0
 * - Strictly non-decreasing for all t >= 0
 */
export function evaluateHorseProgress(track, t) {
  if (t <= 0) return 0;
  if (t >= track.finishTime) {
    const dt = t - track.finishTime;
    // Exponentially decelerating coast-out past the finish wire (always strictly increasing)
    const decay = 0.65;
    return 1 + (track.endSpeed / decay) * (1 - Math.exp(-decay * dt));
  }
  const u = t / track.finishTime;
  const scaled = u * SAMPLE_STEPS;
  const idx = Math.floor(scaled);
  if (idx >= SAMPLE_STEPS) return 1;
  const frac = scaled - idx;
  return track.samples[idx] + (track.samples[idx + 1] - track.samples[idx]) * frac;
}

/**
 * Build dynamic Japanese live race commentary events tuned to the actual running order.
 */
function buildCommentaryEvents(sim, pickedHorseId) {
  const { tracks, finishOrder, totalFinishers } = sim;
  const byId = new Map(tracks.map((tr) => [tr.id, tr]));
  const picked = byId.get(pickedHorseId) || null;
  const winner = byId.get(finishOrder[0]);
  const runnerUp = finishOrder[1] ? byId.get(finishOrder[1]) : null;

  const leaderAt = (t) => {
    let best = tracks[0];
    let bestP = -1;
    for (const tr of tracks) {
      const p = evaluateHorseProgress(tr, t);
      if (p > bestP) {
        bestP = p;
        best = tr;
      }
    }
    return best;
  };

  const rankOfAt = (horseId, t) => {
    if (!horseId) return 0;
    const sorted = [...tracks].sort(
      (a, b) => evaluateHorseProgress(b, t) - evaluateHorseProgress(a, t)
    );
    return sorted.findIndex((tr) => tr.id === horseId) + 1;
  };

  const lStart = leaderAt(1.6);
  const lMid = leaderAt(5.0);
  const lTurn = leaderAt(8.3);
  const lStretch = leaderAt(10.6);
  const lClimax = leaderAt(12.0);
  const pickTurnRank = picked ? rankOfAt(picked.id, 8.3) : 0;
  const pickStretchRank = picked ? rankOfAt(picked.id, 10.6) : 0;

  const pickStretchNote = picked
    ? pickStretchRank === 1
      ? `本命${picked.name}が先頭で押し切るか！`
      : pickStretchRank <= 3
        ? `本命${picked.name}、${pickStretchRank}番手から脚を伸ばす！`
        : `${picked.name}、大外から届くか！`
    : '';

  const goalText = runnerUp && runnerUp.marginFromPrev < 0.08
    ? `ゴーーール！！大接戦を制したのは${winner.gate}番${winner.name}！`
    : runnerUp && runnerUp.marginFromPrev > 0.55
      ? `ゴーーール！！${winner.gate}番${winner.name}、堂々のぶっちぎり優勝！`
      : `ゴーーール！！勝ったのは${winner.gate}番${winner.name}！`;

  return [
    {
      time: 0.0,
      text: `ゲートが開いた！各馬一斉にスタート！`,
    },
    {
      time: 1.6,
      text: `まず飛び出したのは${lStart.gate}番${lStart.name}！好ダッシュを決めました！`,
    },
    {
      time: 4.8,
      text: `向こう正面へ。先頭は${lMid.gate}番${lMid.name}、馬群は縦長で進みます。`,
    },
    {
      time: 8.1,
      text: picked
        ? `第4コーナーをカーブ！先頭は${lTurn.name}！${picked.name}は現在${pickTurnRank}番手！`
        : `第4コーナーをカーブして、各馬いよいよ最後の直線へ！先頭は${lTurn.name}！`,
    },
    {
      time: 10.3,
      text: `残り200m！${lStretch.name}が粘る！${pickStretchNote}`.trim(),
    },
    {
      time: 11.8,
      text: picked && picked.id === winner.id
        ? `きたきたきたー！${winner.name}が力強く抜け出す！！`
        : picked && winner.id !== picked.id && runnerUp && runnerUp.id === picked.id
          ? `内から${winner.name}、外から${picked.name}！並んだ！大接戦だ！！`
          : `残りわずか！${lClimax.name}が先頭でゴール板を駆け抜けるか！`,
    },
    {
      time: WINNER_FINISH_TIME,
      text: goalText,
    },
  ].filter((ev) => ev.text && totalFinishers > 0);
}

/**
 * Generates a full race simulation object with exact odds-driven finish order
 * and guaranteed smooth, monotonic trajectories.
 */
export function generateRaceSimulation(horses, pickedHorseId = null, rng = Math.random) {
  const safeHorses = horses.map((h, idx) => ({
    id: h.id || `horse-${idx + 1}`,
    gate: Number(h.gate) || idx + 1,
    name: sanitizeHorseName(h.name, `ウマ${idx + 1}`),
    odds: sanitizeOdds(h.odds),
    style: h.style || 'senko',
    coat: h.coat || 'bay',
  }));

  const finishOrder = sampleFinishOrder(safeHorses, rng);
  const horseById = new Map(safeHorses.map((h) => [h.id, h]));

  // Decide dramatic gap archetype for 1st vs 2nd place
  const dramaRoll = rng();
  const tracks = [];
  let prevFinishTime = WINNER_FINISH_TIME;

  finishOrder.forEach((horseId, idx) => {
    const rank = idx + 1;
    let finishTime = WINNER_FINISH_TIME;
    if (rank === 1) {
      finishTime = WINNER_FINISH_TIME;
    } else if (rank === 2) {
      if (dramaRoll < 0.34) {
        // Photo finish!
        finishTime = prevFinishTime + 0.012 + rng() * 0.05;
      } else if (dramaRoll < 0.78) {
        // Exciting close duel
        finishTime = prevFinishTime + 0.08 + rng() * 0.22;
      } else {
        // Clear victory
        finishTime = prevFinishTime + 0.34 + rng() * 0.36;
      }
    } else {
      finishTime = prevFinishTime + 0.05 + rng() * 0.26;
    }

    tracks.push(buildHorseTrack(horseById.get(horseId), rank, finishTime, prevFinishTime, rng));
    prevFinishTime = finishTime;
  });

  // Sort tracks by gate number for predictable lane rendering order
  tracks.sort((a, b) => a.gate - b.gate);

  const lastFinishTime = prevFinishTime;
  const totalDuration = Math.max(WINNER_FINISH_TIME + COAST_OUT_DURATION, lastFinishTime + 0.9);

  const sim = {
    horses: safeHorses,
    pickedHorseId,
    finishOrder,
    winnerId: finishOrder[0],
    totalFinishers: finishOrder.length,
    winnerFinishTime: WINNER_FINISH_TIME,
    lastFinishTime,
    totalDuration,
    tracks,
    commentaryEvents: [],
  };

  sim.commentaryEvents = buildCommentaryEvents(sim, pickedHorseId);
  return sim;
}

/**
 * Returns a full snapshot of the race state at elapsed time t (seconds).
 */
export function getRaceSnapshot(sim, t) {
  const clampedT = Math.max(0, Math.min(sim.totalDuration, Number(t) || 0));
  const dt = 0.04;

  const states = sim.tracks.map((track) => {
    const progress = evaluateHorseProgress(track, clampedT);
    const prevProgress = evaluateHorseProgress(track, Math.max(0, clampedT - dt));
    const speed = clampedT > 0 ? (progress - prevProgress) / Math.min(dt, clampedT) : 0;
    const finished = clampedT >= track.finishTime - 1e-6;
    const surging = !finished && progress >= 0.62 && speed >= 0.086;
    return {
      id: track.id,
      gate: track.gate,
      name: track.name,
      odds: track.odds,
      style: track.style,
      coat: track.coat,
      progress,
      speed,
      surging,
      finished,
      finishTime: track.finishTime,
      finalRank: track.finalRank,
      marginLabel: track.marginLabel,
    };
  });

  // Sort live rankings: finished horses ordered by finishTime ascending, others by progress descending
  const rankings = [...states].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    const diff = b.progress - a.progress;
    if (Math.abs(diff) > 1e-6) return diff;
    return a.gate - b.gate;
  });

  const liveRankById = new Map();
  rankings.forEach((s, i) => liveRankById.set(s.id, i + 1));
  states.forEach((s) => {
    s.liveRank = liveRankById.get(s.id);
  });

  const leaderProgress = rankings.length > 0 ? rankings[0].progress : 0;
  const remainingMeters = Math.max(0, Math.round((1 - leaderProgress) * RACE_DISTANCE_METERS));

  let commentary = 'ゲートイン完了！発走をお待ちください。';
  if (clampedT > 0 || sim.commentaryEvents.length > 0) {
    for (const ev of sim.commentaryEvents) {
      if (clampedT >= ev.time) {
        commentary = ev.text;
      }
    }
  }

  let phase = 'pre';
  if (clampedT >= sim.totalDuration - 1e-4) {
    phase = 'finished';
  } else if (clampedT > 0) {
    phase = 'racing';
  }

  return {
    time: clampedT,
    phase,
    leaderProgress,
    remainingMeters,
    commentary,
    states,
    rankings,
    allFinished: clampedT >= sim.lastFinishTime - 1e-5,
    winnerCrossed: clampedT >= sim.winnerFinishTime - 1e-5,
  };
}
