import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_RULES,
  PRESETS,
  computeWinProbabilities,
  computePopularityRanks,
  calculatePayout,
  computeHostStats,
  computePickedWinProbability,
  sampleFinishOrder,
  sanitizePickedWinBoost,
  generateRaceSimulation,
  evaluateHorseProgress,
  formatMargin,
  formatRaceTime,
  getRaceSnapshot,
} from '../src/engine.js';

// Deterministic Mulberry32 PRNG for reproducible tests
function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('computeWinProbabilities sums to 1 and respects inverse odds', () => {
  const horses = PRESETS[0].horses;
  const probs = computeWinProbabilities(horses);

  let sum = 0;
  for (const h of horses) {
    const p = probs.get(h.id);
    assert.ok(p > 0 && p < 1, `Invalid probability for ${h.id}: ${p}`);
    sum += p;
  }
  assert.ok(Math.abs(sum - 1) < 1e-12, `Probabilities sum to ${sum}`);

  // Ratio of probabilities equals inverse ratio of odds
  const p0 = probs.get(horses[0].id);
  const p5 = probs.get(horses[5].id);
  const expectedRatio = horses[5].odds / horses[0].odds;
  assert.ok(Math.abs(p0 / p5 - expectedRatio) < 1e-10);
});

test('computePopularityRanks ranks ascending by odds with gate tie-break', () => {
  const horses = [
    { id: 'a', gate: 1, odds: 5.0 },
    { id: 'b', gate: 2, odds: 2.0 },
    { id: 'c', gate: 3, odds: 5.0 },
    { id: 'd', gate: 4, odds: 1.5 },
  ];
  const ranks = computePopularityRanks(horses);
  assert.equal(ranks.get('d'), 1);
  assert.equal(ranks.get('b'), 2);
  assert.equal(ranks.get('a'), 3);
  assert.equal(ranks.get('c'), 4);
});

test('sampleFinishOrder matches theoretical win probabilities over 20,000 draws', () => {
  const horses = PRESETS[0].horses;
  const probs = computeWinProbabilities(horses);
  const counts = new Map(horses.map((h) => [h.id, 0]));
  const rng = createRng(20270101);
  const trials = 20000;

  for (let i = 0; i < trials; i++) {
    const order = sampleFinishOrder(horses, rng);
    assert.equal(order.length, horses.length);
    assert.equal(new Set(order).size, horses.length);
    counts.set(order[0], counts.get(order[0]) + 1);
  }

  for (const h of horses) {
    const empirical = counts.get(h.id) / trials;
    const expected = probs.get(h.id);
    assert.ok(
      Math.abs(empirical - expected) < 0.015,
      `Horse ${h.name}: empirical ${empirical.toFixed(4)} vs expected ${expected.toFixed(4)}`
    );
  }
});

test('generateRaceSimulation preserves monotonicity, start=0, and exact finish order', () => {
  const horses = PRESETS[1].horses; // 8 horses across all running styles
  const rng = createRng(424242);

  for (let run = 0; run < 50; run++) {
    const picked = horses[run % horses.length].id;
    const sim = generateRaceSimulation(horses, picked, rng);

    assert.equal(sim.finishOrder.length, horses.length);
    assert.equal(sim.tracks.length, horses.length);

    for (const track of sim.tracks) {
      assert.equal(evaluateHorseProgress(track, 0), 0, 'Must start exactly at 0');
      assert.equal(
        evaluateHorseProgress(track, track.finishTime),
        1,
        'Must reach exactly 1.0 at finishTime'
      );

      let prev = 0;
      for (let t = 0.05; t <= sim.totalDuration + 0.001; t += 0.05) {
        const cur = evaluateHorseProgress(track, t);
        assert.ok(
          cur + 1e-12 >= prev,
          `Non-monotonic progress on run ${run}, horse ${track.name}, t=${t.toFixed(2)}: ${prev} -> ${cur}`
        );
        prev = cur;
      }
    }

    // Verify exact finish order when crossing progress >= 1.0
    const orderedByFinishTime = [...sim.tracks]
      .sort((a, b) => a.finishTime - b.finishTime)
      .map((tr) => tr.id);
    assert.deepEqual(orderedByFinishTime, sim.finishOrder);

    const endSnapshot = getRaceSnapshot(sim, sim.totalDuration);
    assert.equal(endSnapshot.phase, 'finished');
    assert.equal(endSnapshot.allFinished, true);
    assert.deepEqual(
      endSnapshot.rankings.map((r) => r.id),
      sim.finishOrder
    );
  }
});

