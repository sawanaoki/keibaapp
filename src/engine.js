/**
 * お年玉ダービー (Otoshidama Derby) - Core Racing & Payout Engine
 * Pure, deterministic-friendly (injectable rng) ES module with zero DOM dependencies.
 */

export const RACE_DISTANCE_METERS = 1600;
export const WINNER_FINISH_TIME = 14.2;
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
 * Tightly tuned so the pack stays realistically cohesive mid-race and compresses into a dramatic final straight.
 */
export const RUNNING_STYLES = {
  nige: {
    id: 'nige',
    label: '逃げ',
    shortLabel: '逃',
    description: 'スタートダッシュで先頭へ',
    paceCurve: (u) => 1.13 - 0.22 * u + 0.06 * Math.exp(-Math.pow((u - 0.14) / 0.16, 2)),
  },
  senko: {
    id: 'senko',
    label: '先行',
    shortLabel: '先',
    description: '好位で安定した運び',
    paceCurve: (u) => 1.04 - 0.04 * Math.cos(Math.PI * u) + 0.03 * Math.sin(Math.PI * u),
  },
  sashi: {
    id: 'sashi',
    label: '差し',
    shortLabel: '差',
    description: '中団から直線で伸びる',
    paceCurve: (u) => 0.94 + 0.15 * Math.pow(u, 1.6) + 0.08 * Math.exp(-Math.pow((u - 0.85) / 0.17, 2)),
  },
  oikomi: {
    id: 'oikomi',
    label: '追込',
    shortLabel: '追',
    description: '後方待機からの豪快な末脚',
    paceCurve: (u) => 0.86 + 0.28 * Math.pow(u, 2.2) + 0.13 * Math.exp(-Math.pow((u - 0.90) / 0.15, 2)),
  },
};

export function getRunningStyle(styleId) {
  return RUNNING_STYLES[styleId] || RUNNING_STYLES.senko;
}

/**
 * Authentic profiles for famous Japanese (JRA) racehorses.
 * Ratings, running styles, coats, career records, and past G1/重賞 runs are curated
 * so fans recognize each champion while keeping explanations fun and approachable.
 */
