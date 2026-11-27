import { DSP_CONFIG, NOTE_NAMES_SHARP, TUNING_PRESETS } from '../config/tunings.js';

export class PitchMatcher {
  constructor() {
    this.smoothedFrequency = 0;
    this.pitchHistory = [];
    this.lockedTargetKey = null;
    this.lockedTargetData = null;
    this.candidateTargetKey = null;
    this.candidateFrames = 0;
  }

  resetHistory() {
    this.pitchHistory = [];
  }

  resetLock() {
    this.lockedTargetKey = null;
    this.lockedTargetData = null;
    this.candidateTargetKey = null;
    this.candidateFrames = 0;
    this.pitchHistory = [];
  }

  getSearchConfig({ presetKey, appMode, manualLockedStringIdx, intonation }) {
    if (presetKey === 'chromatic') {
      return { minFreq: 55, maxFreq: 1400, allowSubHarmonicCheck: true };
    }

    const preset = TUNING_PRESETS[presetKey] || TUNING_PRESETS.standard;

    if (appMode === 'tune') {
      if (manualLockedStringIdx !== null) {
        const str = preset.strings[manualLockedStringIdx] || preset.strings[0];
        return {
          minFreq: Math.max(52, str.baseFreq * 0.74),
          maxFreq: str.baseFreq * 1.36,
          allowSubHarmonicCheck: str.baseFreq < 125,
        };
      }
      return { minFreq: 55, maxFreq: 460, allowSubHarmonicCheck: true };
    }

    const isStringPinned = manualLockedStringIdx !== null || intonation.stringLocked;
    if (isStringPinned) {
      const idx = manualLockedStringIdx !== null ? manualLockedStringIdx : intonation.activeStringIdx;
      const str = preset.strings[idx] || preset.strings[0];

      if (intonation.activeSlot === 'fret12' && !intonation.awaitingRepluckFor12th) {
        return {
          minFreq: str.baseFreq * 1.68,
          maxFreq: str.baseFreq * 2.35,
          allowSubHarmonicCheck: false,
        };
      }

      if (intonation.activeSlot === 'open' && intonation.fret12Cents !== null) {
        return {
          minFreq: Math.max(52, str.baseFreq * 0.74),
          maxFreq: str.baseFreq * 1.36,
          allowSubHarmonicCheck: str.baseFreq < 125,
        };
      }

      return {
        minFreq: Math.max(52, str.baseFreq * 0.74),
        maxFreq: str.baseFreq * 2.35,
        allowSubHarmonicCheck: intonation.activeSlot !== 'fret12' && str.baseFreq < 125,
      };
    }

    return { minFreq: 55, maxFreq: 900, allowSubHarmonicCheck: true };
  }

  smoothFrequency(rawFreq) {
    this.pitchHistory.push(rawFreq);
    while (this.pitchHistory.length > DSP_CONFIG.medianWindow) {
      this.pitchHistory.shift();
    }

    const sorted = [...this.pitchHistory].sort((a, b) => a - b);
    const medianFreq = sorted[Math.floor(sorted.length / 2)];

    if (
      this.smoothedFrequency === 0 ||
      Math.abs(1200 * Math.log2(medianFreq / this.smoothedFrequency)) > 160
    ) {
      this.smoothedFrequency = medianFreq;
    } else {
      this.smoothedFrequency =
        this.smoothedFrequency * (1 - DSP_CONFIG.emaAlpha) + medianFreq * DSP_CONFIG.emaAlpha;
    }

    return this.smoothedFrequency;
  }