test('calculatePayout handles win/loss, rounding modes, max cap, and consolation floor', () => {
  // ceil100 default (1010 * 2.3 = 2323 -> 2400)
  assert.deepEqual(
    calculatePayout({ betAmount: 1010, odds: 2.3, won: true, consolationPrize: 500, maxPayout: 0, roundingMode: 'ceil100' }),
    { amount: 2400, rawAmount: 2323, capped: false, isConsolation: false }
  );
  // exact
  assert.deepEqual(
    calculatePayout({ betAmount: 1000, odds: 2.3, won: true, consolationPrize: 0, maxPayout: 0, roundingMode: 'exact' }),
    { amount: 2300, rawAmount: 2300, capped: false, isConsolation: false }
  );
  assert.deepEqual(
    calculatePayout({ betAmount: 777, odds: 1.9, won: true, consolationPrize: 0, maxPayout: 0, roundingMode: 'exact' }),
    { amount: 1476, rawAmount: 1476, capped: false, isConsolation: false }
  );
  // round100 (1010 * 2.3 = 2323 -> 2300, 1030 * 2.3 = 2369 -> 2400)
  assert.equal(
    calculatePayout({ betAmount: 1010, odds: 2.3, won: true, roundingMode: 'round100' }).amount,
    2300
  );
  assert.equal(
    calculatePayout({ betAmount: 1030, odds: 2.3, won: true, roundingMode: 'round100' }).amount,
    2400
  );
  // maxPayout cap
  assert.deepEqual(
    calculatePayout({ betAmount: 2000, odds: 24.0, won: true, consolationPrize: 500, maxPayout: 10000, roundingMode: 'ceil100' }),
    { amount: 10000, rawAmount: 48000, capped: true, isConsolation: false }
  );
  // consolation floor on win
  assert.equal(
    calculatePayout({ betAmount: 300, odds: 1.2, won: true, consolationPrize: 500, roundingMode: 'ceil100' }).amount,
    500
  );
  // loss returns consolationPrize
  assert.deepEqual(
    calculatePayout({ betAmount: 1000, odds: 5.0, won: false, consolationPrize: 500, maxPayout: 10000 }),
    { amount: 500, rawAmount: 0, capped: false, isConsolation: true }
  );
  assert.deepEqual(
    calculatePayout({ betAmount: 1000, odds: 5.0, won: false, consolationPrize: 0, maxPayout: 0 }),
    { amount: 0, rawAmount: 0, capped: false, isConsolation: false }
  );
  // default maxPayout is 5000 yen
  assert.equal(DEFAULT_RULES.maxPayout, 5000);
  assert.deepEqual(
    calculatePayout({ betAmount: 1000, odds: 24.0, won: true, ...DEFAULT_RULES }),
    { amount: 5000, rawAmount: 24000, capped: true, isConsolation: false }
  );
  assert.deepEqual(
    calculatePayout({ betAmount: 5000, odds: 2.2, won: true, ...DEFAULT_RULES }),
    { amount: 5000, rawAmount: 11000, capped: true, isConsolation: false }
  );
  // maxPayout strictly wins over consolationPrize if consolation exceeds maxPayout
  assert.deepEqual(
    calculatePayout({ betAmount: 1000, odds: 2.0, won: true, consolationPrize: 6000, maxPayout: 5000 }),
    { amount: 5000, rawAmount: 2000, capped: true, isConsolation: false }
  );
});

test('computeHostStats computes finite expected values and valid payout bounds', () => {
  const horses = PRESETS[0].horses;
  const stats = computeHostStats(horses, DEFAULT_RULES);

  assert.equal(stats.perHorse.length, horses.length);
  assert.equal(stats.minPayout, 500);
  assert.equal(stats.maxPayout, 5000);
  assert.ok(Number.isFinite(stats.avgExpectedValue));
  assert.ok(stats.avgExpectedValue >= stats.minPayout && stats.avgExpectedValue <= stats.maxPayout);
  assert.ok(stats.favoriteExpectedValue > 500);
  assert.ok(stats.longshotExpectedValue > 500);
});

