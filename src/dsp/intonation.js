import { DSP_CONFIG } from '../config/tunings.js';

function computeInterquartileMean(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const start = Math.floor(sorted.length * 0.25);
  const end = Math.ceil(sorted.length * 0.75);
  const middle = sorted.slice(start, Math.max(start + 1, end));
  return middle.reduce((sum, v) => sum + v, 0) / middle.length;
}

export function formatCents(cents) {
  const rounded = Math.round(cents * 10) / 10;
  const sign = rounded > 0 ? '+' : '';
  return `${sign}${rounded.toFixed(1)}c`;
}

export class IntonationController {
  constructor() {
    this.activeStringIdx = 0;
    this.reset(false);
  }

  reset(isManualLocked) {
    this.openCents = null;
    this.fret12Cents = null;
    this.activeSlot = 'open';
    this.stringLocked = isManualLocked;
    this.awaitingRepluckFor12th = false;
    this.openLockRms = 0;
    this.holdSlotType = null;
    this.holdProgress = 0;
    this.lastFrameCents = null;
    this.holdCentsBuffer = [];
    this.actionText = 'Hold Open note, then 12th fret';
    this.actionTone = 'neutral';
  }

  setAutoStringSelection() {
    this.stringLocked = this.openCents !== null || this.fret12Cents !== null;
  }

  selectManualString(idx) {
    this.activeStringIdx = idx;
    this.reset(true);
  }

  rearmSlot(slot) {
    this.holdSlotType = slot;
    this.holdProgress = 0;
    this.lastFrameCents = null;
    this.holdCentsBuffer = [];
    this.activeSlot = slot;
    this.awaitingRepluckFor12th = false;

    if (slot === 'open') {
      this.openCents = null;
      this.actionText = 'Play Open string to measure';
      this.actionTone = 'sky';
    } else {
      this.fret12Cents = null;
      this.stringLocked = true;
      this.actionText = 'Play 12th fret to measure';
      this.actionTone = 'amber';
    }
  }

  onEnvelopeUpdate({ rms, isSilent, isNewPluck }) {
    if (!this.awaitingRepluckFor12th) return;

    if (isSilent || isNewPluck || (this.openLockRms > 0 && rms < this.openLockRms * 0.52)) {
      this.awaitingRepluckFor12th = false;
    }
  }

  decayHold(step = 0.03) {
    if (this.activeSlot === null) return;
    this.holdProgress = Math.max(0, this.holdProgress - step);
  }

  process(res, rms, now, lastPluckTime, isManualLocked) {
    if (
      !isManualLocked &&
      !this.stringLocked &&
      res.octaveType === 'OPEN' &&
      res.stringIndex !== this.activeStringIdx &&
      Math.abs(res.cents) < 55
    ) {
      this.activeStringIdx = res.stringIndex;
      this.holdProgress = 0;
      this.holdCentsBuffer = [];
      this.lastFrameCents = null;
    }

    if (
      this.activeSlot === null &&
      !isManualLocked &&
      res.octaveType === 'OPEN' &&
      res.stringIndex !== this.activeStringIdx &&
      now - lastPluckTime >= DSP_CONFIG.attackGateMs &&
      Math.abs(res.cents) < 40
    ) {
      this.activeStringIdx = res.stringIndex;
      this.reset(false);
    }

    if (this.activeSlot === null) return;

    if (this.activeSlot === 'fret12' && this.awaitingRepluckFor12th) {
      if (res.octaveType === '12TH') {
        this.awaitingRepluckFor12th = false;
      } else {
        return;
      }
    }

    const expectedOctave = this.activeSlot === 'fret12' ? '12TH' : 'OPEN';
    const maxAllowedCents = this.activeSlot === 'fret12' ? 80 : 55;

    if (
      res.stringIndex !== this.activeStringIdx ||
      res.octaveType !== expectedOctave ||
      Math.abs(res.cents) > maxAllowedCents
    ) {
      this.decayHold(0.04);
      return;
    }

    if (now - lastPluckTime < DSP_CONFIG.attackGateMs) {
      this.lastFrameCents = res.cents;
      return;
    }

    if (this.holdSlotType !== this.activeSlot) {
      this.holdSlotType = this.activeSlot;
      this.holdProgress = 0;
      this.holdCentsBuffer = [];
      this.lastFrameCents = res.cents;
    }

    const prevCents = this.lastFrameCents ?? res.cents;
    const frameDelta = Math.abs(res.cents - prevCents);
    this.lastFrameCents = res.cents;

    const requiredFrames = this.activeSlot === 'fret12' ? 18 : 24;
    if (frameDelta < DSP_CONFIG.sustainMaxDeltaCents) {
      this.holdCentsBuffer.push(res.cents);
      this.holdProgress = Math.min(1, this.holdProgress + 1 / requiredFrames);
    } else {
      this.decayHold(0.04);
    }

    if (this.holdProgress >= 1 && this.holdCentsBuffer.length >= 10) {
      const trimmedMean = computeInterquartileMean(this.holdCentsBuffer);
      this.#lockSlot(this.activeSlot, trimmedMean, rms);
      this.holdProgress = 0;
      this.holdCentsBuffer = [];
      this.lastFrameCents = null;
    }
  }

  #lockSlot(slot, cents, currentRms) {
    this.stringLocked = true;

    if (slot === 'open') {
      this.openCents = cents;
      if (this.fret12Cents === null) {
        this.activeSlot = 'fret12';
        this.awaitingRepluckFor12th = true;
        this.openLockRms = currentRms;
        this.actionText = 'Now play 12th fret';
        this.actionTone = 'amber';
      } else {
        this.activeSlot = null;
      }
    } else {
      this.fret12Cents = cents;
      if (this.openCents === null) {
        this.activeSlot = 'open';
        this.actionText = 'Now play Open string';
        this.actionTone = 'sky';
      } else {
        this.activeSlot = null;
      }
    }

    if (this.openCents !== null && this.fret12Cents !== null) {
      const delta = Math.round((this.fret12Cents - this.openCents) * 10) / 10;
      const sign = delta > 0 ? '+' : '';
      if (Math.abs(delta) <= 2.0) {
        this.actionText = `Intonation OK (Δ ${sign}${delta.toFixed(1)}c)`;
        this.actionTone = 'emerald';
      } else if (delta > 2.0) {
        this.actionText = `12th sharp (${sign}${delta.toFixed(1)}c) → Move saddle back`;
        this.actionTone = 'amber';
      } else {
        this.actionText = `12th flat (${delta.toFixed(1)}c) → Move saddle forward`;
        this.actionTone = 'amber';
      }
    }
  }
}