export const REAL_HORSE_PROFILES = {
  イクイノックス: {
    coat: 'black',
    style: 'senko',
    defaultOdds: 1.5,
    rating: 99,
    g1Label: 'G1 6勝',
    title: '世界ランク1位の王者',
    careerRecord: '通算 [8-2-0-0]',
    bestTime: '1:32.3',
    earlyBias: 0.03,
    kickBias: 0.06,
    pastRaces: [
      { raceName: 'ジャパンC', rank: 1, timeLabel: '2:21.8', marginLabel: '勝', last3F: 33.5 },
      { raceName: '天皇賞・秋', rank: 1, timeLabel: '1:55.2', marginLabel: '勝', last3F: 34.2 },
      { raceName: '宝塚記念', rank: 1, timeLabel: '2:11.2', marginLabel: '勝', last3F: 34.8 },
    ],
    comment: '世界の頂点に立った最強クラス。どんな展開でも強い。',
    stretchCall: '世界の王者イクイノックス、堂々の抜け出しだ！',
  },
  ディープインパクト: {
    coat: 'bay',
    style: 'oikomi',
    defaultOdds: 1.9,
    rating: 98,
    g1Label: 'G1 7勝',
    title: '無敗の三冠馬',
    careerRecord: '通算 [12-1-0-0]',
    bestTime: '1:32.4',
    earlyBias: -0.04,
    kickBias: 0.11,
    pastRaces: [
      { raceName: '有馬記念', rank: 1, timeLabel: '2:31.9', marginLabel: '勝', last3F: 33.8 },
      { raceName: 'ジャパンC', rank: 1, timeLabel: '2:25.1', marginLabel: '勝', last3F: 33.5 },
      { raceName: '宝塚記念', rank: 1, timeLabel: '2:13.0', marginLabel: '勝', last3F: 34.9 },
    ],
    comment: '飛ぶような末脚が武器！最後の直線で一気に差し切る。',
    stretchCall: '飛ぶような末脚！ディープインパクトが外から襲いかかる！',
  },
  アーモンドアイ: {
    coat: 'bay',
    style: 'sashi',
    defaultOdds: 2.3,
    rating: 97,
    g1Label: 'G1 9勝',
    title: '芝G1最多9勝の女王',
    careerRecord: '通算 [11-2-1-1]',
    bestTime: '1:30.6',
    earlyBias: 0.01,
    kickBias: 0.08,
    pastRaces: [
      { raceName: 'ジャパンC', rank: 1, timeLabel: '2:23.0', marginLabel: '勝', last3F: 34.7 },
      { raceName: '天皇賞・秋', rank: 1, timeLabel: '1:57.8', marginLabel: '勝', last3F: 33.1 },
      { raceName: 'ヴィクトリアM', rank: 1, timeLabel: '1:30.6', marginLabel: '勝', last3F: 32.9 },
    ],
    comment: 'マイルの超高速決着も得意！安定感とキレ味は歴代屈指。',
    stretchCall: '9冠の女王アーモンドアイ、鋭く脚を伸ばしてきた！',
  },
  サイレンススズカ: {
    coat: 'chestnut',
    style: 'nige',
    defaultOdds: 3.1,
    rating: 92,
    g1Label: '重賞6連勝',
    title: '異次元の逃げ馬',
    careerRecord: '通算 [9-1-0-5]',
    bestTime: '1:32.7',
    earlyBias: 0.09,
    kickBias: 0.01,
    pastRaces: [
      { raceName: '毎日王冠', rank: 1, timeLabel: '1:44.9', marginLabel: '勝', last3F: 35.1 },
      { raceName: '宝塚記念', rank: 1, timeLabel: '2:11.9', marginLabel: '勝', last3F: 36.1 },
      { raceName: '金鯱賞', rank: 1, timeLabel: '1:57.8', marginLabel: '勝', last3F: 35.3 },
    ],
    comment: '先頭を走るスピードが圧巻！気分良く逃げれば止まらない。',
    stretchCall: '異次元の逃亡者サイレンススズカ、まだまだ先頭で粘る！',
  },
  ゴールドシップ: {
    coat: 'gray',
    style: 'oikomi',
    defaultOdds: 4.0,
    rating: 91,
    g1Label: 'G1 6勝',
    title: '破天荒な芦毛',
    careerRecord: '通算 [13-3-2-10]',
    bestTime: '1:33.1',
    earlyBias: -0.05,
    kickBias: 0.09,
    pastRaces: [
      { raceName: '天皇賞・春', rank: 1, timeLabel: '3:14.7', marginLabel: '勝', last3F: 35.3 },
      { raceName: '宝塚記念', rank: 1, timeLabel: '2:13.9', marginLabel: '勝', last3F: 35.2 },
      { raceName: '有馬記念', rank: 3, timeLabel: '2:35.4', marginLabel: '3/4馬身', last3F: 34.4 },
    ],
    comment: '気分が乗れば大爆走！後ろから豪快にまくってくる人気者。',
    stretchCall: '大外からゴールドシップが豪快にまくってくる！！',
  },
  ソダシ: {
    coat: 'white',
    style: 'senko',
    defaultOdds: 5.0,
    rating: 88,
    g1Label: 'G1 3勝',
    title: '白毛のアイドル',
    careerRecord: '通算 [7-2-2-5]',
    bestTime: '1:31.1',
    earlyBias: 0.04,
    kickBias: 0.03,
    pastRaces: [
      { raceName: 'ヴィクトリアM', rank: 1, timeLabel: '1:32.2', marginLabel: '勝', last3F: 33.4 },
      { raceName: '桜花賞', rank: 1, timeLabel: '1:31.1', marginLabel: '勝', last3F: 33.8 },
      { raceName: 'マイルCS', rank: 3, timeLabel: '1:32.7', marginLabel: '1/2馬身', last3F: 34.1 },
    ],
    comment: 'マイル戦でとても強い白毛のスター！前目からしぶとく粘る。',
    stretchCall: '真っ白な馬体ソダシが力強く押し切りを狙う！',
  },
  オルフェーヴル: {
    coat: 'chestnut',
    style: 'sashi',
    defaultOdds: 2.6,
    rating: 96,
    g1Label: 'G1 6勝',
    title: '黄金の三冠馬',
    careerRecord: '通算 [12-6-1-2]',
    bestTime: '1:32.6',
    earlyBias: -0.02,
    kickBias: 0.09,
    pastRaces: [
      { raceName: '有馬記念', rank: 1, timeLabel: '2:32.3', marginLabel: '勝', last3F: 36.2 },
      { raceName: '凱旋門賞', rank: 2, timeLabel: '2:32.9', marginLabel: '5馬身', last3F: 35.1 },
      { raceName: '宝塚記念', rank: 1, timeLabel: '2:10.9', marginLabel: '勝', last3F: 35.4 },
    ],
    comment: '力強さナンバーワン級の暴れん坊！スイッチが入れば圧勝も。',
    stretchCall: '黄金の三冠馬オルフェーヴル、怒涛の伸び脚だ！',
  },
  キタサンブラック: {
    coat: 'bay',
    style: 'nige',
    defaultOdds: 3.1,
    rating: 95,
    g1Label: 'G1 7勝',
    title: 'お祭り男の鉄人',
    careerRecord: '通算 [12-2-4-2]',
    bestTime: '1:32.8',
    earlyBias: 0.06,
    kickBias: 0.03,
    pastRaces: [
      { raceName: '有馬記念', rank: 1, timeLabel: '2:33.6', marginLabel: '勝', last3F: 35.2 },
      { raceName: '天皇賞・秋', rank: 1, timeLabel: '2:08.3', marginLabel: '勝', last3F: 38.5 },
      { raceName: '天皇賞・春', rank: 1, timeLabel: '3:12.5', marginLabel: '勝', last3F: 35.4 },
    ],
    comment: 'いつも先頭付近で頑張るタフな名馬！最後までバテない。',
    stretchCall: 'お祭り男キタサンブラック、渾身の逃げ粘りだ！',
  },
  ドウデュース: {
    coat: 'bay',
    style: 'oikomi',
    defaultOdds: 3.6,
    rating: 93,
    g1Label: 'G1 5勝',
    title: '豪脚のダービー馬',
    careerRecord: '通算 [8-1-1-6]',
    bestTime: '1:32.8',
    earlyBias: -0.03,
    kickBias: 0.09,
    pastRaces: [
      { raceName: 'ジャパンC', rank: 1, timeLabel: '2:25.5', marginLabel: '勝', last3F: 32.7 },
      { raceName: '天皇賞・秋', rank: 1, timeLabel: '1:57.3', marginLabel: '勝', last3F: 32.5 },
      { raceName: '有馬記念', rank: 1, timeLabel: '2:30.9', marginLabel: '勝', last3F: 34.3 },
    ],
    comment: '直線の鬼脚は必見！大舞台で勝負強さを発揮するヒーロー。',
    stretchCall: '出たっ、ドウデュースの鬼脚！外から一閃だ！',
  },
  オグリキャップ: {
    coat: 'gray',
    style: 'sashi',
    defaultOdds: 4.3,
    rating: 92,
    g1Label: 'G1 4勝',
    title: '芦毛の怪物',
    careerRecord: '通算 [22-6-1-3]',
    bestTime: '1:32.4',
    earlyBias: 0.0,
    kickBias: 0.07,
    pastRaces: [
      { raceName: '有馬記念', rank: 1, timeLabel: '2:34.2', marginLabel: '勝', last3F: 35.2 },
      { raceName: '安田記念', rank: 1, timeLabel: '1:32.4', marginLabel: '勝', last3F: 34.6 },
      { raceName: 'マイルCS', rank: 1, timeLabel: '1:34.6', marginLabel: '勝', last3F: 34.8 },
    ],
    comment: '接戦にめっぽう強い伝説のアイドル！最後まで諦めない根性。',
    stretchCall: '芦毛の怪物オグリキャップ、気迫の叩き合いだ！',
  },
  トウカイテイオー: {
    coat: 'bay',
    style: 'senko',
    defaultOdds: 5.0,
    rating: 90,
    g1Label: 'G1 4勝',
    title: '奇跡の貴公子',
    careerRecord: '通算 [9-0-0-3]',
    bestTime: '1:32.9',
    earlyBias: 0.02,
    kickBias: 0.06,
    pastRaces: [
      { raceName: '有馬記念', rank: 1, timeLabel: '2:30.9', marginLabel: '勝', last3F: 35.2 },
      { raceName: 'ジャパンC', rank: 1, timeLabel: '2:24.6', marginLabel: '勝', last3F: 36.7 },
      { raceName: '日本ダービー', rank: 1, timeLabel: '2:25.9', marginLabel: '勝', last3F: 36.1 },
    ],
    comment: '軽やかな跳ねる走りが魅力！逆境をはね返す奇跡のスター。',
    stretchCall: 'トウカイテイオーが軽やかに先団を捉えにかかる！',
  },
  グランアレグリア: {
    coat: 'bay',
    style: 'sashi',
    defaultOdds: 1.5,
    rating: 95,
    g1Label: 'G1 6勝',
    title: '最強マイラー女王',
    careerRecord: '通算 [9-2-1-3]',
    bestTime: '1:31.0',
    earlyBias: -0.01,
    kickBias: 0.1,
    pastRaces: [
      { raceName: 'マイルCS', rank: 1, timeLabel: '1:32.6', marginLabel: '勝', last3F: 32.7 },
      { raceName: 'ヴィクトリアM', rank: 1, timeLabel: '1:31.0', marginLabel: '勝', last3F: 32.6 },
      { raceName: '安田記念', rank: 1, timeLabel: '1:31.6', marginLabel: '勝', last3F: 33.7 },
    ],
    comment: '1600mの達人！一瞬でライバルを置き去りにする加速が自慢。',
    stretchCall: 'グランアレグリア、電撃の末脚で一気に加速する！',
  },
  シンボリルドルフ: {
    coat: 'bay',
    style: 'senko',
    defaultOdds: 1.8,
    rating: 97,
    g1Label: 'G1 7勝',
    title: '無敗の七冠皇帝',
    careerRecord: '通算 [13-1-1-1]',
    bestTime: '1:32.8',
    earlyBias: 0.02,
    kickBias: 0.07,
    pastRaces: [
      { raceName: '有馬記念', rank: 1, timeLabel: '2:33.1', marginLabel: '勝', last3F: 35.8 },
      { raceName: 'ジャパンC', rank: 1, timeLabel: '2:28.8', marginLabel: '勝', last3F: 34.8 },
      { raceName: '天皇賞・春', rank: 1, timeLabel: '3:20.4', marginLabel: '勝', last3F: 35.6 },
    ],
    comment: '歴代屈指の勝負強さ！王者の走りで堂々と押し切る。',
    stretchCall: '七冠の皇帝シンボリルドルフ、貫禄の伸び脚！',
  },
  ナリタブライアン: {
    coat: 'darkBay',
    style: 'sashi',
    defaultOdds: 2.4,
    rating: 95,
    g1Label: 'G1 5勝',
    title: 'シャドーロールの三冠馬',
    careerRecord: '通算 [12-3-1-5]',
    bestTime: '1:33.0',
    earlyBias: -0.01,
    kickBias: 0.09,
    pastRaces: [
      { raceName: '有馬記念', rank: 1, timeLabel: '2:32.2', marginLabel: '勝', last3F: 35.1 },
      { raceName: '菊花賞', rank: 1, timeLabel: '3:04.6', marginLabel: '勝', last3F: 34.6 },
      { raceName: '日本ダービー', rank: 1, timeLabel: '2:25.7', marginLabel: '勝', last3F: 36.2 },
    ],
    comment: '圧倒的なパワーで突き放す迫力満点の三冠馬。',
    stretchCall: 'シャドーロールの怪物ナリタブライアンが伸びてくる！',
  },
  タイキシャトル: {
    coat: 'chestnut',
    style: 'senko',
    defaultOdds: 2.2,
    rating: 94,
    g1Label: 'G1 5勝',
    title: '伝説のマイル王',
    careerRecord: '通算 [11-1-1-0]',
    bestTime: '1:32.6',
    earlyBias: 0.05,
    kickBias: 0.05,
    pastRaces: [
      { raceName: 'マイルCS', rank: 1, timeLabel: '1:33.3', marginLabel: '勝', last3F: 35.2 },
      { raceName: 'ジャックルマロワ', rank: 1, timeLabel: '1:37.4', marginLabel: '勝', last3F: 34.0 },
      { raceName: '安田記念', rank: 1, timeLabel: '1:37.5', marginLabel: '勝', last3F: 36.8 },
    ],
    comment: 'スピードと安定感が段違い！海外でも勝ったマイルの名手。',
    stretchCall: 'タイキシャトル、王道のスピードで先頭をうかがう！',
  },
  ウオッカ: {
    coat: 'bay',
    style: 'sashi',
    defaultOdds: 2.7,
    rating: 94,
    g1Label: 'G1 7勝',
    title: 'ダービー制覇の名牝',
    careerRecord: '通算 [10-5-3-8]',
    bestTime: '1:32.4',
    earlyBias: -0.02,
    kickBias: 0.09,
    pastRaces: [
      { raceName: 'ジャパンC', rank: 1, timeLabel: '2:22.4', marginLabel: '勝', last3F: 34.8 },
      { raceName: '安田記念', rank: 1, timeLabel: '1:33.5', marginLabel: '勝', last3F: 33.8 },
      { raceName: 'ヴィクトリアM', rank: 1, timeLabel: '1:32.4', marginLabel: '勝', last3F: 33.4 },
    ],
    comment: '東京の長い直線で無双！男馬に負けず劣らずの豪快さ。',
    stretchCall: 'ダービー馬ウオッカ、東京の直線で爆発する！！',
  },
  モーリス: {
    coat: 'bay',
    style: 'senko',
    defaultOdds: 2.6,
    rating: 94,
    g1Label: 'G1 6勝',
    title: 'アジアのマイル王',
    careerRecord: '通算 [11-2-0-5]',
    bestTime: '1:32.0',
    earlyBias: 0.03,
    kickBias: 0.06,
    pastRaces: [
      { raceName: '香港C', rank: 1, timeLabel: '2:00.9', marginLabel: '勝', last3F: 34.5 },
      { raceName: '天皇賞・秋', rank: 1, timeLabel: '1:59.3', marginLabel: '勝', last3F: 33.8 },
      { raceName: 'マイルCS', rank: 1, timeLabel: '1:32.8', marginLabel: '勝', last3F: 33.1 },
    ],
    comment: 'パワーとスピードを兼ね備えたマイル〜中距離の王者。',
    stretchCall: 'モーリスが力強く抜け出しを図る！',
  },
  コントレイル: {
    coat: 'black',
    style: 'sashi',
    defaultOdds: 2.5,
    rating: 94,
    g1Label: 'G1 5勝',
    title: '無敗の三冠馬',
    careerRecord: '通算 [8-2-1-0]',
    bestTime: '1:32.8',
    earlyBias: 0.0,
    kickBias: 0.08,
    pastRaces: [
      { raceName: 'ジャパンC', rank: 1, timeLabel: '2:24.7', marginLabel: '勝', last3F: 33.7 },
      { raceName: '天皇賞・秋', rank: 2, timeLabel: '1:58.1', marginLabel: '1馬身', last3F: 33.0 },
      { raceName: '菊花賞', rank: 1, timeLabel: '3:05.5', marginLabel: '勝', last3F: 34.7 },
    ],
    comment: 'どんな相手でも崩れない優等生！美しいフォームで加速。',
    stretchCall: '無敗の三冠馬コントレイル、綺麗なフォームで伸びる！',
  },
  ダイワスカーレット: {
    coat: 'chestnut',
    style: 'nige',
    defaultOdds: 2.9,
    rating: 93,
    g1Label: 'G1 4勝',
    title: '連対率100%の女王',
    careerRecord: '通算 [8-4-0-0]',
    bestTime: '1:32.6',
    earlyBias: 0.07,
    kickBias: 0.03,
    pastRaces: [
      { raceName: '有馬記念', rank: 1, timeLabel: '2:31.5', marginLabel: '勝', last3F: 36.1 },
      { raceName: '天皇賞・秋', rank: 2, timeLabel: '1:57.2', marginLabel: 'ハナ', last3F: 34.5 },
      { raceName: 'エリザベス女王杯', rank: 1, timeLabel: '2:11.9', marginLabel: '勝', last3F: 34.2 },
    ],
    comment: '12戦すべて2着以内のすごい安定感！負けん気の強さはピカイチ。',
    stretchCall: 'ダイワスカーレット、絶対に譲らない勝負根性！',
  },
  リバティアイランド: {
    coat: 'bay',
    style: 'sashi',
    defaultOdds: 2.8,
    rating: 93,
    g1Label: 'G1 4勝',
    title: '牝馬三冠のお嬢さん',
    careerRecord: '通算 [5-2-1-2]',
    bestTime: '1:32.1',
    earlyBias: -0.01,
    kickBias: 0.09,
    pastRaces: [
      { raceName: '秋華賞', rank: 1, timeLabel: '2:01.1', marginLabel: '勝', last3F: 33.6 },
      { raceName: 'オークス', rank: 1, timeLabel: '2:23.1', marginLabel: '勝', last3F: 34.0 },
      { raceName: '桜花賞', rank: 1, timeLabel: '1:32.1', marginLabel: '勝', last3F: 32.9 },
    ],
    comment: '桜花賞での豪快な追い込みが鮮烈！華のある三冠女王。',
    stretchCall: 'お嬢さんリバティアイランド、弾ける末脚を見せる！',
  },
};