test('all presets have distinct odds between 1.5x and 5.0x for 1000 yen bets', () => {
  assert.equal(DEFAULT_RULES.defaultBet, 1000);
  assert.equal(DEFAULT_RULES.lockBet, true);
  for (const preset of PRESETS) {
    const oddsSet = new Set();
    for (const h of preset.horses) {
      assert.ok(h.odds >= 1.5 && h.odds <= 5.0, `${preset.id}/${h.id} odds out of range: ${h.odds}`);
      assert.ok(!oddsSet.has(h.odds), `${preset.id} has duplicate odds: ${h.odds}`);
      oddsSet.add(h.odds);
      const payout = calculatePayout({ betAmount: 1000, odds: h.odds, won: true, ...DEFAULT_RULES });
      assert.equal(payout.capped, false, `${preset.id}/${h.id} should fit under 5000 yen cap`);
      assert.ok(payout.amount >= 1500 && payout.amount <= 5000);
    }
  }
});

test('realistic tight finishes keep runner-up within 0.20s with valid JRA clocks and last3F', () => {
  assert.equal(formatRaceTime(92.64), '1:32.6');
  assert.equal(formatRaceTime(60.0), '1:00.0');
  const horses = PRESETS[0].horses;
  const rng = createRng(999111);

  let photoCount = 0;
  for (let run = 0; run < 50; run++) {
    const sim = generateRaceSimulation(horses, horses[0].id, rng);
    const runnerUp = sim.tracks.find((tr) => tr.finalRank === 2);
    assert.ok(runnerUp.marginFromPrev > 0 && runnerUp.marginFromPrev <= 0.20, `Run ${run}: runner-up gap ${runnerUp.marginFromPrev}`);
    if (sim.isPhotoFinish) photoCount++;
    assert.equal(sim.tracks.filter((tr) => tr.fastest3F).length >= 1, true);
    for (const tr of sim.tracks) {
      assert.match(tr.realTimeLabel, /^1:3[2-6]\.\d$/);
      assert.ok(Number.isFinite(tr.last3F) && tr.last3F >= 31.8 && tr.last3F <= 38.5);
    }
    const midSnap = getRaceSnapshot(sim, sim.winnerFinishTime * 0.5);
    assert.match(midSnap.displayClockLabel, /^0:\d\d\.\d$/);
  }
  assert.ok(photoCount >= 15, `Expected frequent photo finishes, got ${photoCount}/50`);
});

test('formatMargin maps time gaps to authentic Japanese racing margins', () => {
  assert.equal(formatMargin(0.01), 'ハナ');
  assert.equal(formatMargin(0.05), 'クビ');
  assert.equal(formatMargin(0.10), '1/2馬身');
  assert.equal(formatMargin(0.22), '1馬身');
  assert.equal(formatMargin(0.40), '2馬身');
  assert.equal(formatMargin(2.0), '大差');
});

test('pickedWinBoost defaults, bounds, probabilities, and host stats', () => {
  assert.equal(DEFAULT_RULES.pickedWinBoost, 4.5);
  assert.equal(sanitizePickedWinBoost(1), 1);
  assert.equal(sanitizePickedWinBoost(undefined), 4.5);
  assert.equal(sanitizePickedWinBoost(0), 4.5);
  assert.equal(sanitizePickedWinBoost(99), 20);

  const horses = PRESETS[0].horses; // 6 horses: 1.5, 2.0, 2.5, 3.2, 4.0, 5.0
  const favProbs = computeWinProbabilities(horses, horses[0].id, 4.5);
  let sum = 0;
  for (const h of horses) sum += favProbs.get(h.id);
  assert.ok(Math.abs(sum - 1) < 1e-12);
  assert.ok(favProbs.get(horses[0].id) > 0.60, `Expected fav > 0.60, got ${favProbs.get(horses[0].id)}`);

  const longshotProb = computePickedWinProbability(horses, horses[5].id, 4.5);
  assert.ok(longshotProb > 0.27, `Expected longshot > 0.27, got ${longshotProb}`);

  const boostedStats = computeHostStats(horses, { ...DEFAULT_RULES, pickedWinBoost: 4.5 });
  const baseStats = computeHostStats(horses, { ...DEFAULT_RULES, pickedWinBoost: 1 });
  assert.ok(boostedStats.avgExpectedValue > baseStats.avgExpectedValue);
  assert.ok(boostedStats.favoriteWinRate > baseStats.favoriteWinRate);
  assert.ok(Math.abs(boostedStats.favoriteWinRate - favProbs.get(horses[0].id)) < 1e-12);
});

