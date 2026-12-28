/**
 * お年玉ダービー - Main Application Controller
 */

import {
  BONUS_REAL_HORSES,
  COAT_COLORS,
  DEFAULT_RULES,
  PRESETS,
  RUNNING_STYLES,
  calculatePayout,
  clonePresetHorses,
  computeHostStats,
  computePickedWinProbability,
  computePopularityRanks,
  computeWinProbabilities,
  generateRaceSimulation,
  generateRacingPaper,
  getCoatColor,
  getRaceSnapshot,
  getRealHorseProfile,
  getRunningStyle,
  getWakuColor,
  sanitizeHorseName,
  sanitizeOdds,
  sanitizePickedWinBoost,
} from './engine.js?v=6';
import { createDefaultState, loadState, saveState } from './storage.js?v=6';
import { RaceAudio } from './audio.js';
import { RaceRenderer } from './renderer.js';

const yenFmt = new Intl.NumberFormat('ja-JP');
const formatYen = (amount) => `¥${yenFmt.format(Math.max(0, Math.round(Number(amount) || 0)))}`;

function roundingLabel(mode) {
  switch (mode) {
    case 'round100':
      return '100円四捨五入';
    case 'exact':
      return '1円単位';
    case 'ceil100':
    default:
      return '100円切上';
  }
}

// Install Safari / older-browser fallback for <dialog closedby="any">
function installDialogLightDismissFallback() {
  if ('closedBy' in HTMLDialogElement.prototype) return;
  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e, dialog)) {
        dialog.close();
      }
    });
  }
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

class OtoshidamaApp {
  constructor() {
    this.state = loadState();
    this.pickedHorseId = this.state.horses[0]?.id || null;
    this.currentBetAmount = this.state.rules.defaultBet;
    this.challengerName = '';

    // Race playback state
    this.racePhase = 'pre'; // 'pre' | 'fanfare' | 'racing' | 'finished'
    this.sim = null;
    this.simTime = 0;
    this.speedMultiplier = 1;
    this.isPaused = false;
    this.rafId = null;
    this.lastFrameMs = 0;
    this.stretchCuePlayed = false;
    this.shutterPlayed = false;
    this.lastStretchLeaderId = null;
    this.leadSwapCueCount = 0;
    this.photoFreezeUntilMs = 0;
    this.photoFreezeTriggered = false;
    this.photoFreezeSnap = null;
    this.fanfareTimerId = null;
    this.resultTimerId = null;
    this.lastResultRecord = null;
    this.lastRenderedCommentary = '';
    this.paperViewMode = 'newspaper'; // 'newspaper' | 'compact'
    this.userMarks = new Map();
    this.sessionFormById = {};

    // Settings editor draft state
    this.draftHorses = [];
    this.draftRules = { ...this.state.rules };

    this.audio = new RaceAudio(this.state.soundEnabled);
    this.cacheDom();
    this.renderer = new RaceRenderer(this.dom.canvas);

    this.bindEvents();
    installDialogLightDismissFallback();
    this.renderAll();
  }

  cacheDom() {
    this.dom = {
      roundBadge: document.getElementById('round-badge'),
      soundToggleBtn: document.getElementById('sound-toggle-btn'),
      soundIcon: document.getElementById('sound-icon'),
      soundLabel: document.getElementById('sound-label'),
      openSettingsBtn: document.getElementById('open-settings-btn'),

      raceStatusTag: document.getElementById('race-status-tag'),
      distanceReadout: document.getElementById('distance-readout'),
      minimap: document.getElementById('minimap'),
      commentaryBar: document.querySelector('.commentary-bar'),
      commentaryLabel: document.querySelector('.commentary-label'),
      commentaryText: document.getElementById('commentary-text'),
      canvasShell: document.querySelector('.canvas-shell'),
      canvas: document.getElementById('race-canvas'),
      raceControls: document.getElementById('race-controls'),
      pauseBtn: document.getElementById('pause-btn'),
      skipToResultBtn: document.getElementById('skip-to-result-btn'),
      speedBtns: [...document.querySelectorAll('.speed-btn')],

      runnerCountNote: document.getElementById('runner-count-note'),
      paperBriefing: document.getElementById('paper-briefing'),
      paperModeBtns: [...document.querySelectorAll('.paper-mode-btn')],
      horseList: document.getElementById('horse-list'),

      lockIndicator: document.getElementById('lock-indicator'),
      challengerInput: document.getElementById('challenger-input'),
      betLockedDisplay: document.getElementById('bet-locked-display'),
      betEditableWrap: document.getElementById('bet-editable-wrap'),
      betChips: [...document.querySelectorAll('.bet-chip')],
      betAmountInput: document.getElementById('bet-amount-input'),
      betError: document.getElementById('bet-error'),
      betRuleHint: document.getElementById('bet-rule-hint'),
      resultPhotoBadge: document.getElementById('result-photo-badge'),

      ticketRound: document.getElementById('ticket-round'),
      ticketGate: document.getElementById('ticket-gate'),
      ticketHorseName: document.getElementById('ticket-horse-name'),
      ticketHorseOdds: document.getElementById('ticket-horse-odds'),
      ticketBet: document.getElementById('ticket-bet'),
      ticketWinAmount: document.getElementById('ticket-win-amount'),
      ticketCapNote: document.getElementById('ticket-cap-note'),
      ticketConsolation: document.getElementById('ticket-consolation'),
      ticketRounding: document.getElementById('ticket-rounding'),
      startRaceBtn: document.getElementById('start-race-btn'),

      arrivalSection: document.getElementById('arrival-section'),
      arrivalRoundMeta: document.getElementById('arrival-round-meta'),
      arrivalTbody: document.getElementById('arrival-tbody'),

      historySummary: document.getElementById('history-summary'),
      openClearHistoryBtn: document.getElementById('open-clear-history-btn'),
      historyEmpty: document.getElementById('history-empty'),
      historyTableWrap: document.getElementById('history-table-wrap'),
      historyTbody: document.getElementById('history-tbody'),

      settingsDialog: document.getElementById('settings-dialog'),
      settingsForm: document.getElementById('settings-form'),
      settingsCloseX: document.getElementById('settings-close-x'),
      settingsCancelBtn: document.getElementById('settings-cancel-btn'),
      presetButtons: document.getElementById('preset-buttons'),
      editorRows: document.getElementById('editor-rows'),
      addHorseBtn: document.getElementById('add-horse-btn'),
      editorCountHint: document.getElementById('editor-count-hint'),
      settingsError: document.getElementById('settings-error'),
      ruleDefaultBet: document.getElementById('rule-default-bet'),
      ruleConsolation: document.getElementById('rule-consolation'),
      ruleMaxPayout: document.getElementById('rule-max-payout'),
      ruleRounding: document.getElementById('rule-rounding'),
      rulePickedBoost: document.getElementById('rule-picked-boost'),
      ruleLockBet: document.getElementById('rule-lock-bet'),
      evAvg: document.getElementById('ev-avg'),
      evMin: document.getElementById('ev-min'),
      evMax: document.getElementById('ev-max'),
      evSubnote: document.getElementById('ev-subnote'),
      resetDefaultsBtn: document.getElementById('reset-defaults-btn'),

      resultDialog: document.getElementById('result-dialog'),
      pochiCard: document.getElementById('pochi-card'),
      resultStamp: document.getElementById('result-stamp'),
      resultTitle: document.getElementById('result-title'),
      resultSubtitle: document.getElementById('result-subtitle'),
      resultAmount: document.getElementById('result-amount'),
      resultBreakdown: document.getElementById('result-breakdown'),
      resultPodium: document.getElementById('result-podium'),
      resultTbody: document.getElementById('result-tbody'),

      confirmClearDialog: document.getElementById('confirm-clear-dialog'),
    };
  }