export const BONUS_REAL_HORSES = [
  'シンボリルドルフ',
  'ナリタブライアン',
  'タイキシャトル',
  'ウオッカ',
  'モーリス',
  'コントレイル',
  'ダイワスカーレット',
  'リバティアイランド',
  'オルフェーヴル',
  'キタサンブラック',
  'ドウデュース',
  'オグリキャップ',
  'トウカイテイオー',
  'グランアレグリア',
];

export function getRealHorseProfile(name) {
  const key = String(name ?? '').trim();
  return key && Object.prototype.hasOwnProperty.call(REAL_HORSE_PROFILES, key)
    ? REAL_HORSE_PROFILES[key]
    : null;
}

export const PRESETS = [
  {
    id: 'newyear',
    label: '歴代名馬ドリーム（6頭・バランス）',
    shortLabel: '歴代名馬 6頭',
    description: '実在のG1名馬が大集合！実力に沿ったオッズで楽しめる定番レース',
    horses: [
      { id: 'h-1', gate: 1, name: 'イクイノックス', odds: 1.5, style: 'senko', coat: 'black' },
      { id: 'h-2', gate: 2, name: 'ディープインパクト', odds: 1.9, style: 'oikomi', coat: 'bay' },
      { id: 'h-3', gate: 3, name: 'アーモンドアイ', odds: 2.3, style: 'sashi', coat: 'bay' },
      { id: 'h-4', gate: 4, name: 'サイレンススズカ', odds: 3.1, style: 'nige', coat: 'chestnut' },
      { id: 'h-5', gate: 5, name: 'ゴールドシップ', odds: 4.0, style: 'oikomi', coat: 'gray' },
      { id: 'h-6', gate: 6, name: 'ソダシ', odds: 5.0, style: 'senko', coat: 'white' },
    ],
  },
  {
    id: 'upset',
    label: '世紀の大一番・オールスター（8頭）',
    shortLabel: 'オールスター 8頭',
    description: 'フルゲート8頭立ての夢の頂上決戦！1.5〜5.0倍で最大5,000円',
    horses: [
      { id: 'u-1', gate: 1, name: 'イクイノックス', odds: 1.5, style: 'senko', coat: 'black' },
      { id: 'u-2', gate: 2, name: 'ディープインパクト', odds: 1.8, style: 'oikomi', coat: 'bay' },
      { id: 'u-3', gate: 3, name: 'アーモンドアイ', odds: 2.2, style: 'sashi', coat: 'bay' },
      { id: 'u-4', gate: 4, name: 'オルフェーヴル', odds: 2.6, style: 'sashi', coat: 'chestnut' },
      { id: 'u-5', gate: 5, name: 'キタサンブラック', odds: 3.1, style: 'nige', coat: 'bay' },
      { id: 'u-6', gate: 6, name: 'ドウデュース', odds: 3.6, style: 'oikomi', coat: 'bay' },
      { id: 'u-7', gate: 7, name: 'オグリキャップ', odds: 4.3, style: 'sashi', coat: 'gray' },
      { id: 'u-8', gate: 8, name: 'トウカイテイオー', odds: 5.0, style: 'senko', coat: 'bay' },
    ],
  },
  {
    id: 'kids',
    label: 'マイル名馬＆人気者（4頭・かんたん）',
    shortLabel: 'かんたん 4頭',
    description: '少頭数で分かりやすい！子どもから大人まで盛り上がる4頭勝負',
    horses: [
      { id: 'k-1', gate: 1, name: 'グランアレグリア', odds: 1.5, style: 'sashi', coat: 'bay' },
      { id: 'k-2', gate: 2, name: 'サイレンススズカ', odds: 2.2, style: 'nige', coat: 'chestnut' },
      { id: 'k-3', gate: 3, name: 'オグリキャップ', odds: 3.3, style: 'sashi', coat: 'gray' },
      { id: 'k-4', gate: 4, name: 'ソダシ', odds: 5.0, style: 'senko', coat: 'white' },
    ],
  },
];

export const PICKED_WIN_BOOST_OPTIONS = [
  { value: 1, label: 'オフ（オッズ通りのガチ確率）' },
  { value: 2.5, label: 'すこし勝ちやすい（×2.5）' },
  { value: 4.5, label: 'お年玉仕様・勝ちやすい（×4.5・標準）' },
  { value: 8, label: '超接待・かなり勝ちやすい（×8.0）' },
];

export const DEFAULT_RULES = {
  defaultBet: 1000,
  consolationPrize: 500,
  maxPayout: 5000,
  roundingMode: 'ceil100',
  lockBet: true,
  pickedWinBoost: 4.5,
};

export function sanitizePickedWinBoost(raw) {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 1) return DEFAULT_RULES.pickedWinBoost;
  return Math.round(Math.max(1, Math.min(20, num)) * 10) / 10;
}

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
 * Returns implied win probabilities p_i = w_i / Σw_j where w_i = (1 / odds_i),
 * optionally multiplying pickedHorseId's weight by pickedWinBoost for Otoshidama mode.
 */