test('sampleFinishOrder and generateRaceSimulation honor pickedWinBoost accurately', () => {
  const horses = PRESETS[0].horses;
  const rng = createRng(777888);
  const trials = 20000;

  for (const picked of [horses[0], horses[5]]) {
    let wins = 0;
    for (let i = 0; i < trials; i++) {
      const order = sampleFinishOrder(horses, rng, { pickedHorseId: picked.id, pickedWinBoost: 4.5 });
      if (order[0] === picked.id) wins++;
    }
    const empirical = wins / trials;
    const expected = computePickedWinProbability(horses, picked.id, 4.5);
    assert.ok(
      Math.abs(empirical - expected) < 0.015,
      `Horse ${picked.name}: empirical ${empirical.toFixed(4)} vs expected ${expected.toFixed(4)}`
    );
  }

  const simDefault = generateRaceSimulation(horses, horses[0].id, createRng(123));
  assert.equal(simDefault.pickedWinBoost, DEFAULT_RULES.pickedWinBoost);

  const simOff = generateRaceSimulation(horses, horses[0].id, createRng(123), { pickedWinBoost: 1 });
  assert.equal(simOff.pickedWinBoost, 1);
});

test('stretch duel choreography covers all styles, lead swaps, telemetry, and invariants', () => {
  const horses = PRESETS[0].horses;
  const rng = createRng(20261228);
  const stylesSeen = new Set();
  let sawDuelTelemetry = false;
  let sawSeesawLeadSwap = false;

  for (let run = 0; run < 40; run++) {
    const sim = generateRaceSimulation(horses, horses[run % horses.length].id, rng);
    stylesSeen.add(sim.duelStyle);
    assert.ok(['seesaw', 'threeWay', 'lateCharge'].includes(sim.duelStyle));

    for (const track of sim.tracks) {
      assert.equal(evaluateHorseProgress(track, 0), 0);
      assert.equal(evaluateHorseProgress(track, track.finishTime), 1);
      assert.ok(Number.isFinite(track.last3F) && track.last3F >= 31.8 && track.last3F <= 38.5);
      let prev = 0;
      for (let t = 0.05; t <= sim.totalDuration + 0.001; t += 0.05) {
        const cur = evaluateHorseProgress(track, t);
        assert.ok(cur + 1e-12 >= prev, `Non-monotonic on run ${run}, ${track.name}`);
        prev = cur;
      }
    }

    const ordered = [...sim.tracks].sort((a, b) => a.finishTime - b.finishTime).map((t) => t.id);
    assert.deepEqual(ordered, sim.finishOrder);

    let prevLeader = null;
    let swaps = 0;
    for (let t = 10.0; t <= 14.15; t += 0.1) {
      const snap = getRaceSnapshot(sim, t);
      if (snap.duelIntensity > 0 && snap.contenderIds.length >= 2 && snap.duelLabel) {
        sawDuelTelemetry = true;
      }
      const curLeader = snap.rankings[0].id;
      if (prevLeader && curLeader !== prevLeader) swaps++;
      prevLeader = curLeader;
    }
    if (sim.duelStyle === 'seesaw' && swaps >= 1) {
      sawSeesawLeadSwap = true;
    }
  }

  assert.equal(stylesSeen.has('seesaw'), true, 'Expected seesaw style');
  assert.equal(stylesSeen.has('threeWay'), true, 'Expected threeWay style');
  assert.equal(stylesSeen.has('lateCharge'), true, 'Expected lateCharge style');
  assert.equal(sawDuelTelemetry, true, 'Expected active duel telemetry in stretch');
  assert.equal(sawSeesawLeadSwap, true, 'Expected at least one seesaw lead swap in [10.0s, 14.15s]');
});