  bindEvents() {
    this.dom.soundToggleBtn.addEventListener('click', () => {
      this.state.soundEnabled = !this.state.soundEnabled;
      this.audio.setEnabled(this.state.soundEnabled);
      if (this.state.soundEnabled) this.audio.ensureContext();
      saveState(this.state);
      this.renderHeader();
    });

    this.dom.openSettingsBtn.addEventListener('click', () => this.openSettingsModal());

    this.dom.challengerInput.addEventListener('input', (e) => {
      this.challengerName = e.target.value;
    });
    this.dom.challengerInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        e.target.blur();
      }
    });

    for (const chip of this.dom.betChips) {
      chip.addEventListener('click', () => {
        if (this.state.rules.lockBet || this.isRaceBusy()) return;
        this.currentBetAmount = Number(chip.dataset.bet) || 1000;
        this.dom.betAmountInput.value = String(this.currentBetAmount);
        this.clearBetError();
        this.renderBettingControls();
        this.renderHorseList();
        this.renderTicketPreview();
      });
    }

    this.dom.betAmountInput.addEventListener('input', () => {
      this.clearBetError();
      const val = Number(this.dom.betAmountInput.value);
      if (Number.isFinite(val) && val >= 100) {
        this.currentBetAmount = Math.round(val);
        this.renderBettingControls({ skipInputSync: true });
        this.renderHorseList();
        this.renderTicketPreview();
      }
    });

    this.dom.betAmountInput.addEventListener('blur', () => {
      this.validateBetAmount();
    });

    this.dom.startRaceBtn.addEventListener('click', () => this.startRace());

    // Playback controls
    for (const btn of this.dom.speedBtns) {
      btn.addEventListener('click', () => {
        this.speedMultiplier = Number(btn.dataset.speed) || 1;
        this.renderSpeedButtons();
      });
    }

    this.dom.pauseBtn.addEventListener('click', () => {
      if (this.racePhase !== 'racing') return;
      this.isPaused = !this.isPaused;
      this.dom.pauseBtn.textContent = this.isPaused ? '再開' : '一時停止';
      if (!this.isPaused) {
        this.lastFrameMs = performance.now();
        this.loopFrame(this.lastFrameMs);
      }
    });

    this.dom.skipToResultBtn.addEventListener('click', () => {
      this.finishRaceImmediately();
    });

    // Settings dialog events
    this.dom.settingsCloseX.addEventListener('click', () => this.dom.settingsDialog.close());
    this.dom.settingsCancelBtn.addEventListener('click', () => this.dom.settingsDialog.close());
    this.dom.settingsDialog.addEventListener('close', () => {
      this.dom.settingsDialog.returnValue = '';
    });

    this.dom.addHorseBtn.addEventListener('click', () => this.addDraftHorse());
    this.dom.resetDefaultsBtn.addEventListener('click', () => {
      this.draftHorses = clonePresetHorses('newyear');
      this.draftRules = { ...DEFAULT_RULES };
      this.syncRuleInputsFromDraft();
      this.renderEditorRows();
      this.renderEvSummary();
      this.clearSettingsError();
    });

    const onRuleChange = () => {
      this.draftRules = {
        defaultBet: Math.max(100, Math.min(100000, Math.round(Number(this.dom.ruleDefaultBet.value) || 1000))),
        consolationPrize: Math.max(0, Math.min(100000, Math.round(Number(this.dom.ruleConsolation.value) || 0))),
        maxPayout: Math.max(0, Math.min(500000, Math.round(Number(this.dom.ruleMaxPayout.value) || 0))),
        roundingMode: this.dom.ruleRounding.value || 'ceil100',
        pickedWinBoost: sanitizePickedWinBoost(this.dom.rulePickedBoost.value),
        lockBet: Boolean(this.dom.ruleLockBet.checked),
      };
      this.updateEditorProbabilities();
      this.renderEvSummary();
    };

    for (const input of [
      this.dom.ruleDefaultBet,
      this.dom.ruleConsolation,
      this.dom.ruleMaxPayout,
      this.dom.ruleRounding,
      this.dom.rulePickedBoost,
      this.dom.ruleLockBet,
    ]) {
      input.addEventListener('input', onRuleChange);
      input.addEventListener('change', onRuleChange);
    }

    this.dom.settingsForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveSettingsFromDraft();
    });

    // Result dialog events
    this.dom.resultDialog.addEventListener('close', () => {
      const action = this.dom.resultDialog.returnValue;
      this.dom.resultDialog.returnValue = '';
      if (action === 'rematch') {
        this.prepareNextRound({ incrementRound: true });
        this.startRace();
      } else if (action === 'next') {
        this.prepareNextRound({ incrementRound: true });
      } else {
        // Dismissed via Esc or backdrop click — keep arrival board visible and allow next race
        this.prepareNextRound({ incrementRound: true, preserveArrival: true });
      }
    });

    // History clear confirmation modal
    this.dom.openClearHistoryBtn.addEventListener('click', () => {
      this.dom.confirmClearDialog.showModal();
    });

    this.dom.confirmClearDialog.addEventListener('close', () => {
      const action = this.dom.confirmClearDialog.returnValue;
      this.dom.confirmClearDialog.returnValue = '';
      if (action === 'confirm') {
        this.state.history = [];
        this.state.roundNumber = 1;
        this.sessionFormById = {};
        this.userMarks.clear();
        this.dom.arrivalSection.hidden = true;
        saveState(this.state);
        this.renderHeader();
        this.renderHorseList();
        this.renderTicketPreview();
        this.renderHistory();
      }
    });

    for (const btn of this.dom.paperModeBtns) {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.mode === 'compact' ? 'compact' : 'newspaper';
        this.paperViewMode = mode;
        for (const b of this.dom.paperModeBtns) {
          b.classList.toggle('is-active', b.dataset.mode === mode);
        }
        this.renderHorseList();
      });
    }
  }

  isRaceBusy() {
    return this.racePhase === 'fanfare' || this.racePhase === 'racing';
  }

  ensureValidPickedHorse() {
    if (!this.state.horses.some((h) => h.id === this.pickedHorseId)) {
      this.pickedHorseId = this.state.horses[0]?.id || null;
    }
  }

  getPickedHorse() {
    this.ensureValidPickedHorse();
    return this.state.horses.find((h) => h.id === this.pickedHorseId) || this.state.horses[0];
  }

  clearBetError() {
    this.dom.betError.hidden = true;
    this.dom.betError.textContent = '';
    this.dom.betAmountInput.setAttribute('aria-invalid', 'false');
    this.dom.betAmountInput.setCustomValidity('');
  }

  validateBetAmount() {
    if (this.state.rules.lockBet) {
      this.currentBetAmount = this.state.rules.defaultBet;
      this.clearBetError();
      return true;
    }
    const raw = this.dom.betAmountInput.value.trim();
    const num = Number(raw);
    if (!raw || !Number.isFinite(num) || num < 100 || num > 100000) {
      this.dom.betError.textContent = '掛け金は100円〜100,000円の範囲で入力してください。';
      this.dom.betError.hidden = false;
      this.dom.betAmountInput.setAttribute('aria-invalid', 'true');
      return false;
    }
    this.currentBetAmount = Math.round(num);
    this.clearBetError();
    return true;
  }

  renderAll() {
    this.ensureValidPickedHorse();
    this.renderHeader();
    this.renderHorseList();
    this.renderBettingControls();
    this.renderTicketPreview();
    this.renderMinimap(null);
    this.renderHistory();
    this.renderSpeedButtons();

    if (this.racePhase === 'pre') {
      this.renderer.renderPreRace(this.state.horses, this.pickedHorseId);
      this.updateStageStatus('pre', 1600, 'お好みの馬を選んで、お年玉単勝勝負！');
    }
  }

  renderHeader() {
    this.dom.roundBadge.textContent = `第${this.state.roundNumber}R`;
    this.dom.soundIcon.textContent = this.state.soundEnabled ? '🔊' : '🔇';
    this.dom.soundLabel.textContent = this.state.soundEnabled ? '音 ON' : '音 OFF';
    this.dom.soundToggleBtn.setAttribute(
      'aria-label',
      this.state.soundEnabled ? 'サウンドをオフにする' : 'サウンドをオンにする'
    );
  }

  renderPaperBriefing(paper) {
    if (!this.dom.paperBriefing) return;
    const isNewspaper = this.paperViewMode === 'newspaper';
    this.dom.paperBriefing.hidden = !isNewspaper;
    if (!isNewspaper) return;

    this.dom.paperBriefing.replaceChildren();

    const top = el('div', 'paper-briefing-top');
    top.appendChild(el('span', 'paper-edition-tag', `新春特別号・第${paper.roundNumber}R`));
    const pacePill = el('span', `paper-pace-pill is-${paper.paceForecast.code}`, paper.paceForecast.label);
    top.appendChild(pacePill);
    this.dom.paperBriefing.appendChild(top);

    this.dom.paperBriefing.appendChild(el('p', 'paper-headline', paper.headline));
    if (paper.subhead) {
      this.dom.paperBriefing.appendChild(el('p', 'paper-subhead', paper.subhead));
    }
    this.dom.paperBriefing.appendChild(
      el('p', 'paper-legend', '見方：◎大本命 ○対抗 ▲単穴 △注目 ／ 馬をタップして本命を選ぼう')
    );

    const formation = el('div', 'pace-formation');
    formation.setAttribute('aria-label', '展開予想隊列');
    for (const grp of paper.paceForecast.groups) {
      const col = el('div', 'pace-col');
      col.appendChild(el('span', 'pace-col-label', grp.label));
      const chips = el('div', 'pace-chips');
      if (grp.horses.length === 0) {
        chips.appendChild(el('span', 'pace-empty', '—'));
      } else {
        for (const gh of grp.horses) {
          const waku = getWakuColor(gh.gate);
          const chip = el('span', 'pace-chip', String(gh.gate));
          chip.style.backgroundColor = waku.bg;
          chip.style.color = waku.text;
          chip.style.borderColor = waku.border === '#FFFFFF' ? '#6B7280' : waku.border;
          chip.title = `${gh.gate}番 ${gh.name}`;
          chips.appendChild(chip);
        }
      }
      col.appendChild(chips);
      formation.appendChild(col);
    }
    this.dom.paperBriefing.appendChild(formation);
  }

  markClassName(sym) {
    if (sym === '◎') return 'mark-honmei';
    if (sym === '○') return 'mark-taiko';
    if (sym === '▲') return 'mark-ana';
    if (sym === '△') return 'mark-renka';
    return 'mark-none';
  }

  renderHorseList() {
    const horses = this.state.horses;
    const ranks = computePopularityRanks(horses);
    const bet = this.state.rules.lockBet ? this.state.rules.defaultBet : this.currentBetAmount;
    const busy = this.isRaceBusy();
    const isNewspaper = this.paperViewMode === 'newspaper';
    const paper = generateRacingPaper(horses, {
      roundNumber: this.state.roundNumber,
      recentFormById: this.sessionFormById,
    });

    this.dom.runnerCountNote.textContent = `${horses.length}頭立て・${paper.trackCondition}`;
    this.renderPaperBriefing(paper);
    this.dom.horseList.replaceChildren();

    const markCycle = ['', '○', '▲', '△', '×'];

    for (const horse of horses) {
      const entry = paper.entryById.get(horse.id);
      const waku = getWakuColor(horse.gate);
      const style = getRunningStyle(horse.style);
      const coat = getCoatColor(horse.coat);
      const pop = ranks.get(horse.id) || 1;
      const isPicked = horse.id === this.pickedHorseId;
      const winEst = calculatePayout({
        betAmount: bet,
        odds: horse.odds,
        won: true,
        consolationPrize: this.state.rules.consolationPrize,
        maxPayout: this.state.rules.maxPayout,
        roundingMode: this.state.rules.roundingMode,
      });

      // Outer row container (div so sibling red-pen <button> is never nested inside <label>)
      const row = el('div', isNewspaper ? 'horse-row' : 'horse-row is-compact');

      const label = el('label', 'horse-pick-label');
      label.setAttribute('for', `pick-${horse.id}`);

      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'pickedHorse';
      radio.id = `pick-${horse.id}`;
      radio.value = horse.id;
      radio.className = 'visually-hidden';
      radio.checked = isPicked;
      radio.disabled = busy;
      radio.addEventListener('change', () => {
        if (radio.checked) {
          this.pickedHorseId = horse.id;
          this.renderHorseList();
          this.renderTicketPreview();
          this.renderMinimap(null);
          if (this.racePhase === 'pre') {
            this.renderer.renderPreRace(this.state.horses, this.pickedHorseId);
          }
        }
      });

      const topGrid = el('div', 'horse-top-grid');

      const badge = el('span', 'waku-badge', String(horse.gate));
      badge.style.backgroundColor = waku.bg;
      badge.style.color = waku.text;
      badge.style.borderColor = waku.border;

      const main = el('div', 'horse-main');
      const nameLine = el('div', 'horse-name-line');
      if (!isNewspaper && entry?.marks?.honshi) {
        nameLine.appendChild(
          el('span', `mark-sym ${this.markClassName(entry.marks.honshi)}`, entry.marks.honshi)
        );
      }
      nameLine.appendChild(el('span', 'horse-name', horse.name));
      if (isNewspaper && entry?.profile?.title) {
        nameLine.appendChild(el('span', 'horse-epithet', entry.profile.title));
      }
      if (isPicked) {
        nameLine.appendChild(el('span', 'pick-star', '★ 本命'));
      }

      const metaLine = el('div', 'horse-meta-line');
      metaLine.appendChild(el('span', 'style-pill', style.label));
      if (entry?.profile?.g1Label) {
        metaLine.appendChild(el('span', 'g1-pill', entry.profile.g1Label));
      }
      if (isNewspaper && entry?.condition) {
        metaLine.appendChild(el('span', `cond-pill is-${entry.condition.tone}`, entry.condition.label));
      }
      const coatSpan = el('span', '');
      const swatch = el('span', 'coat-swatch');
      swatch.style.backgroundColor = coat.body;
      coatSpan.appendChild(swatch);
      coatSpan.append(` ${coat.label}`);
      metaLine.appendChild(coatSpan);
      metaLine.appendChild(el('span', '', `${pop}番人気`));

      main.appendChild(nameLine);
      main.appendChild(metaLine);

      const oddsCol = el('div', 'horse-odds-col');
      const oddsEl = el('span', 'horse-odds');
      oddsEl.append(horse.odds.toFixed(1));
      oddsEl.appendChild(el('small', '', ' 倍'));
      oddsCol.appendChild(oddsEl);
      oddsCol.appendChild(
        el(
          'span',
          'horse-payout-est',
          winEst.capped ? `的中 ${formatYen(winEst.amount)}（上限）` : `的中 ${formatYen(winEst.amount)}`
        )
      );

      topGrid.append(badge, main, oddsCol);
      label.append(radio, topGrid);

      if (isNewspaper && entry) {
        // 3 Tipster Columns + Training Grade
        const marksBar = el('div', 'paper-marks-bar');
        const marksGroup = el('div', 'paper-marks-group');
        const tipsters = [
          { label: '本紙', sym: entry.marks.honshi },
          { label: '展開', sym: entry.marks.tenkai },
          { label: '穴党', sym: entry.marks.ana },
        ];
        for (const tp of tipsters) {
          const chip = el('span', 'tipster-chip');
          chip.append(tp.label);
          chip.appendChild(el('span', `mark-sym ${this.markClassName(tp.sym)}`, tp.sym || '−'));
          marksGroup.appendChild(chip);
        }
        marksBar.appendChild(marksGroup);

        const trWrap = el('div', 'training-wrap');
        const gradeCls = entry.training.grade === 'S'
          ? 'grade-s'
          : entry.training.grade.startsWith('A')
            ? 'grade-a'
            : 'grade-b';
        trWrap.appendChild(el('span', `training-grade ${gradeCls}`, `調教 ${entry.training.grade}`));
        trWrap.appendChild(el('span', 'training-note', entry.training.note));
        marksBar.appendChild(trWrap);
        label.appendChild(marksBar);

        // Past 3 Races 馬柱
        const formGrid = el('div', 'paper-form-grid');
        entry.pastRaces.forEach((run, rIdx) => {
          const cell = el('div', run.isLive ? 'form-cell is-live' : 'form-cell');
          const head = el('div', 'form-cell-head');
          const fallbackLabel = rIdx === 0 ? '前走' : `${rIdx + 1}走前`;
          head.appendChild(el('span', 'form-race-name', run.raceName || fallbackLabel));
          if (run.isLive) {
            head.appendChild(el('span', 'form-live-tag', '実走'));
          }
          const mid = el('div', 'form-cell-mid');
          const rankCls = run.rank <= 3 ? `rank-${run.rank}` : '';
          mid.appendChild(el('span', `form-rank ${rankCls}`, `${run.rank}着`));
          mid.appendChild(el('span', 'form-margin', run.marginLabel));
          const foot = el('div', 'form-cell-foot', `${run.timeLabel} (${run.last3F.toFixed(1)})`);
          cell.append(head, mid, foot);
          formGrid.appendChild(cell);
        });
        label.appendChild(formGrid);

        // Friendly Comment & Career Record
        const commentLine = el('div', 'paper-comment-line');
        commentLine.appendChild(el('span', 'paper-comment-text', `注目：${entry.comment}`));
        commentLine.appendChild(el('span', 'paper-record-tag', `${entry.courseRecord} / 持時計 ${entry.bestTime}`));
        label.appendChild(commentLine);
      }

      row.appendChild(label);

      // Sibling Red-Pen Mark Button (outside <label> for valid accessibility)
      const markCol = el('div', 'user-mark-col');
      const userMark = this.userMarks.get(horse.id) || '';
      const markBtn = el('button', 'user-mark-btn', isPicked ? '◎' : (userMark || '印'));
      markBtn.type = 'button';
      markBtn.disabled = busy;
      if (isPicked) {
        markBtn.classList.add('is-picked-stamp');
        markBtn.title = '現在の本命（◎）';
        markBtn.setAttribute('aria-label', `${horse.name}は本命選択中`);
      } else {
        if (userMark) markBtn.classList.add('has-mark');
        markBtn.title = '赤ペン予想印メモ（タップで切替）';
        markBtn.setAttribute(
          'aria-label',
          userMark
            ? `${horse.name}の予想印メモ：${userMark}（タップで変更）`
            : `${horse.name}に予想印メモを付ける`
        );
      }
      markBtn.addEventListener('click', () => {
        if (busy || horse.id === this.pickedHorseId) return;
        const cur = this.userMarks.get(horse.id) || '';
        const nextIdx = (markCycle.indexOf(cur) + 1) % markCycle.length;
        const nextMark = markCycle[nextIdx];
        if (nextMark) this.userMarks.set(horse.id, nextMark);
        else this.userMarks.delete(horse.id);
        this.renderHorseList();
      });
      markCol.appendChild(markBtn);
      row.appendChild(markCol);

      this.dom.horseList.appendChild(row);
    }
  }

  renderBettingControls({ skipInputSync = false } = {}) {
    const locked = this.state.rules.lockBet;
    const busy = this.isRaceBusy();
    const activeBet = locked ? this.state.rules.defaultBet : this.currentBetAmount;

    this.dom.lockIndicator.hidden = !locked;
    this.dom.lockIndicator.textContent = activeBet === 1000 ? '千円固定' : '金額固定';
    this.dom.betLockedDisplay.hidden = !locked;
    this.dom.betEditableWrap.hidden = locked;
    const lockedAmt = this.dom.betLockedDisplay.querySelector('.bet-locked-amount');
    if (lockedAmt) lockedAmt.textContent = formatYen(activeBet);

    this.dom.betAmountInput.disabled = locked || busy;
    if (!skipInputSync) {
      this.dom.betAmountInput.value = String(activeBet);
    }

    for (const chip of this.dom.betChips) {
      const chipVal = Number(chip.dataset.bet);
      chip.disabled = locked || busy;
      chip.classList.toggle('is-active', chipVal === activeBet);
    }

    const parts = [];
    if (this.state.rules.consolationPrize > 0) {
      parts.push(`はずれ保証 ${formatYen(this.state.rules.consolationPrize)}`);
    } else {
      parts.push('はずれ保証なし');
    }
    if (this.state.rules.maxPayout > 0) {
      parts.push(`上限 ${formatYen(this.state.rules.maxPayout)}`);
    }
    parts.push(roundingLabel(this.state.rules.roundingMode));
    this.dom.betRuleHint.textContent = `ルール：${parts.join(' ／ ')}`;

    this.dom.challengerInput.disabled = busy;
    this.dom.startRaceBtn.disabled = busy;
    this.dom.openSettingsBtn.disabled = busy;
    this.dom.startRaceBtn.textContent = busy ? 'レース進行中…' : '単勝で勝負！レース発走';
  }

  renderTicketPreview() {
    const horse = this.getPickedHorse();
    if (!horse) return;
    const ranks = computePopularityRanks(this.state.horses);
    const waku = getWakuColor(horse.gate);
    const bet = this.state.rules.lockBet ? this.state.rules.defaultBet : this.currentBetAmount;
    const est = calculatePayout({
      betAmount: bet,
      odds: horse.odds,
      won: true,
      consolationPrize: this.state.rules.consolationPrize,
      maxPayout: this.state.rules.maxPayout,
      roundingMode: this.state.rules.roundingMode,
    });

    this.dom.ticketRound.textContent = `第${this.state.roundNumber}R`;
    this.dom.ticketGate.textContent = String(horse.gate);
    this.dom.ticketGate.style.backgroundColor = waku.bg;
    this.dom.ticketGate.style.color = waku.text;
    this.dom.ticketGate.style.borderColor = waku.border;
    this.dom.ticketHorseName.textContent = horse.name;
    this.dom.ticketHorseOdds.textContent = `${horse.odds.toFixed(1)}倍（${ranks.get(horse.id) || 1}番人気）`;
    this.dom.ticketBet.textContent = formatYen(bet);
    this.dom.ticketWinAmount.textContent = formatYen(est.amount);
    this.dom.ticketCapNote.hidden = !est.capped;
    if (est.capped) {
      this.dom.ticketCapNote.textContent = `※上限額（${formatYen(this.state.rules.maxPayout)}）が適用されます`;
    }
    this.dom.ticketConsolation.textContent = formatYen(this.state.rules.consolationPrize);
    this.dom.ticketRounding.textContent = roundingLabel(this.state.rules.roundingMode);
  }

  renderMinimap(snapshot) {
    const states = snapshot ? snapshot.states : this.state.horses.map((h) => ({ ...h, progress: 0 }));
    if (this.dom.minimap.children.length !== states.length) {
      this.dom.minimap.replaceChildren();
      for (const s of states) {
        const waku = getWakuColor(s.gate);
        const dot = el('span', 'minimap-dot', String(s.gate));
        dot.dataset.id = s.id;
        dot.style.backgroundColor = waku.bg;
        dot.style.color = waku.text;
        dot.style.borderColor = waku.border === '#FFFFFF' ? '#1C1E21' : waku.border;
        this.dom.minimap.appendChild(dot);
      }
    }

    for (let i = 0; i < states.length; i++) {
      const s = states[i];
      const dot = this.dom.minimap.children[i];
      if (!dot) continue;
      const pct = Math.max(0, Math.min(1, s.progress));
      const leftPct = 4 + pct * 91;
      dot.style.left = `${leftPct}%`;
      dot.classList.toggle('is-picked', s.id === this.pickedHorseId);
    }
  }

  renderSpeedButtons() {
    for (const btn of this.dom.speedBtns) {
      const spd = Number(btn.dataset.speed);
      btn.classList.toggle('is-active', Math.abs(spd - this.speedMultiplier) < 0.05);
    }
  }

  updateStageStatus(phase, remainingMeters, commentary) {
    const tag = this.dom.raceStatusTag;
    tag.className = 'status-tag';
    if (phase === 'fanfare') {
      tag.classList.add('status-racing');
      tag.textContent = 'ファンファーレ';
    } else if (phase === 'racing') {
      tag.classList.add('status-racing');
      tag.textContent = 'レース中';
    } else if (phase === 'finished') {
      tag.classList.add('status-finished');
      tag.textContent = 'ゴール確定';
    } else {
      tag.classList.add('status-pre');
      tag.textContent = 'ゲート待機';
    }

    this.dom.distanceReadout.replaceChildren();
    if (remainingMeters <= 0 && phase === 'finished') {
      this.dom.distanceReadout.appendChild(el('strong', '', 'GOAL'));
    } else {
      this.dom.distanceReadout.append('残り ');
      this.dom.distanceReadout.appendChild(el('strong', '', String(Math.max(0, Math.round(remainingMeters)))));
      this.dom.distanceReadout.append('m');
    }

    if (commentary && commentary !== this.lastRenderedCommentary) {
      this.lastRenderedCommentary = commentary;
      this.dom.commentaryText.textContent = commentary;
    }
  }

  setClimaxUi(active) {
    if (this.dom.commentaryBar) {
      this.dom.commentaryBar.classList.toggle('is-climax', active);
    }
    if (this.dom.canvasShell) {
      this.dom.canvasShell.classList.toggle('is-climax', active);
    }
    if (this.dom.commentaryLabel) {
      this.dom.commentaryLabel.textContent = active ? '白熱' : '実況';
    }
  }

  /* ---------- Race Execution ---------- */
  startRace() {
    if (this.isRaceBusy()) return;
    if (!this.validateBetAmount()) {
      this.dom.betAmountInput.focus();
      return;
    }

    const picked = this.getPickedHorse();
    if (!picked) return;

    // Initialize Web Audio inside user gesture
    this.audio.ensureContext();
    this.clearTimers();

    this.sim = generateRaceSimulation(this.state.horses, picked.id, Math.random, {
      pickedWinBoost: this.state.rules.pickedWinBoost,
    });
    this.simTime = 0;
    this.isPaused = false;
    this.stretchCuePlayed = false;
    this.shutterPlayed = false;
    this.lastStretchLeaderId = null;
    this.leadSwapCueCount = 0;
    this.photoFreezeUntilMs = 0;
    this.photoFreezeTriggered = false;
    this.photoFreezeSnap = null;
    this.lastRenderedCommentary = '';
    this.setClimaxUi(false);
    this.dom.pauseBtn.textContent = '一時停止';
    this.dom.pauseBtn.disabled = false;
    this.dom.skipToResultBtn.disabled = false;
    this.dom.raceControls.hidden = false;

    this.racePhase = 'fanfare';
    this.renderBettingControls();
    this.renderHorseList();
    this.renderer.renderPreRace(this.state.horses, this.pickedHorseId);
    this.updateStageStatus('fanfare', 1600, `第${this.state.roundNumber}R お年玉ダービー、ファンファーレ！`);

    // Smooth scroll full race stage (status, minimap, commentary + canvas) into view
    this.dom.canvas.closest('.race-stage')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

    this.audio.playFanfare();
    const fanfareMs = this.state.soundEnabled ? 1350 : 520;
    this.fanfareTimerId = window.setTimeout(() => {
      this.beginRacingLoop();
    }, fanfareMs);
  }

  beginRacingLoop() {
    this.racePhase = 'racing';
    this.audio.playGateOpen();
    this.lastFrameMs = performance.now();
    this.loopFrame(this.lastFrameMs);
  }

  loopFrame(nowMs) {
    if (this.racePhase !== 'racing' || this.isPaused || !this.sim) return;

    const reduced = this.renderer.isReducedMotion();

    // Brief slit-camera photo-finish freeze on wire crossing
    if (this.photoFreezeUntilMs > 0) {
      if (nowMs < this.photoFreezeUntilMs && this.photoFreezeSnap) {
        const elapsed = nowMs - (this.photoFreezeUntilMs - 240);
        const photoFreezeProgress = Math.max(0, Math.min(1, elapsed / 240));
        this.renderer.renderSnapshot(this.sim, this.photoFreezeSnap, { photoFreezeProgress });
        this.lastFrameMs = nowMs;
        this.rafId = window.requestAnimationFrame((t) => this.loopFrame(t));
        return;
      }
      this.photoFreezeUntilMs = 0;
      this.photoFreezeSnap = null;
      this.lastFrameMs = nowMs;
    }

    const dtSec = Math.min(0.05, Math.max(0, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    const prevSnap = getRaceSnapshot(this.sim, this.simTime);
    let effectiveSpeed = this.speedMultiplier;
    if (!reduced && this.speedMultiplier <= 1.5 && !prevSnap.winnerCrossed) {
      if (this.sim.isPhotoFinish && prevSnap.leaderProgress >= 0.958) {
        effectiveSpeed = Math.min(this.speedMultiplier, 0.30);
      } else if (prevSnap.duelIntensity >= 0.55 && prevSnap.leaderProgress >= 0.970) {
        effectiveSpeed = Math.min(this.speedMultiplier, 0.58);
      }
    }

    this.simTime = Math.min(this.sim.totalDuration, this.simTime + dtSec * effectiveSpeed);

    const snapshot = getRaceSnapshot(this.sim, this.simTime);
    this.renderer.renderSnapshot(this.sim, snapshot);
    this.renderMinimap(snapshot);
    this.updateStageStatus('racing', snapshot.remainingMeters, snapshot.commentary);
    this.setClimaxUi(snapshot.phase === 'racing' && snapshot.duelIntensity >= 0.42);

    if (snapshot.remainingMeters > 0) {
      const hoofFactor = effectiveSpeed * (snapshot.remainingMeters < 400 ? 1.25 : 1);
      this.audio.playHoofBeat(hoofFactor, snapshot.duelIntensity >= 0.5);
    }
    if (!this.stretchCuePlayed && snapshot.remainingMeters <= 320 && snapshot.remainingMeters > 0) {
      this.stretchCuePlayed = true;
      this.audio.playStretchCue();
      this.audio.playCrowdSwell();
    }

    // Detect dramatic stretch lead swaps & trigger surge audio cue (up to 3 times)
    if (snapshot.phase === 'racing' && snapshot.leaderProgress >= 0.68 && !snapshot.winnerCrossed && snapshot.rankings.length > 0) {
      const curLeaderId = snapshot.rankings[0].id;
      if (this.lastStretchLeaderId && curLeaderId !== this.lastStretchLeaderId && this.leadSwapCueCount < 3) {
        this.leadSwapCueCount += 1;
        this.audio.playDuelSurge();
      }
      this.lastStretchLeaderId = curLeaderId;
    }

    if (!this.shutterPlayed && this.sim.isPhotoFinish && snapshot.winnerCrossed) {
      this.shutterPlayed = true;
      this.audio.playPhotoShutter();
      if (!this.photoFreezeTriggered && !reduced && this.speedMultiplier <= 1.5) {
        this.photoFreezeTriggered = true;
        this.photoFreezeSnap = snapshot;
        this.photoFreezeUntilMs = nowMs + 240;
      }
    }

    if (snapshot.allFinished && this.simTime >= this.sim.totalDuration - 0.01) {
      this.completeRace({ skipSuspense: false });
      return;
    }

    this.rafId = window.requestAnimationFrame((t) => this.loopFrame(t));
  }

  finishRaceImmediately() {
    if (!this.sim || (!this.isRaceBusy())) return;
    this.clearTimers();
    this.isPaused = false;
    this.simTime = this.sim.totalDuration;
    const snapshot = getRaceSnapshot(this.sim, this.simTime);
    this.renderer.renderSnapshot(this.sim, snapshot);
    this.renderMinimap(snapshot);
    this.completeRace({ skipSuspense: true });
  }

  completeRace({ skipSuspense = false } = {}) {
    if (this.racePhase === 'finished' || !this.sim) return;
    this.clearTimers();
    this.racePhase = 'finished';
    this.setClimaxUi(false);

    const finalSnap = getRaceSnapshot(this.sim, this.sim.totalDuration);
    this.renderer.renderSnapshot(this.sim, finalSnap);
    this.renderMinimap(finalSnap);

    const showPhotoSuspense = !skipSuspense && this.sim.isPhotoFinish;
    if (showPhotoSuspense) {
      this.updateStageStatus(
        'finished',
        0,
        '写真判定中…！スリットカメラの判定をお待ちください！'
      );
    } else {
      this.updateStageStatus('finished', 0, finalSnap.commentary);
    }

    this.dom.pauseBtn.disabled = true;
    this.dom.skipToResultBtn.disabled = true;

    const picked = this.getPickedHorse();
    const winner = this.sim.tracks.find((tr) => tr.id === this.sim.winnerId);
    const won = picked.id === winner.id;
    const betAmount = this.state.rules.lockBet ? this.state.rules.defaultBet : this.currentBetAmount;
    const payout = calculatePayout({
      betAmount,
      odds: picked.odds,
      won,
      consolationPrize: this.state.rules.consolationPrize,
      maxPayout: this.state.rules.maxPayout,
      roundingMode: this.state.rules.roundingMode,
    });

    const record = {
      round: this.state.roundNumber,
      timestamp: new Date().toISOString(),
      challenger: this.challengerName.trim(),
      pickedGate: picked.gate,
      pickedName: picked.name,
      pickedOdds: picked.odds,
      winnerGate: winner.gate,
      winnerName: winner.name,
      betAmount,
      won,
      payout: payout.amount,
      capped: payout.capped,
      isConsolation: payout.isConsolation,
    };

    // Record live session form so the next round's racing newspaper updates automatically
    for (const tr of this.sim.tracks) {
      if (!Array.isArray(this.sessionFormById[tr.id])) {
        this.sessionFormById[tr.id] = [];
      }
      this.sessionFormById[tr.id].unshift({
        raceName: `第${record.round}R`,
        rank: tr.finalRank,
        timeLabel: tr.realTimeLabel,
        marginLabel: tr.finalRank === 1 ? '勝' : tr.marginLabel,
        last3F: tr.last3F,
        isLive: true,
      });
      this.sessionFormById[tr.id] = this.sessionFormById[tr.id].slice(0, 3);
    }

    this.lastResultRecord = { record, payout, sim: this.sim };
    this.state.history.unshift(record);
    this.state.history = this.state.history.slice(0, 100);
    saveState(this.state);

    this.renderArrivalBoard(this.sim, picked.id, record.round);
    this.renderHistory();

    const revealDelay = showPhotoSuspense ? 850 : 360;
    this.resultTimerId = window.setTimeout(() => {
      if (showPhotoSuspense) {
        this.updateStageStatus('finished', 0, finalSnap.commentary);
      }
      if (won) {
        this.audio.playWinChime();
      } else {
        this.audio.playLoseCue();
      }
      this.openResultModal(record, payout, this.sim);
    }, revealDelay);
  }

  prepareNextRound({ incrementRound = true, preserveArrival = true } = {}) {
    this.clearTimers();
    this.setClimaxUi(false);
    if (incrementRound && this.lastResultRecord) {
      this.state.roundNumber += 1;
      saveState(this.state);
      this.lastResultRecord = null;
    }
    this.racePhase = 'pre';
    this.isPaused = false;
    this.sim = null;
    this.dom.raceControls.hidden = true;
    if (!preserveArrival) {
      this.dom.arrivalSection.hidden = true;
    }
    this.renderHeader();
    this.renderHorseList();
    this.renderBettingControls();
    this.renderTicketPreview();
    this.renderMinimap(null);
    this.renderer.renderPreRace(this.state.horses, this.pickedHorseId);
    this.updateStageStatus('pre', 1600, `第${this.state.roundNumber}R 出走準備完了！単勝馬を選んでください。`);
  }

  clearTimers() {
    this.photoFreezeUntilMs = 0;
    this.photoFreezeSnap = null;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.fanfareTimerId !== null) {
      window.clearTimeout(this.fanfareTimerId);
      this.fanfareTimerId = null;
    }
    if (this.resultTimerId !== null) {
      window.clearTimeout(this.resultTimerId);
      this.resultTimerId = null;
    }
  }

  /* ---------- Arrival Board & History ---------- */
  renderArrivalBoard(sim, pickedId, roundNum) {
    const ordered = [...sim.tracks].sort((a, b) => a.finalRank - b.finalRank);
    this.dom.arrivalRoundMeta.textContent = `第${roundNum}R 確定`;
    this.dom.arrivalTbody.replaceChildren();

    for (const tr of ordered) {
      const waku = getWakuColor(tr.gate);
      const row = document.createElement('tr');
      if (tr.id === pickedId) row.className = 'row-picked';

      const rankTd = document.createElement('td');
      rankTd.appendChild(
        el('span', `rank-num ${tr.finalRank <= 3 ? `rank-${tr.finalRank}` : ''}`, String(tr.finalRank))
      );

      const gateTd = document.createElement('td');
      const gateBadge = el('span', 'waku-mini', String(tr.gate));
      gateBadge.style.backgroundColor = waku.bg;
      gateBadge.style.color = waku.text;
      gateBadge.style.borderColor = waku.border;
      gateTd.appendChild(gateBadge);

      const nameTd = document.createElement('td');
      nameTd.textContent = tr.name;
      if (tr.id === pickedId) {
        nameTd.append(' ');
        nameTd.appendChild(el('span', 'pick-star', '★'));
      }

      const timeTd = el('td', 'tabular', tr.realTimeLabel);
      const marginTd = el('td', '', tr.finalRank === 1 ? '—' : tr.marginLabel);
      const last3FTd = el(
        'td',
        tr.fastest3F ? 'tabular fastest-3f' : 'tabular',
        `${tr.last3F.toFixed(1)}`
      );

      row.append(rankTd, gateTd, nameTd, timeTd, marginTd, last3FTd);
      this.dom.arrivalTbody.appendChild(row);
    }

    this.dom.arrivalSection.hidden = false;
  }

  renderHistory() {
    const list = this.state.history;
    if (list.length === 0) {
      this.dom.historySummary.textContent = 'まだレース履歴はありません';
      this.dom.openClearHistoryBtn.hidden = true;
      this.dom.historyEmpty.hidden = false;
      this.dom.historyTableWrap.hidden = true;
      return;
    }

    const totalPaid = list.reduce((sum, item) => sum + item.payout, 0);
    const wins = list.filter((item) => item.won).length;
    this.dom.historySummary.textContent = `全${list.length}レース（的中${wins}回）／ 合計配布お年玉 ${formatYen(totalPaid)}`;
    this.dom.openClearHistoryBtn.hidden = false;
    this.dom.historyEmpty.hidden = true;
    this.dom.historyTableWrap.hidden = false;

    this.dom.historyTbody.replaceChildren();
    for (const item of list) {
      const row = document.createElement('tr');
      row.appendChild(el('td', 'tabular', `${item.round}R`));
      row.appendChild(el('td', '', item.challenger || '—'));
      row.appendChild(el('td', '', `${item.pickedGate}番 ${item.pickedName}`));
      row.appendChild(el('td', '', `${item.winnerGate}番 ${item.winnerName}`));

      const resTd = document.createElement('td');
      resTd.appendChild(
        el('span', `result-pill ${item.won ? 'pill-win' : 'pill-miss'}`, item.won ? '的中' : 'はずれ')
      );
      row.appendChild(resTd);

      row.appendChild(el('td', 'col-right tabular', formatYen(item.payout)));
      this.dom.historyTbody.appendChild(row);
    }
  }

  /* ---------- Result Modal ---------- */
  openResultModal(record, payout, sim) {
    this.dom.pochiCard.classList.toggle('is-win', record.won);

    if (this.dom.resultPhotoBadge) {
      this.dom.resultPhotoBadge.hidden = !sim.isPhotoFinish;
      if (sim.isPhotoFinish) {
        this.dom.resultPhotoBadge.textContent = `写真判定！${sim.photoMarginLabel}差`;
      }
    }

    if (record.won) {
      this.dom.resultStamp.textContent = '大的中';
      this.dom.resultTitle.textContent = '単勝的中！！';
      const who = record.challenger ? `${record.challenger}さん、` : '';
      this.dom.resultSubtitle.textContent = `${who}${record.pickedGate}番${record.pickedName}が見事1着！`;
      let bd = `${formatYen(record.betAmount)} × ${record.pickedOdds.toFixed(1)}倍`;
      if (payout.capped) bd += `（上限${formatYen(this.state.rules.maxPayout)}適用）`;
      else if (payout.rawAmount !== payout.amount) bd += ` → ${roundingLabel(this.state.rules.roundingMode)}`;
      this.dom.resultBreakdown.textContent = bd;
    } else {
      this.dom.resultStamp.textContent = record.payout > 0 ? '参加賞' : 'おしい';
      this.dom.resultTitle.textContent = 'おしい！はずれ…';
      const who = record.challenger ? `${record.challenger}さん、` : '';
      this.dom.resultSubtitle.textContent = `${who}勝ったのは${record.winnerGate}番${record.winnerName}でした`;
      this.dom.resultBreakdown.textContent =
        record.payout > 0 ? 'はずれ時の最低保証お年玉です！' : 'また次のレースで挑戦！';
    }

    this.dom.resultAmount.textContent = formatYen(record.payout);

    const ordered = [...sim.tracks].sort((a, b) => a.finalRank - b.finalRank);

    // Podium top 3
    this.dom.resultPodium.replaceChildren();
    for (const tr of ordered.slice(0, 3)) {
      const waku = getWakuColor(tr.gate);
      const item = el('div', `podium-item ${tr.finalRank === 1 ? 'is-first' : ''}`);
      item.appendChild(el('span', 'podium-rank', `${tr.finalRank}着（${tr.odds.toFixed(1)}倍）`));
      const horseLine = el('div', 'podium-horse');
      const b = el('span', 'waku-mini', String(tr.gate));
      b.style.backgroundColor = waku.bg;
      b.style.color = waku.text;
      b.style.borderColor = waku.border;
      horseLine.appendChild(b);
      horseLine.appendChild(el('span', '', tr.name));
      item.appendChild(horseLine);
      this.dom.resultPodium.appendChild(item);
    }

    // Full arrival table
    this.dom.resultTbody.replaceChildren();
    for (const tr of ordered) {
      const waku = getWakuColor(tr.gate);
      const row = document.createElement('tr');
      if (tr.id === sim.pickedHorseId) row.className = 'row-picked';

      row.appendChild(el('td', '', `${tr.finalRank}着`));
      const gateTd = document.createElement('td');
      const b = el('span', 'waku-mini', String(tr.gate));
      b.style.backgroundColor = waku.bg;
      b.style.color = waku.text;
      b.style.borderColor = waku.border;
      gateTd.appendChild(b);
      row.appendChild(gateTd);

      row.appendChild(el('td', '', tr.name));
      row.appendChild(el('td', 'tabular', tr.realTimeLabel));
      row.appendChild(el('td', '', tr.finalRank === 1 ? '—' : tr.marginLabel));
      this.dom.resultTbody.appendChild(row);
    }

    this.dom.resultDialog.showModal();
  }

  /* ---------- Settings Modal ---------- */
  openSettingsModal() {
    if (this.isRaceBusy()) return;
    this.draftHorses = this.state.horses.map((h) => ({ ...h }));
    this.draftRules = { ...this.state.rules };
    this.clearSettingsError();

    this.renderPresetButtons();
    this.syncRuleInputsFromDraft();
    this.renderEditorRows();
    this.renderEvSummary();

    this.dom.settingsDialog.showModal();
  }

  renderPresetButtons() {
    this.dom.presetButtons.replaceChildren();
    for (const preset of PRESETS) {
      const btn = el('button', 'btn btn-secondary', preset.shortLabel);
      btn.type = 'button';
      btn.title = preset.description;
      btn.addEventListener('click', () => {
        this.draftHorses = clonePresetHorses(preset.id);
        this.renderEditorRows();
        this.renderEvSummary();
        this.clearSettingsError();
      });
      this.dom.presetButtons.appendChild(btn);
    }
  }

  syncRuleInputsFromDraft() {
    this.dom.ruleDefaultBet.value = String(this.draftRules.defaultBet);
    this.dom.ruleConsolation.value = String(this.draftRules.consolationPrize);
    this.dom.ruleMaxPayout.value = String(this.draftRules.maxPayout);
    this.dom.ruleRounding.value = this.draftRules.roundingMode;
    const boostVal = String(sanitizePickedWinBoost(this.draftRules.pickedWinBoost));
    const hasOption = [...this.dom.rulePickedBoost.options].some((opt) => opt.value === boostVal);
    this.dom.rulePickedBoost.value = hasOption ? boostVal : String(DEFAULT_RULES.pickedWinBoost);
    this.dom.ruleLockBet.checked = Boolean(this.draftRules.lockBet);
  }

  renderEditorRows() {
    this.dom.editorRows.replaceChildren();
    const baseProbs = computeWinProbabilities(this.draftHorses);
    const boost = sanitizePickedWinBoost(this.draftRules?.pickedWinBoost);
    const canRemove = this.draftHorses.length > 2;
    this.dom.addHorseBtn.disabled = this.draftHorses.length >= 8;
    this.dom.editorCountHint.textContent = `現在 ${this.draftHorses.length}頭（2〜8頭まで設定可能）`;

    this.draftHorses.forEach((horse, idx) => {
      horse.gate = idx + 1;
      const waku = getWakuColor(horse.gate);

      const row = el('div', 'editor-row');

      const wakuBadge = el('span', 'waku-badge er-waku', String(horse.gate));
      wakuBadge.style.backgroundColor = waku.bg;
      wakuBadge.style.color = waku.text;
      wakuBadge.style.borderColor = waku.border;

      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.className = 'text-input er-name';
      nameInput.maxLength = 16;
      nameInput.required = true;
      nameInput.value = horse.name;
      nameInput.placeholder = '馬名';
      nameInput.setAttribute('aria-label', `${horse.gate}番の馬名`);
      nameInput.addEventListener('input', () => {
        horse.name = nameInput.value;
        this.clearSettingsError();
      });
      nameInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.isComposing) {
          e.preventDefault();
        }
      });

      const oddsInput = document.createElement('input');
      oddsInput.type = 'number';
      oddsInput.className = 'text-input num-input er-odds';
      oddsInput.min = '1.1';
      oddsInput.max = '99.9';
      oddsInput.step = '0.1';
      oddsInput.required = true;
      oddsInput.value = String(horse.odds);
      oddsInput.setAttribute('aria-label', `${horse.gate}番の単勝オッズ`);
      oddsInput.addEventListener('input', () => {
        const val = Number(oddsInput.value);
        if (Number.isFinite(val) && val >= 1.1 && val <= 99.9) {
          horse.odds = val;
          this.updateEditorProbabilities();
          this.renderEvSummary();
          this.clearSettingsError();
        }
      });

      const styleSelect = document.createElement('select');
      styleSelect.className = 'select-input er-style';
      styleSelect.setAttribute('aria-label', `${horse.gate}番の脚質`);
      for (const st of Object.values(RUNNING_STYLES)) {
        const opt = document.createElement('option');
        opt.value = st.id;
        opt.textContent = st.label;
        if (st.id === horse.style) opt.selected = true;
        styleSelect.appendChild(opt);
      }
      styleSelect.addEventListener('change', () => {
        horse.style = styleSelect.value;
      });

      const coatSelect = document.createElement('select');
      coatSelect.className = 'select-input er-coat';
      coatSelect.setAttribute('aria-label', `${horse.gate}番の毛色`);
      for (const c of COAT_COLORS) {
        const opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = c.label;
        if (c.id === horse.coat) opt.selected = true;
        coatSelect.appendChild(opt);
      }
      coatSelect.addEventListener('change', () => {
        horse.coat = coatSelect.value;
      });

      const basePct = ((baseProbs.get(horse.id) || 0) * 100).toFixed(1);
      const boostedPct = (computePickedWinProbability(this.draftHorses, horse.id, boost) * 100).toFixed(1);
      const probText = el('span', 'er-prob', boost > 1 ? `本命 ${boostedPct}%` : `勝率 ${basePct}%`);
      probText.title = boost > 1
        ? `通常勝率 ${basePct}% → 本命選択時 ${boostedPct}%（×${boost}）`
        : `通常勝率 ${basePct}%`;
      probText.dataset.probFor = horse.id;

      const removeBtn = el('button', 'er-remove', '×');
      removeBtn.type = 'button';
      removeBtn.disabled = !canRemove;
      removeBtn.setAttribute('aria-label', `${horse.gate}番を削除`);
      removeBtn.addEventListener('click', () => {
        if (this.draftHorses.length <= 2) return;
        this.draftHorses.splice(idx, 1);
        this.renderEditorRows();
        this.renderEvSummary();
      });

      row.append(wakuBadge, nameInput, oddsInput, styleSelect, coatSelect, probText, removeBtn);
      this.dom.editorRows.appendChild(row);
    });
  }

  updateEditorProbabilities() {
    const baseProbs = computeWinProbabilities(this.draftHorses);
    const boost = sanitizePickedWinBoost(this.draftRules?.pickedWinBoost);
    for (const span of this.dom.editorRows.querySelectorAll('[data-prob-for]')) {
      const id = span.dataset.probFor;
      const basePct = ((baseProbs.get(id) || 0) * 100).toFixed(1);
      const boostedPct = (computePickedWinProbability(this.draftHorses, id, boost) * 100).toFixed(1);
      span.textContent = boost > 1 ? `本命 ${boostedPct}%` : `勝率 ${basePct}%`;
      span.title = boost > 1
        ? `通常勝率 ${basePct}% → 本命選択時 ${boostedPct}%（×${boost}）`
        : `通常勝率 ${basePct}%`;
    }
  }

  addDraftHorse() {
    if (this.draftHorses.length >= 8) return;
    const nextGate = this.draftHorses.length + 1;
    const usedNames = new Set(this.draftHorses.map((h) => String(h.name || '').trim()));
    const bonusName = BONUS_REAL_HORSES.find((n) => !usedNames.has(n));
    const bonusProfile = bonusName ? getRealHorseProfile(bonusName) : null;
    if (bonusName && bonusProfile) {
      this.draftHorses.push({
        id: `custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        gate: nextGate,
        name: bonusName,
        odds: bonusProfile.defaultOdds,
        style: bonusProfile.style,
        coat: bonusProfile.coat,
      });
    } else {
      const coat = COAT_COLORS[(nextGate - 1) % COAT_COLORS.length].id;
      const styleKeys = Object.keys(RUNNING_STYLES);
      const style = styleKeys[(nextGate - 1) % styleKeys.length];
      this.draftHorses.push({
        id: `custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        gate: nextGate,
        name: `シンシュンホース${nextGate}`,
        odds: 3.5,
        style,
        coat,
      });
    }
    this.renderEditorRows();
    this.renderEvSummary();
  }

  renderEvSummary() {
    const stats = computeHostStats(this.draftHorses, this.draftRules);
    this.dom.evAvg.textContent = formatYen(stats.avgExpectedValue);
    this.dom.evMin.textContent = formatYen(stats.minPayout);
    this.dom.evMax.textContent = formatYen(stats.maxPayout);
    this.dom.evSubnote.textContent =
      `1番人気を選択時：勝率 ${(stats.favoriteWinRate * 100).toFixed(0)}%・期待値 ${formatYen(stats.favoriteExpectedValue)} ／ 大穴を選択時：勝率 ${(stats.longshotWinRate * 100).toFixed(0)}%・期待値 ${formatYen(stats.longshotExpectedValue)}`;
  }

  clearSettingsError() {
    this.dom.settingsError.hidden = true;
    this.dom.settingsError.textContent = '';
  }

  showSettingsError(msg) {
    this.dom.settingsError.textContent = msg;
    this.dom.settingsError.hidden = false;
  }

  saveSettingsFromDraft() {
    if (this.draftHorses.length < 2 || this.draftHorses.length > 8) {
      this.showSettingsError('出走馬は2〜8頭で設定してください。');
      return;
    }

    const rowInputs = [...this.dom.editorRows.querySelectorAll('.editor-row')];
    const validatedHorses = [];

    for (let i = 0; i < this.draftHorses.length; i++) {
      const h = this.draftHorses[i];
      const nameInput = rowInputs[i]?.querySelector('.er-name');
      const oddsInput = rowInputs[i]?.querySelector('.er-odds');
      const rawName = (nameInput ? nameInput.value : h.name).trim();
      const rawOdds = Number(oddsInput ? oddsInput.value : h.odds);

      if (!rawName) {
        this.showSettingsError(`${i + 1}番の馬名を入力してください。`);
        nameInput?.focus();
        return;
      }
      if (!Number.isFinite(rawOdds) || rawOdds < 1.1 || rawOdds > 99.9) {
        this.showSettingsError(`${i + 1}番のオッズは1.1〜99.9の範囲で入力してください。`);
        oddsInput?.focus();
        return;
      }

      validatedHorses.push({
        id: h.id,
        gate: i + 1,
        name: sanitizeHorseName(rawName, `ウマ${i + 1}`),
        odds: sanitizeOdds(rawOdds),
        style: h.style,
        coat: h.coat,
      });
    }

    const defaultBet = Number(this.dom.ruleDefaultBet.value);
    const consolationPrize = Number(this.dom.ruleConsolation.value);
    const maxPayout = Number(this.dom.ruleMaxPayout.value);

    if (!Number.isFinite(defaultBet) || defaultBet < 100 || defaultBet > 100000) {
      this.showSettingsError('基本掛け金は100円〜100,000円の範囲で入力してください。');
      this.dom.ruleDefaultBet.focus();
      return;
    }
    if (!Number.isFinite(consolationPrize) || consolationPrize < 0 || consolationPrize > 100000) {
      this.showSettingsError('はずれ時の最低保証は0円〜100,000円の範囲で入力してください。');
      this.dom.ruleConsolation.focus();
      return;
    }
    if (!Number.isFinite(maxPayout) || maxPayout < 0 || maxPayout > 500000) {
      this.showSettingsError('上限額は0円〜500,000円の範囲で入力してください（0で無制限）。');
      this.dom.ruleMaxPayout.focus();
      return;
    }

    this.state.horses = validatedHorses;
    this.state.rules = {
      defaultBet: Math.round(defaultBet),
      consolationPrize: Math.round(consolationPrize),
      maxPayout: Math.round(maxPayout),
      roundingMode: this.dom.ruleRounding.value || 'ceil100',
      pickedWinBoost: sanitizePickedWinBoost(this.dom.rulePickedBoost.value),
      lockBet: Boolean(this.dom.ruleLockBet.checked),
    };
    this.currentBetAmount = this.state.rules.defaultBet;
    this.ensureValidPickedHorse();
    saveState(this.state);

    this.dom.settingsDialog.close();
    this.renderAll();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new OtoshidamaApp();
});