export function computeWinProbabilities(horses, pickedHorseId = null, pickedWinBoost = 1) {
  const map = new Map();
  if (!Array.isArray(horses) || horses.length === 0) {
    return map;
  }
  const boost = pickedHorseId ? sanitizePickedWinBoost(pickedWinBoost) : 1;
  const weights = horses.map((h) => {
    const base = 1 / sanitizeOdds(h.odds);
    return pickedHorseId && h.id === pickedHorseId ? base * boost : base;
  });
  const sum = weights.reduce((acc, w) => acc + w, 0);
  horses.forEach((h, i) => {
    map.set(h.id, sum > 0 ? weights[i] / sum : 1 / horses.length);
  });
  return map;
}

/**
 * Returns the win probability for horseId when selected as the player's picked favorite.
 */
export function computePickedWinProbability(horses, horseId, pickedWinBoost = DEFAULT_RULES.pickedWinBoost) {
  if (!horseId) return 0;
  return computeWinProbabilities(horses, horseId, pickedWinBoost).get(horseId) || 0;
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
  const pickedWinBoost = sanitizePickedWinBoost(rules.pickedWinBoost);
  const baseProbs = computeWinProbabilities(horses);
  const betAmount = Math.max(100, Math.round(Number(rules.defaultBet) || DEFAULT_RULES.defaultBet));
  const consolationPrize = Math.max(0, Math.round(Number(rules.consolationPrize) || 0));
  const maxPayout = Math.max(0, Math.round(Number(rules.maxPayout) || 0));
  const roundingMode = rules.roundingMode || 'ceil100';

  const perHorse = horses.map((h) => {
    const baseProbability = baseProbs.get(h.id) || 0;
    const probability = computePickedWinProbability(horses, h.id, pickedWinBoost);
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
      baseProbability,
      probability,
      winPayout: winRes.amount,
      capped: winRes.capped,
      expectedValue,
    };
  });

  if (perHorse.length === 0) {
    return {
      perHorse: [],
      pickedWinBoost,
      minPayout: consolationPrize,
      maxPayout: consolationPrize,
      avgExpectedValue: consolationPrize,
      favoriteExpectedValue: consolationPrize,
      longshotExpectedValue: consolationPrize,
      favoriteWinRate: 0,
      longshotWinRate: 0,
    };
  }

  const sortedByOdds = [...perHorse].sort((a, b) => a.odds - b.odds);
  const allPossiblePayouts = [consolationPrize, ...perHorse.map((h) => h.winPayout)];
  const avgExpectedValue = perHorse.reduce((sum, h) => sum + h.expectedValue, 0) / perHorse.length;

  return {
    perHorse,
    pickedWinBoost,
    minPayout: Math.min(...allPossiblePayouts),
    maxPayout: Math.max(...allPossiblePayouts),
    avgExpectedValue,
    favoriteExpectedValue: sortedByOdds[0].expectedValue,
    longshotExpectedValue: sortedByOdds[sortedByOdds.length - 1].expectedValue,
    favoriteWinRate: sortedByOdds[0].probability,
    longshotWinRate: sortedByOdds[sortedByOdds.length - 1].probability,
  };
}

/**
 * Plackett-Luce weighted sampling without replacement using weight w_i = 1 / odds_i.
 * When options.pickedHorseId and options.pickedWinBoost are given, boosts the picked horse's weight
 * so its 1st-place win probability equals computePickedWinProbability and it stays competitive on losses.
 */
