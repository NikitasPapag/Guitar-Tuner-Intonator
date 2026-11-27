import { DSP_CONFIG } from './config/tunings.js';
import { AudioEngine } from './dsp/audioEngine.js';
import { IntonationController } from './dsp/intonation.js';
import { PitchMatcher } from './dsp/pitchMatcher.js';
import { YinDetector } from './dsp/yin.js';
import { initPwa } from './pwa/install.js';
import { WakeLockManager } from './pwa/wakeLock.js';
import { PedalView } from './ui/pedalView.js';

const audio = new AudioEngine();
const yin = new YinDetector();
const matcher = new PitchMatcher();
const intonation = new IntonationController();
const wakeLock = new WakeLockManager();
const view = new PedalView();

const state = {
  selectedDeviceId: '',
  preAmpGain: 3.5,
  appMode: 'tune',
  presetKey: 'standard',
  manualLockedStringIdx: null,
  lastValidPitchTime: 0,
  prevRms: 0,
  wasSilent: true,
  lastPluckTime: 0,
};

function getContext() {
  return {
    presetKey: state.presetKey,
    appMode: state.appMode,
    manualLockedStringIdx: state.manualLockedStringIdx,
    intonation,
  };
}

function syncStringPills() {
  view.renderStringLockPills(
    state.presetKey,
    state.manualLockedStringIdx,
    () => {
      state.manualLockedStringIdx = null;
      intonation.setAutoStringSelection();
      matcher.resetLock();
      syncStringPills();
      view.renderIntonation(state.presetKey, state.manualLockedStringIdx, intonation);
    },
    (idx) => {
      state.manualLockedStringIdx = idx;
      intonation.selectManualString(idx);
      matcher.resetLock();
      syncStringPills();
      view.renderIntonation(state.presetKey, state.manualLockedStringIdx, intonation);
    }
  );
}

async function startTuner(deviceId = state.selectedDeviceId) {
  state.selectedDeviceId = deviceId;
  try {
    await audio.start({
      deviceId: state.selectedDeviceId,
      gain: state.preAmpGain,
      mode: state.appMode,
    });
    matcher.resetLock();
    await wakeLock.acquire();
    const devices = await audio.listInputDevices();
    view.populateDevices(devices, state.selectedDeviceId);
    view.hideError();
    view.setPowerState(true);
  } catch {
    await wakeLock.release();
    view.setPowerState(false);
    view.showError('Microphone blocked or unavailable. Check browser permissions.');
  }
}

function stopTuner() {
  audio.stop();
  wakeLock.release();
  view.setPowerState(false);
}

function toggleTuner() {
  view.pressFootswitchAnimation();
  if (audio.isActive) stopTuner();
  else startTuner(view.dom.audioDeviceSelect.value);
}

function setMode(mode) {
  state.appMode = mode;
  view.setModeState(mode);
  audio.setMode(mode);
  if (mode === 'intonate') {
    view.renderIntonation(state.presetKey, state.manualLockedStringIdx, intonation);
  }
}

function dspLoop() {
  const buffer = audio.readTimeDomainData();

  if (buffer) {
    const context = getContext();
    const searchConfig = matcher.getSearchConfig(context);
    const { freq, rms, clarity } = yin.detect(buffer, audio.sampleRate, searchConfig);

    const db = rms > 0.00001 ? 20 * Math.log10(rms) : -100;
    const levelPct = Math.min(100, Math.max(0, ((db + 58) / 52) * 100));
    view.setVuLevel(levelPct);

    const now = performance.now();
    const isSilent = rms < DSP_CONFIG.rmsGate;
    let isNewPluck = false;

    if (isSilent) {
      state.wasSilent = true;
    } else {
      isNewPluck = state.wasSilent || (state.prevRms > 0.0008 && rms > state.prevRms * 1.45);
      if (isNewPluck) {
        state.lastPluckTime = now;
        matcher.resetHistory();
      }
      state.wasSilent = false;
    }

    intonation.onEnvelopeUpdate({ rms, isSilent, isNewPluck });
    state.prevRms = rms;

    if (!isSilent && now - state.lastPluckTime < DSP_CONFIG.pluckDisplayGateMs) {
      requestAnimationFrame(dspLoop);
      return;
    }

    if (freq !== -1 && freq >= 52 && freq <= 1400 && clarity >= DSP_CONFIG.displayMinClarity) {
      const smoothedFreq = matcher.smoothFrequency(freq);
      const result = matcher.match(smoothedFreq, clarity, context);
      state.lastValidPitchTime = now;

      view.updateDisplay(result);

      if (state.appMode === 'intonate' && state.presetKey !== 'chromatic') {
        intonation.process(result, rms, now, state.lastPluckTime, state.manualLockedStringIdx !== null);
        view.renderIntonation(state.presetKey, state.manualLockedStringIdx, intonation);
      }
    } else {
      if (state.appMode === 'intonate' && intonation.activeSlot !== null) {
        intonation.decayHold(0.03);
        view.renderIntonation(state.presetKey, state.manualLockedStringIdx, intonation);
      }

      if (now - state.lastValidPitchTime > DSP_CONFIG.idleTimeoutMs) {
        view.renderLedMeter(0, false);
        view.resetDisplay();
        matcher.resetLock();
      }
    }
  }

  requestAnimationFrame(dspLoop);
}

function bindEvents() {
  const { dom } = view;

  dom.bossFootswitch.addEventListener('click', toggleTuner);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && document.activeElement.tagName !== 'SELECT' && document.activeElement.tagName !== 'INPUT') {
      e.preventDefault();
      toggleTuner();
    }
  });

  dom.audioDeviceSelect.addEventListener('change', (e) => {
    state.selectedDeviceId = e.target.value;
    if (audio.isActive) startTuner(state.selectedDeviceId);
  });

  dom.gainSlider.addEventListener('input', (e) => {
    state.preAmpGain = parseFloat(e.target.value);
    view.setGainLabel(state.preAmpGain);
    audio.setGain(state.preAmpGain);
  });

  dom.btnModeTune.addEventListener('click', () => setMode('tune'));
  dom.btnModeIntonate.addEventListener('click', () => setMode('intonate'));

  dom.tuningSelect.addEventListener('change', (e) => {
    state.presetKey = e.target.value;
    state.manualLockedStringIdx = null;
    matcher.resetLock();
    intonation.reset(false);
    syncStringPills();
    view.renderIntonation(state.presetKey, state.manualLockedStringIdx, intonation);
  });

  dom.btnSlotOpen.addEventListener('click', () => {
    intonation.rearmSlot('open');
    matcher.resetLock();
    view.renderIntonation(state.presetKey, state.manualLockedStringIdx, intonation);
  });

  dom.btnSlotFret12.addEventListener('click', () => {
    intonation.rearmSlot('fret12');
    matcher.resetLock();
    view.renderIntonation(state.presetKey, state.manualLockedStringIdx, intonation);
  });

  dom.btnResetIntonate.addEventListener('click', () => {
    intonation.reset(state.manualLockedStringIdx !== null);
    view.renderIntonation(state.presetKey, state.manualLockedStringIdx, intonation);
  });

  dom.btnCloseError.addEventListener('click', () => view.hideError());
}

async function init() {
  syncStringPills();
  view.renderIntonation(state.presetKey, state.manualLockedStringIdx, intonation);
  bindEvents();
  initPwa(view.dom.btnInstallPwa);

  const devices = await audio.listInputDevices();
  view.populateDevices(devices, state.selectedDeviceId);

  requestAnimationFrame(dspLoop);
}

init();