  match(frequency, clarity, { presetKey, appMode, manualLockedStringIdx, intonation }) {
    if (presetKey === 'chromatic') {
      return this.#matchChromatic(frequency, clarity);
    }

    const preset = TUNING_PRESETS[presetKey] || TUNING_PRESETS.standard;
    const isStringPinned =
      manualLockedStringIdx !== null || (appMode === 'intonate' && intonation.stringLocked);

    if (isStringPinned) {
      const idx = manualLockedStringIdx !== null ? manualLockedStringIdx : intonation.activeStringIdx;
      const str = preset.strings[idx] || preset.strings[0];
      const openCand = this.#buildStringCandidate(str, 'OPEN', frequency);
      const fret12Cand = this.#buildStringCandidate(str, '12TH', frequency);

      if (appMode === 'tune') return openCand;
      if (intonation.activeSlot === 'fret12' && frequency >= str.baseFreq * 1.42) return fret12Cand;
      if (intonation.activeSlot === 'open' && frequency <= str.baseFreq * 1.42) return openCand;

      return Math.abs(openCand.cents) <= Math.abs(fret12Cand.cents) ? openCand : fret12Cand;
    }

    let best = null;
    for (const str of preset.strings) {
      const openCand = this.#buildStringCandidate(str, 'OPEN', frequency);
      if (!best || Math.abs(openCand.cents) < Math.abs(best.cents)) {
        best = openCand;
      }

      if (appMode === 'intonate' && frequency > 385) {
        const fret12Cand = this.#buildStringCandidate(str, '12TH', frequency);
        if (Math.abs(fret12Cand.cents) + 8 < Math.abs(best.cents)) {
          best = fret12Cand;
        }
      }
    }

    return this.#applyHysteresisLock(best, clarity);
  }

  #matchChromatic(frequency, clarity) {
    const noteFloat = 12 * Math.log2(frequency / 440) + 69;
    let midi = Math.round(noteFloat);

    if (this.lockedTargetData?.midiNote !== undefined) {
      const centsFromLocked = 1200 * Math.log2(frequency / this.lockedTargetData.targetFreq);
      if (Math.abs(centsFromLocked) <= DSP_CONFIG.hysteresisCents) {
        midi = this.lockedTargetData.midiNote;
      }
    }

    const targetFreq = 440 * Math.pow(2, (midi - 69) / 12);
    const cents = 1200 * Math.log2(frequency / targetFreq);
    const raw = NOTE_NAMES_SHARP[((midi % 12) + 12) % 12];

    const candidate = {
      targetKey: `midi_${midi}`,
      midiNote: midi,
      stringNumber: '-',
      stringIndex: 0,
      noteName: raw[0],
      accidental: raw.length > 1 ? '♯' : '',
      octaveType: 'OPEN',
      targetFreq,
      cents,
      measuredFreq: frequency,
    };

    return this.#applyHysteresisLock(candidate, clarity);
  }

  #buildStringCandidate(str, octaveType, frequency) {
    const targetFreq = octaveType === '12TH' ? str.baseFreq * 2 : str.baseFreq;
    const cents = 1200 * Math.log2(frequency / targetFreq);
    return {
      targetKey: `str_${str.index}_${octaveType}`,
      stringNumber: str.number,
      stringIndex: str.index,
      noteName: str.note,
      accidental: str.acc,
      octaveType,
      targetFreq,
      cents,
      measuredFreq: frequency,
    };
  }

  #applyHysteresisLock(candidate, clarity) {
    if (!this.lockedTargetKey || !this.lockedTargetData) {
      this.lockedTargetKey = candidate.targetKey;
      this.lockedTargetData = candidate;
      this.candidateFrames = 0;
      return candidate;
    }

    if (candidate.targetKey === this.lockedTargetKey) {
      this.lockedTargetData = candidate;
      this.candidateFrames = 0;
      return candidate;
    }

    const centsFromLocked = 1200 * Math.log2(candidate.measuredFreq / this.lockedTargetData.targetFreq);
    if (Math.abs(centsFromLocked) <= DSP_CONFIG.hysteresisCents) {
      const held = {
        ...this.lockedTargetData,
        measuredFreq: candidate.measuredFreq,
        cents: centsFromLocked,
      };
      this.lockedTargetData = held;
      this.candidateFrames = 0;
      return held;
    }

    if (clarity >= DSP_CONFIG.minClarity) {
      if (this.candidateTargetKey === candidate.targetKey) {
        this.candidateFrames++;
      } else {
        this.candidateTargetKey = candidate.targetKey;
        this.candidateFrames = 1;
      }

      if (this.candidateFrames >= DSP_CONFIG.switchConfirmFrames) {
        this.lockedTargetKey = candidate.targetKey;
        this.lockedTargetData = candidate;
        this.candidateFrames = 0;
        this.pitchHistory = [candidate.measuredFreq];
        this.smoothedFrequency = candidate.measuredFreq;
        return candidate;
      }
    }

    return {
      ...this.lockedTargetData,
      measuredFreq: candidate.measuredFreq,
      cents: Math.max(-99, Math.min(99, centsFromLocked)),
    };
  }
}