export function sampleFinishOrder(horses, rng = Math.random, options = {}) {
  const pickedHorseId = options?.pickedHorseId ?? null;
  const boost = pickedHorseId ? sanitizePickedWinBoost(options?.pickedWinBoost ?? 1) : 1;
  const pool = horses.map((h) => {
    const base = 1 / sanitizeOdds(h.odds);
    return {
      id: h.id,
      weight: pickedHorseId && h.id === pickedHorseId ? base * boost : base,
    };
  });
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

/**
 * Formats seconds into authentic JRA race clock format M:SS.d (e.g. 92.64 -> "1:32.6").
 */
export function formatRaceTime(totalSeconds) {
  const safe = Math.max(0, Number(totalSeconds) || 0);
  const roundedTenths = Math.round(safe * 10);
  const minutes = Math.floor(roundedTenths / 600);
  const remTenths = roundedTenths % 600;
  const secs = Math.floor(remTenths / 10);
  const tenths = remTenths % 10;
  return `${minutes}:${String(secs).padStart(2, '0')}.${tenths}`;
}

const SAMPLE_STEPS = 280;

function findNormalizedTimeAtProgress(samples, targetProgress) {
  if (targetProgress <= 0) return 0;
  if (targetProgress >= 1) return 1;
  for (let i = 1; i <= SAMPLE_STEPS; i++) {
    if (samples[i] >= targetProgress) {
      const prev = samples[i - 1];
      const span = samples[i] - prev;
      const frac = span > 1e-12 ? (targetProgress - prev) / span : 0;
      return (i - 1 + frac) / SAMPLE_STEPS;
    }
  }
  return 1;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-9, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function formatLiveGap(deltaProgress) {
  const deltaSec = Math.max(0, Number(deltaProgress) || 0) * WINNER_FINISH_TIME;
  if (deltaSec < 0.015) return 'ハナ差';
  if (deltaSec < 0.04) return 'アタマ差';
  if (deltaSec < 0.075) return 'クビ差';
  if (deltaSec < 0.12) return '半馬身';
  if (deltaSec < 0.18) return '3/4馬身';
  if (deltaSec < 0.25) return '1馬身';
  return formatMargin(deltaSec);
}

function recomputeTrackMetrics(track, winnerRealTime) {
  const du = 1 / SAMPLE_STEPS;
  track.endSpeed = Math.max(
    0.04,
    (track.samples[SAMPLE_STEPS] - track.samples[SAMPLE_STEPS - 1]) / (du * track.finishTime)
  );
  const u1000 = findNormalizedTimeAtProgress(track.samples, 0.625);
  const rawLast3F = (1 - u1000) * track.finishTime * (winnerRealTime / WINNER_FINISH_TIME);
  track.last3F = Math.round(Math.max(31.8, Math.min(38.5, rawLast3F)) * 10) / 10;
}

/**
 * Shapes the top 2–3 finishers into a dramatic final-straight duel (seesaw, threeWay, or lateCharge)
 * while strictly preserving monotonicity, start=0, end=1, and exact finish order.
 */
function applyStretchDuelChoreography(tracksByRank, winnerRealTime, rng) {
  if (tracksByRank.length < 2) return 'solo';
  const roll = rng();
  const duelStyle = tracksByRank.length >= 3 && roll < 0.34
    ? 'threeWay'
    : roll < 0.76
      ? 'seesaw'
      : 'lateCharge';

  const t1 = tracksByRank[0];
  const t2 = tracksByRank[1];
  const t3 = tracksByRank[2] || null;
  const orig1 = Float64Array.from(t1.samples);
  const orig2 = Float64Array.from(t2.samples);
  const orig3 = t3 ? Float64Array.from(t3.samples) : null;

  const spine = new Float64Array(SAMPLE_STEPS + 1);
  for (let i = 0; i <= SAMPLE_STEPS; i++) {
    spine[i] = duelStyle === 'threeWay' && orig3
      ? (orig1[i] + orig2[i] + orig3[i]) / 3
      : 0.5 * orig1[i] + 0.5 * orig2[i];
  }

  const gap12Prog = Math.max(0.001, (t2.finishTime - t1.finishTime) / WINNER_FINISH_TIME);
  const gap13Prog = t3 ? Math.max(0.002, (t3.finishTime - t1.finishTime) / WINNER_FINISH_TIME) : 0;

  for (let i = 1; i < SAMPLE_STEPS; i++) {
    const u = i / SAMPLE_STEPS;
    if (u <= 0.56) continue;
    const blend = smoothstep(0.56, 0.74, u);
    const p = Math.max(0, (u - 0.58) / 0.42);
    const env = u > 0.58 && u < 1 ? Math.sin(Math.PI * p) : 0;

    let d1 = 0;
    let d2 = 0;
    let d3 = 0;
    if (duelStyle === 'seesaw') {
      const wave = Math.sin(3.0 * Math.PI * p);
      d1 = env * (-0.009 * wave);
      d2 = env * ((0.0095 + gap12Prog * 0.75) * wave + 0.0025 * env);
      d3 = env * (-0.007 - 0.004 * Math.cos(2 * Math.PI * p));
    } else if (duelStyle === 'threeWay') {
      d1 = env * (-0.0085 * Math.sin(2.0 * Math.PI * p) - 0.0025 * (1 - p));
      d2 = env * ((0.0095 + gap12Prog * 0.7) * Math.sin(2.5 * Math.PI * p) + 0.002);
      d3 = env * ((0.009 + gap13Prog * 0.75) * Math.sin(2.0 * Math.PI * (p - 0.22)) + 0.003);
    } else {
      // lateCharge
      d1 = env * (-0.013 * Math.pow(1 - p, 1.25));
      d2 = env * ((0.014 + gap12Prog * 0.75) * Math.sin(Math.PI * Math.pow(p, 0.85)));
      d3 = env * (-0.006 * (1 - p));
    }

    t1.samples[i] = (1 - blend) * orig1[i] + blend * (spine[i] + d1);
    t2.samples[i] = (1 - blend) * orig2[i] + blend * (spine[i] + d2);
    if (t3 && orig3) {
      const b3 = duelStyle === 'threeWay' ? blend : blend * 0.55;
      t3.samples[i] = (1 - b3) * orig3[i] + b3 * (spine[i] + d3);
    }
  }

  const minStep = 0.0005;
  const touched = [t1, t2, t3].filter(Boolean);
  for (const tr of touched) {
    tr.samples[0] = 0;
    for (let i = 1; i < SAMPLE_STEPS; i++) {
      const minVal = tr.samples[i - 1] + minStep;
      const maxVal = 1 - (SAMPLE_STEPS - i) * minStep;
      tr.samples[i] = Math.max(minVal, Math.min(maxVal, tr.samples[i]));
    }
    tr.samples[SAMPLE_STEPS] = 1;
    recomputeTrackMetrics(tr, winnerRealTime);
  }

  return duelStyle;
}

/**
 * Build a strictly monotonically increasing progress curve from (0,0) to (finishTime,1),
 * with subtle gate break variation, cohesive pack racing, late-straight rivalry choreography,
 * and smooth coast-out past the finish wire.
 */
function buildHorseTrack(horse, finalRank, finishTime, prevFinishTime, winnerRealTime, rng) {
  const styleDef = getRunningStyle(horse.style);
  const profile = getRealHorseProfile(horse.name);
  const earlyBias = profile ? profile.earlyBias : 0;
  const kickBias = profile ? profile.kickBias : 0;
  const phase = rng() * Math.PI * 2;
  const freq = (2.0 + rng() * 1.2) * Math.PI;
  const waveAmp = 0.05 + rng() * 0.07;
  const burstCenter = 0.66 + rng() * 0.22;
  const burstAmp = horse.style === 'oikomi' || horse.style === 'sashi'
    ? 0.06 + rng() * 0.08
    : 0.02 + rng() * 0.05;
  const gateBreakDelta = (rng() - 0.5) * 0.14; // ±0.07 on start

  // Compute raw positive velocities on grid [0..SAMPLE_STEPS]
  const velocities = new Float64Array(SAMPLE_STEPS + 1);
  for (let i = 0; i <= SAMPLE_STEPS; i++) {
    const u = i / SAMPLE_STEPS;
    const base = styleDef.paceCurve(u);
    const wave = waveAmp * Math.sin(Math.PI * u) * Math.sin(freq * u + phase);
    const burst = burstAmp * Math.exp(-Math.pow((u - burstCenter) / 0.14, 2));
    const gateBreak = i <= 14 ? gateBreakDelta * (1 - i / 14) : 0;
    const traitBias =
      earlyBias * Math.exp(-Math.pow((u - 0.20) / 0.24, 2)) +
      kickBias * Math.exp(-Math.pow((u - 0.87) / 0.14, 2));

    // Late-straight rivalry choreography for down-to-the-wire battles
    let rivalry = 0;
    if (finalRank === 1) {
      rivalry = 0.12 * Math.exp(-Math.pow((u - 0.93) / 0.09, 2));
    } else if (finalRank === 2) {
      rivalry = 0.12 * Math.exp(-Math.pow((u - 0.84) / 0.11, 2));
    } else if (finalRank === 3) {
      rivalry = 0.09 * Math.exp(-Math.pow((u - 0.88) / 0.12, 2));
    }

    // Clamp velocity strictly positive so no horse ever moves backward
    velocities[i] = Math.max(0.35, base + wave + burst + gateBreak + traitBias + rivalry);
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
  const marginFromWinner = finalRank === 1 ? 0 : finishTime - WINNER_FINISH_TIME;
  const realTimeSec = winnerRealTime + marginFromWinner;

  // Authentic Tokyo turf 1600m 上がり3F (last 600m split from progress 0.625 to 1.0)
  const u1000 = findNormalizedTimeAtProgress(samples, 0.625);
  const rawLast3F = (1 - u1000) * finishTime * (winnerRealTime / WINNER_FINISH_TIME);
  const last3F = Math.round(Math.max(31.8, Math.min(38.5, rawLast3F)) * 10) / 10;

  return {
    id: horse.id,
    gate: horse.gate,
    name: horse.name,
    odds: sanitizeOdds(horse.odds),
    style: horse.style,
    coat: horse.coat,
    finalRank,
    finishTime,
    realTimeSec,
    realTimeLabel: formatRaceTime(realTimeSec),
    last3F,
    fastest3F: false,
    marginFromWinner,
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
 * Build dynamic Japanese JRA-style live race commentary tuned to close-battle drama,
 * including real-time lead-swap and 差し返し calls detected along the final straight.
 */
function buildCommentaryEvents(sim, pickedHorseId) {
  const { tracks, finishOrder, totalFinishers, isPhotoFinish, duelStyle } = sim;
  const byId = new Map(tracks.map((tr) => [tr.id, tr]));
  const picked = byId.get(pickedHorseId) || null;
  const winner = byId.get(finishOrder[0]);
  const runnerUp = finishOrder[1] ? byId.get(finishOrder[1]) : null;
  const third = finishOrder[2] ? byId.get(finishOrder[2]) : null;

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

  const lStart = leaderAt(1.8);
  const lMid = leaderAt(5.2);
  const lTurn = leaderAt(8.6);
  const lStretch = leaderAt(10.3);
  const pickTurnRank = picked ? rankOfAt(picked.id, 8.6) : 0;
  const pickStretchRank = picked ? rankOfAt(picked.id, 10.3) : 0;

  const pickStretchNote = picked
    ? pickStretchRank === 1
      ? `本命${picked.name}が先頭！後ろから各馬が迫る！`
      : pickStretchRank <= 3
        ? `本命${picked.name}も${pickStretchRank}番手で圏内だ！`
        : `${picked.name}、大外から一気に脚を伸ばす！`
    : '';

  // Detect authentic stretch lead swaps (up to 2 spaced calls)
  const swapEvents = [];
  const seenLeaderIds = new Set([leaderAt(10.0).id]);
  let prevLeader = leaderAt(10.2);
  let lastSwapTime = -Infinity;
  for (let t = 10.35; t <= 13.6 + 1e-6; t += 0.15) {
    const cur = leaderAt(t);
    if (cur.id !== prevLeader.id) {
      if (t >= 10.6 && t <= 13.25 && t - lastSwapTime >= 0.95 && swapEvents.length < 2) {
        const rem = Math.max(20, Math.round((1 - evaluateHorseProgress(cur, t)) * RACE_DISTANCE_METERS));
        let text = '';
        if (seenLeaderIds.has(cur.id)) {
          text = `残り${rem}m！おおっ、${cur.name}が差し返した！！${prevLeader.name}と意地の叩き合い！！`;
        } else if (duelStyle === 'threeWay' && swapEvents.length >= 1) {
          text = `残り${rem}m！外から${cur.name}が一気に先頭へ！3頭横一線の大激戦だ！！`;
        } else {
          text = `残り${rem}m！ここで${cur.name}が前に出た！${prevLeader.name}も食らいつく！！`;
        }
        swapEvents.push({ time: Number(t.toFixed(2)), text });
        lastSwapTime = t;
      }
      seenLeaderIds.add(prevLeader.id);
      prevLeader = cur;
    }
  }

  const goalText = isPhotoFinish && runnerUp
    ? `ゴーーールイン！！${winner.name}と${runnerUp.name}、鼻面の争い！写真判定級の大接戦（${winner.realTimeLabel}）！`
    : runnerUp
      ? `ゴーーール！！大叩き合いを制したのは${winner.gate}番${winner.name}（${winner.realTimeLabel}）！`
      : `ゴーーール！！勝ったのは${winner.gate}番${winner.name}！`;

  const climaxText = runnerUp && third
    ? `${winner.name}！${runnerUp.name}！外から${third.name}も来た！並んだ！大接戦だ！！`
    : runnerUp
      ? `内から${winner.name}、外から${runnerUp.name}！馬体が合った！どっちだ！！`
      : `残りわずか！${winner.name}が先頭でゴール板を駆け抜ける！`;

  const baseMilestones = [
    {
      time: 0.0,
      text: 'ゲートが開いた！まずまず揃ったスタート、各馬一斉に飛び出した！',
      priority: 'normal',
    },
    {
      time: 1.8,
      text: `好スタートは${lStart.gate}番${lStart.name}！先手をうかがいますが、すぐ後ろに各馬がびっしり！`,
      priority: 'normal',
    },
    {
      time: 5.2,
      text: `向こう正面600m通過！先頭は${lMid.gate}番${lMid.name}、馬群は一団で息詰まる攻防！`,
      priority: 'normal',
    },
    {
      time: 8.6,
      text: picked
        ? `3〜4コーナー中間！馬群がぐっと凝縮！先頭${lTurn.name}、${picked.name}は現在${pickTurnRank}番手！`
        : `第4コーナーをカーブして馬群一団！いよいよ最後の直線へ！先頭は${lTurn.name}！`,
      priority: 'normal',
    },
    {
      time: 10.3,
      text: (() => {
        const stProfile = getRealHorseProfile(lStretch.name);
        const leadCall = stProfile?.stretchCall
          ? stProfile.stretchCall
          : `${lStretch.name}を先頭に横一線の叩き合い！`;
        return `最後の直線400m！${leadCall}${pickStretchNote ? ` ${pickStretchNote}` : ''}`.trim();
      })(),
      priority: 'normal',
    },
    {
      time: 13.45,
      text: climaxText,
      priority: 'must',
    },
    {
      time: WINNER_FINISH_TIME,
      text: goalText,
      priority: 'must',
    },
  ];

  const merged = [
    ...baseMilestones,
    ...swapEvents.map((ev) => ({ ...ev, priority: 'swap' })),
  ].sort((a, b) => a.time - b.time);

  const kept = [];
  for (const ev of merged) {
    if (!ev.text || totalFinishers <= 0) continue;
    if (ev.priority === 'must') {
      // Drop any earlier non-must event too close to climax/goal
      while (kept.length > 0 && kept[kept.length - 1].priority !== 'must' && ev.time - kept[kept.length - 1].time < 0.7) {
        kept.pop();
      }
      kept.push(ev);
      continue;
    }
    if (kept.length > 0 && ev.time - kept[kept.length - 1].time < 0.7) {
      if (ev.priority === 'swap' && kept[kept.length - 1].priority === 'normal') {
        kept[kept.length - 1] = ev;
      }
      continue;
    }
    kept.push(ev);
  }

  return kept.map(({ time, text }) => ({ time, text }));
}

/**
 * Generates a full race simulation object with exact odds-driven finish order,
 * ultra-tight photo-finish margins, dramatic stretch-duel choreography,
 * realistic JRA race clock & 上がり3F splits, and guaranteed smooth, monotonic trajectories.
 */
export function generateRaceSimulation(horses, pickedHorseId = null, rng = Math.random, options = {}) {
  const safeHorses = horses.map((h, idx) => ({
    id: h.id || `horse-${idx + 1}`,
    gate: Number(h.gate) || idx + 1,
    name: sanitizeHorseName(h.name, `ウマ${idx + 1}`),
    odds: sanitizeOdds(h.odds),
    style: h.style || 'senko',
    coat: h.coat || 'bay',
  }));

  const pickedWinBoost = pickedHorseId
    ? sanitizePickedWinBoost(options?.pickedWinBoost ?? DEFAULT_RULES.pickedWinBoost)
    : 1;
  const finishOrder = sampleFinishOrder(safeHorses, rng, { pickedHorseId, pickedWinBoost });
  const horseById = new Map(safeHorses.map((h) => [h.id, h]));

  // Authentic Tokyo Turf 1600m winner clock (1:32.2 〜 1:33.8)
  const winnerRealTime = 92.2 + rng() * 1.6;

  // Tight, nail-biting finish margin archetype (1馬身 ≈ 0.18s)
  const dramaRoll = rng();
  const tracks = [];
  let prevFinishTime = WINNER_FINISH_TIME;

  finishOrder.forEach((horseId, idx) => {
    const rank = idx + 1;
    let finishTime = WINNER_FINISH_TIME;
    if (rank === 1) {
      finishTime = WINNER_FINISH_TIME;
    } else if (rank === 2) {
      if (dramaRoll < 0.58) {
        // Photo finish! ハナ / アタマ
        finishTime = prevFinishTime + 0.008 + rng() * 0.034;
      } else if (dramaRoll < 0.90) {
        // Furious stretch duel: クビ / 1/2馬身
        finishTime = prevFinishTime + 0.042 + rng() * 0.055;
      } else {
        // Hard-fought battle: 1/2馬身 〜 1馬身
        finishTime = prevFinishTime + 0.100 + rng() * 0.075;
      }
    } else if (rank === 3) {
      // Blanket 3-way rush
      finishTime = prevFinishTime + 0.012 + rng() * 0.075;
    } else {
      // Cohesive realistic pack
      finishTime = prevFinishTime + 0.025 + rng() * 0.105;
    }

    tracks.push(
      buildHorseTrack(horseById.get(horseId), rank, finishTime, prevFinishTime, winnerRealTime, rng)
    );
    prevFinishTime = finishTime;
  });

  // Choreograph dramatic final-straight duel while tracks are still ordered by rank
  const duelStyle = applyStretchDuelChoreography(tracks, winnerRealTime, rng);

  // Mark fastest 上がり3F
  const minLast3F = tracks.reduce((min, tr) => Math.min(min, tr.last3F), Infinity);
  for (const tr of tracks) {
    tr.fastest3F = Math.abs(tr.last3F - minLast3F) < 1e-6;
  }

  const runnerUpTrack = tracks.find((tr) => tr.finalRank === 2) || null;
  const isPhotoFinish = Boolean(runnerUpTrack && runnerUpTrack.marginFromPrev < 0.065);
  const photoMarginLabel = runnerUpTrack ? runnerUpTrack.marginLabel : '';

  // Sort tracks by gate number for predictable lane rendering order
  tracks.sort((a, b) => a.gate - b.gate);

  const lastFinishTime = prevFinishTime;
  const totalDuration = Math.max(WINNER_FINISH_TIME + COAST_OUT_DURATION, lastFinishTime + 0.95);

  const sim = {
    horses: safeHorses,
    pickedHorseId,
    pickedWinBoost,
    duelStyle,
    finishOrder,
    winnerId: finishOrder[0],
    totalFinishers: finishOrder.length,
    winnerFinishTime: WINNER_FINISH_TIME,
    winnerRealTime,
    fastest3F: minLast3F,
    isPhotoFinish,
    photoMarginLabel,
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
    const surging = !finished && progress >= 0.62 && speed >= 0.074;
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
      inDuel: false,
      finished,
      finishTime: track.finishTime,
      realTimeLabel: track.realTimeLabel,
      last3F: track.last3F,
      fastest3F: track.fastest3F,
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
  const secondProgress = rankings.length > 1 ? rankings[1].progress : 0;
  const leadGapProgress = Math.max(0, leaderProgress - secondProgress);
  const remainingMeters = Math.max(0, Math.round((1 - leaderProgress) * RACE_DISTANCE_METERS));
  const winnerCrossed = clampedT >= sim.winnerFinishTime - 1e-5;
  const photoFinishZone = Boolean(sim.isPhotoFinish && leaderProgress >= 0.962 && !winnerCrossed);

  const clockSec = Math.min(clampedT, sim.winnerFinishTime) * (sim.winnerRealTime / sim.winnerFinishTime);
  const displayClockLabel = formatRaceTime(clockSec);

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

  const inStretch = phase === 'racing' && leaderProgress >= 0.64 && !winnerCrossed;
  const contenderIds = inStretch
    ? rankings.filter((r) => leaderProgress - r.progress <= 0.020).map((r) => r.id)
    : [];
  const isDuel = inStretch && contenderIds.length >= 2;
  const closeness = Math.max(0, Math.min(1, 1 - (leadGapProgress - 0.004) / 0.022));
  const stretchRamp = smoothstep(0.64, 0.90, leaderProgress);
  const duelIntensity = isDuel ? Math.max(0, Math.min(1, stretchRamp * (0.45 + 0.55 * closeness))) : 0;
  let duelType = null;
  if (isDuel) {
    duelType = rankings.length >= 3 && leaderProgress - rankings[2].progress <= 0.018
      ? 'threeWay'
      : leadGapProgress <= 0.008
        ? 'neckAndNeck'
        : 'duel';
  }
  const duelLabel = !isDuel
    ? ''
    : duelType === 'threeWay'
      ? '3頭横一線！'
      : duelType === 'neckAndNeck'
        ? `並んだ！${formatLiveGap(leadGapProgress)}`
        : `叩き合い！${formatLiveGap(leadGapProgress)}`;

  const contenderSet = new Set(contenderIds);
  states.forEach((s) => {
    s.inDuel = contenderSet.has(s.id);
  });

  return {
    time: clampedT,
    phase,
    leaderProgress,
    remainingMeters,
    displayClockLabel,
    photoFinishZone,
    duelIntensity,
    duelType,
    duelLabel,
    contenderIds,
    leadGapProgress,
    commentary,
    states,
    rankings,
    allFinished: clampedT >= sim.lastFinishTime - 1e-5,
    winnerCrossed,
  };
}

/* ================= Racing Newspaper (競馬新聞・馬柱) ================= */

function hashString(str) {
  let h = 2166136261 >>> 0;
  const s = String(str ?? '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function createSeededRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CONDITION_TIERS = [
  { id: 'hot', label: '絶好調 ↗', tone: 'hot', score: 2 },
  { id: 'good', label: '好調 ↗', tone: 'good', score: 1 },
  { id: 'steady', label: '順調 →', tone: 'steady', score: 0 },
  { id: 'flat', label: '平行線 →', tone: 'steady', score: -0.4 },
  { id: 'cool', label: '気配一息 ↘', tone: 'cool', score: -1 },
];

const TRAINING_REPORTS = {
  S: [
    '絶好の仕上がり！キレ抜群',
    '動きピカピカ！ベストの出来',
  ],
  'A+': [
    '元気いっぱい！気合十分',
    '好調キープ！伸びも鋭い',
  ],
  A: [
    '順調な仕上がり・力出せる',
    'リズム良好！安定した動き',
  ],
  'B+': [
    '軽め調整も反応バッチリ',
    '落ち着いた様子・気配上向き',
  ],
  B: [
    'いつも通り・マイペース調整',
    'まずまずの気配・展開次第',
  ],
};

const PAST_RACE_TITLES = [
  '師走特別',
  '初冬マイル',
  '新春試走',
  '府中芝1600',
  '中山マイル',
  '京都芝1600',
  '冬至ステークス',
  '寿カップ',
];

function parseClockLabel(label) {
  const m = String(label || '').match(/^(\d+):(\d\d)\.(\d)$/);
  if (!m) return Infinity;
  return Number(m[1]) * 60 + Number(m[2]) + Number(m[3]) / 10;
}

function assignColumnMarks(scoredList, totalHorses) {
  const sorted = [...scoredList].sort((a, b) => {
    const diff = b.score - a.score;
    if (Math.abs(diff) > 1e-9) return diff;
    return a.gate - b.gate;
  });
  const marks = new Map();
  const maxTriangles = totalHorses >= 5 ? 2 : totalHorses === 4 ? 1 : 0;
  sorted.forEach((item, idx) => {
    if (idx === 0) marks.set(item.id, '◎');
    else if (idx === 1) marks.set(item.id, '○');
    else if (idx === 2) marks.set(item.id, '▲');
    else if (idx < 3 + maxTriangles) marks.set(item.id, '△');
    else marks.set(item.id, '');
  });
  return marks;
}

/**
 * Generates deterministic, JRA-style racing newspaper data (本紙見解・展開予想・3記者印・調教・馬柱)
 * blended seamlessly with actual live session race history when provided via recentFormById.
 */
export function generateRacingPaper(horses, { roundNumber = 1, recentFormById = {} } = {}) {
  const safeRound = Math.max(1, Math.round(Number(roundNumber) || 1));
  const safeHorses = Array.isArray(horses)
    ? horses.map((h, idx) => ({
        id: h.id || `horse-${idx + 1}`,
        gate: Number(h.gate) || idx + 1,
        name: sanitizeHorseName(h.name, `ウマ${idx + 1}`),
        odds: sanitizeOdds(h.odds),
        style: RUNNING_STYLES[h.style] ? h.style : 'senko',
        coat: h.coat || 'bay',
      }))
    : [];

  if (safeHorses.length === 0) {
    return {
      roundNumber: safeRound,
      trackCondition: '東京芝1600m・良',
      headline: '出走馬が登録されていません',
      subhead: '',
      paceForecast: {
        code: 'average',
        label: '平均ペース予想',
        note: '',
        groups: [],
      },
      entries: [],
      entryById: new Map(),
    };
  }

  const popRanks = computePopularityRanks(safeHorses);

  // A. Pace & formation forecast from running styles
  const styleOrder = ['nige', 'senko', 'sashi', 'oikomi'];
  const groupMap = new Map(styleOrder.map((id) => [id, []]));
  for (const h of safeHorses) {
    groupMap.get(h.style).push(h);
  }
  const groups = styleOrder.map((id) => {
    const sorted = groupMap.get(id).sort((a, b) => a.gate - b.gate);
    return {
      id,
      label: RUNNING_STYLES[id].label,
      horses: sorted.map((h) => ({ id: h.id, gate: h.gate, name: h.name })),
    };
  });

  const nigeCount = groupMap.get('nige').length;
  let paceForecast;
  if (nigeCount === 0) {
    paceForecast = {
      code: 'slow',
      label: 'スローペース予想',
      note: '逃げ馬不在で先行有利の瞬発力勝負',
      groups,
    };
  } else if (nigeCount === 1) {
    const lone = groupMap.get('nige')[0];
    paceForecast = {
      code: 'mediumSlow',
      label: 'ややスロー予想',
      note: `${lone.name}の単騎逃げ濃厚！粘り込み警戒`,
      groups,
    };
  } else if (nigeCount === 2) {
    paceForecast = {
      code: 'average',
      label: '平均ペース予想',
      note: '先行争いは程よく、好位〜差し馬に展開向く',
      groups,
    };
  } else {
    paceForecast = {
      code: 'high',
      label: 'ハイペース必至',
      note: '逃げ馬多数で先行激化！差し・追込の末脚に妙味',
      groups,
    };
  }

  // B. Per-horse deterministic form, condition, training & past 3 races
  const baseEntries = safeHorses.map((horse) => {
    const profile = getRealHorseProfile(horse.name);
    const seed = hashString(`${safeRound}|${horse.id}|${horse.name}|${horse.odds}|${horse.style}`);
    const rng = createSeededRng(seed);
    const invOdds = 1 / horse.odds;
    const liveRunsRaw = Array.isArray(recentFormById?.[horse.id]) ? recentFormById[horse.id] : [];
    const liveRuns = liveRunsRaw.slice(0, 3).map((run) => ({
      raceName: String(run.raceName || '前走'),
      rank: Math.max(1, Math.round(Number(run.rank) || 1)),
      timeLabel: String(run.timeLabel || '1:33.0'),
      marginLabel: Number(run.rank) === 1 ? '勝' : String(run.marginLabel || 'クビ'),
      last3F: Number.isFinite(Number(run.last3F)) ? Math.round(Number(run.last3F) * 10) / 10 : 33.8,
      isLive: true,
    }));
    const liveWinBonus = liveRuns[0]?.rank === 1 ? 0.35 : 0;

    // Condition (lightly nudged by inverse odds + live win, yet any horse can hit 絶好調)
    const condRoll = rng() + (invOdds - 0.33) * 0.25 + (liveRuns[0]?.rank === 1 ? 0.22 : 0);
    let condIdx = 2;
    if (condRoll >= 0.80) condIdx = 0;
    else if (condRoll >= 0.56) condIdx = 1;
    else if (condRoll >= 0.30) condIdx = 2;
    else if (condRoll >= 0.14) condIdx = 3;
    else condIdx = 4;
    const condition = { ...CONDITION_TIERS[condIdx] };

    // Training grade & report
    const trRoll = rng() + (invOdds - 0.30) * 0.18 + condition.score * 0.08;
    let grade = 'A';
    let trScore = 1.0;
    if (trRoll >= 0.90) { grade = 'S'; trScore = 2.0; }
    else if (trRoll >= 0.68) { grade = 'A+'; trScore = 1.5; }
    else if (trRoll >= 0.42) { grade = 'A'; trScore = 1.0; }
    else if (trRoll >= 0.22) { grade = 'B+'; trScore = 0.5; }
    else { grade = 'B'; trScore = 0.0; }
    const reportPool = TRAINING_REPORTS[grade];
    const training = {
      grade,
      score: trScore,
      note: reportPool[Math.floor(rng() * reportPool.length)],
    };

    // Past 3 races (live session runs first, padded with authentic real-horse runs or deterministic seeded races)
    const pastRaces = [...liveRuns];
    const pop = popRanks.get(horse.id) || 1;
    if (profile && Array.isArray(profile.pastRaces)) {
      let pIdx = 0;
      while (pastRaces.length < 3 && pIdx < profile.pastRaces.length) {
        const pr = profile.pastRaces[pIdx++];
        pastRaces.push({
          raceName: pr.raceName,
          rank: pr.rank,
          timeLabel: pr.timeLabel,
          marginLabel: pr.rank === 1 ? '勝' : pr.marginLabel,
          last3F: pr.last3F,
          isLive: false,
        });
      }
    }
    const usedTitles = new Set();
    const fieldSize = Math.max(4, safeHorses.length);
    while (pastRaces.length < 3) {
      let title = PAST_RACE_TITLES[Math.floor(rng() * PAST_RACE_TITLES.length)];
      let tries = 0;
      while (usedTitles.has(title) && tries < 6) {
        title = PAST_RACE_TITLES[Math.floor(rng() * PAST_RACE_TITLES.length)];
        tries++;
      }
      usedTitles.add(title);

      const expectedRank = 1 + (pop - 1) * 0.68;
      const rawRank = Math.round(expectedRank + (rng() - 0.45) * 4.2);
      const rank = Math.max(1, Math.min(fieldSize, rawRank));
      const baseTime = 92.3 + (rank - 1) * 0.22 + rng() * 0.65;
      const clampedTime = Math.max(92.3, Math.min(94.3, baseTime));
      const last3F = Math.round(Math.max(32.7, Math.min(35.8, 33.1 + (horse.style === 'oikomi' ? -0.35 : horse.style === 'nige' ? 0.45 : 0) + (rank - 1) * 0.18 + rng() * 1.1)) * 10) / 10;
      let marginLabel = '勝';
      if (rank === 2) marginLabel = rng() < 0.5 ? 'クビ' : '1/2馬身';
      else if (rank === 3) marginLabel = rng() < 0.5 ? '1/2馬身' : '0.2秒';
      else if (rank > 3) marginLabel = `${Math.min(0.9, (0.2 + (rank - 3) * 0.15 + rng() * 0.1)).toFixed(1)}秒`;

      pastRaces.push({
        raceName: title,
        rank,
        timeLabel: formatRaceTime(clampedTime),
        marginLabel,
        last3F,
        isLive: false,
      });
    }

    // Track record & best clock/3F (authentic career stats for known legends; live runs update bests)
    let courseRecord;
    let bestTimeSec;
    let best3FVal;
    if (profile) {
      courseRecord = profile.careerRecord;
      bestTimeSec = parseClockLabel(profile.bestTime);
      if (!Number.isFinite(bestTimeSec)) bestTimeSec = 92.5;
      best3FVal = Math.min(...pastRaces.map((r) => r.last3F), 34.0);
    } else {
      const w = pastRaces.filter((r) => r.rank === 1).length + (rng() < invOdds * 0.9 ? 1 : 0);
      const p = pastRaces.filter((r) => r.rank === 2).length + (rng() < 0.45 ? 1 : 0);
      const s = pastRaces.filter((r) => r.rank === 3).length + (rng() < 0.4 ? 1 : 0);
      const o = Math.max(0, 1 + Math.floor(rng() * 3) - (w > 2 ? 1 : 0));
      courseRecord = `芝1600 [${w}-${p}-${s}-${o}]`;
      bestTimeSec = 92.2 + rng() * 1.3;
      best3FVal = 32.6 + rng() * 1.8;
    }
    for (const r of pastRaces) {
      const rt = parseClockLabel(r.timeLabel);
      if (r.isLive && rt < bestTimeSec) bestTimeSec = rt;
      if (r.isLive && r.last3F < best3FVal) best3FVal = r.last3F;
    }

    return {
      horse,
      profile,
      popularity: pop,
      condition,
      training,
      pastRaces,
      courseRecord,
      bestTime: formatRaceTime(bestTimeSec),
      best3F: Math.round(best3FVal * 10) / 10,
      liveWinBonus,
      jitterTenkai: (rng() - 0.5) * 0.35,
      jitterAna: (rng() - 0.5) * 0.45,
      marks: { honshi: '', tenkai: '', ana: '' },
      comment: '',
    };
  });

  // C. 3 Newspaper tipster columns
  const paceFitScore = (style) => {
    if (paceForecast.code === 'slow' || paceForecast.code === 'mediumSlow') {
      return style === 'nige' ? 0.95 : style === 'senko' ? 0.72 : style === 'sashi' ? 0.15 : -0.15;
    }
    if (paceForecast.code === 'high') {
      return style === 'oikomi' ? 0.95 : style === 'sashi' ? 0.78 : style === 'senko' ? 0.1 : -0.25;
    }
    return style === 'senko' ? 0.65 : style === 'sashi' ? 0.62 : style === 'nige' ? 0.25 : 0.28;
  };

  const honshiMarks = assignColumnMarks(
    baseEntries.map((e) => ({
      id: e.horse.id,
      gate: e.horse.gate,
      score:
        (1 / e.horse.odds) * 3.2 +
        (e.profile ? (e.profile.rating - 90) * 0.04 : 0) +
        e.condition.score * 0.22 +
        e.training.score * 0.18 +
        e.liveWinBonus,
    })),
    safeHorses.length
  );

  const tenkaiMarks = assignColumnMarks(
    baseEntries.map((e) => ({
      id: e.horse.id,
      gate: e.horse.gate,
      score: (1 / e.horse.odds) * 1.8 + paceFitScore(e.horse.style) + e.condition.score * 0.15 + e.jitterTenkai,
    })),
    safeHorses.length
  );

  const anaMarks = assignColumnMarks(
    baseEntries.map((e) => {
      const valueBonus = e.horse.odds >= 2.4 ? Math.min(1.15, (e.horse.odds - 2.0) * 0.42) : -0.5;
      const closerBonus = e.horse.style === 'sashi' || e.horse.style === 'oikomi' ? 0.28 : 0;
      return {
        id: e.horse.id,
        gate: e.horse.gate,
        score: valueBonus + e.training.score * 0.45 + e.condition.score * 0.35 + closerBonus + e.jitterAna,
      };
    }),
    safeHorses.length
  );

  // D. Friendly spotlight comment per horse
  const entries = baseEntries.map((e) => {
    const marks = {
      honshi: honshiMarks.get(e.horse.id) || '',
      tenkai: tenkaiMarks.get(e.horse.id) || '',
      ana: anaMarks.get(e.horse.id) || '',
    };
    const prev = e.pastRaces[0];
    let comment = '展開ひとつでチャンス十分！';
    if (prev?.isLive && prev.rank === 1) {
      comment = `前走(${prev.raceName})を見事優勝！勢いそのままに連勝を狙う。`;
    } else if (e.profile?.comment) {
      comment = e.profile.comment;
    } else if (marks.honshi === '◎') {
      comment = e.condition.score >= 1
        ? '総合力トップクラス！仕上がりも抜群で軸にピッタリ。'
        : '安定感と実力はメンバー屈指。中心視したい一頭。';
    } else if (marks.tenkai === '◎') {
      comment = paceForecast.code === 'high'
        ? 'ペース速くなり差し脚全開！逆転候補の筆頭。'
        : '流れがバッチリ合いそう！しぶとく押し切り警戒。';
    } else if (marks.ana === '◎') {
      comment = e.training.grade === 'S' || e.training.grade === 'A+'
        ? '仕上がりの良さが光る一発候補！高配当に期待。'
        : '気配がぐんと上昇中。あっと驚かせる激走に注意！';
    } else if (e.condition.tone === 'hot') {
      comment = '絶好調ムードで元気いっぱい。一発あっても不思議なし。';
    } else if (e.training.grade === 'S') {
      comment = '抜群の仕上がり！力をフルに出せそう。';
    } else if (paceFitScore(e.horse.style) >= 0.65) {
      comment = `${RUNNING_STYLES[e.horse.style].label}タイプがこの展開にピタリ。上位争い期待！`;
    } else if (e.condition.tone === 'cool') {
      comment = '少しマイペースも、流れが向けばしっかり戦える。';
    } else if (prev && prev.rank <= 2) {
      comment = `近走安定して${prev.rank}着。ここも大きく崩れにくそう。`;
    }

    return {
      id: e.horse.id,
      gate: e.horse.gate,
      popularity: e.popularity,
      profile: e.profile
        ? { title: e.profile.title, g1Label: e.profile.g1Label, rating: e.profile.rating }
        : null,
      condition: e.condition,
      training: e.training,
      pastRaces: e.pastRaces,
      courseRecord: e.courseRecord,
      bestTime: e.bestTime,
      best3F: e.best3F,
      marks,
      comment,
    };
  });

  const entryById = new Map(entries.map((e) => [e.id, e]));
  const horseById = new Map(safeHorses.map((h) => [h.id, h]));

  const honshiTopId = entries.find((e) => e.marks.honshi === '◎')?.id;
  const honshiSecondId = entries.find((e) => e.marks.honshi === '○')?.id;
  const tenkaiTopId = entries.find((e) => e.marks.tenkai === '◎')?.id;
  const anaTopId = entries.find((e) => e.marks.ana === '◎')?.id;

  const honshiTop = horseById.get(honshiTopId) || safeHorses[0];
  const honshiSecond = horseById.get(honshiSecondId) || safeHorses[1] || honshiTop;
  const tenkaiTop = horseById.get(tenkaiTopId) || honshiTop;
  const anaTop = horseById.get(anaTopId) || honshiSecond;

  const headline = tenkaiTop.id !== honshiTop.id
    ? `【本紙見解】${honshiTop.name}中心も、展開向く${tenkaiTop.name}の逆転警戒！`
    : `【本紙見解】${honshiTop.name}と${honshiSecond.name}の一騎打ちムード！`;
  const subhead = `${paceForecast.note} ／ 穴党イチオシ：${anaTop.gate}番${anaTop.name}（${anaTop.odds.toFixed(1)}倍）`;

  return {
    roundNumber: safeRound,
    trackCondition: '東京芝1600m・良',
    headline,
    subhead,
    paceForecast,
    entries,
    entryById,
  };
}
