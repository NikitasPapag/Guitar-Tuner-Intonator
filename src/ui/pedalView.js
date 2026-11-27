import { TUNING_PRESETS } from '../config/tunings.js';
import { formatCents } from '../dsp/intonation.js';

const ACTION_TONE_CLASSES = {
  neutral: 'text-xs font-bold text-neutral-400 truncate',
  sky: 'text-xs font-bold text-sky-400 truncate',
  amber: 'text-xs font-extrabold text-amber-400 truncate',
  emerald: 'text-xs font-extrabold text-emerald-400 truncate',
};

export class PedalView {
  constructor() {
    this.dom = {
      audioDeviceSelect: document.getElementById('audioDeviceSelect'),
      btnModeTune: document.getElementById('btnModeTune'),
      btnModeIntonate: document.getElementById('btnModeIntonate'),
      btnInstallPwa: document.getElementById('btnInstallPwa'),
      gainSlider: document.getElementById('gainSlider'),
      gainValueLabel: document.getElementById('gainValueLabel'),
      vuFill: document.getElementById('vuFill'),
      errorBanner: document.getElementById('errorBanner'),
      errorBannerText: document.getElementById('errorBannerText'),
      btnCloseError: document.getElementById('btnCloseError'),

      pedalCheckLed: document.getElementById('pedalCheckLed'),
      tuningSelect: document.getElementById('tuningSelect'),
      stringLockRow: document.getElementById('stringLockRow'),
      ledArcGroup: document.getElementById('ledArcGroup'),
      guideFlatArrow: document.getElementById('guideFlatArrow'),
      guideCenterDot: document.getElementById('guideCenterDot'),
      guideSharpArrow: document.getElementById('guideSharpArrow'),

      ledStringNum: document.getElementById('ledStringNum'),
      ledNoteChar: document.getElementById('ledNoteChar'),
      ledSharpBadge: document.getElementById('ledSharpBadge'),
      ledFlatBadge: document.getElementById('ledFlatBadge'),
      ledCentsVal: document.getElementById('ledCentsVal'),
      ledFreqHz: document.getElementById('ledFreqHz'),

      intonatePanel: document.getElementById('intonatePanel'),
      btnSlotOpen: document.getElementById('btnSlotOpen'),
      openTargetHz: document.getElementById('openTargetHz'),
      openSlotValue: document.getElementById('openSlotValue'),
      openHoldBar: document.getElementById('openHoldBar'),
      btnSlotFret12: document.getElementById('btnSlotFret12'),
      fret12TargetHz: document.getElementById('fret12TargetHz'),
      fret12SlotValue: document.getElementById('fret12SlotValue'),
      fret12HoldBar: document.getElementById('fret12HoldBar'),
      intonateActionText: document.getElementById('intonateActionText'),
      btnResetIntonate: document.getElementById('btnResetIntonate'),

      bossFootswitch: document.getElementById('bossFootswitch'),
      footswitchStateLabel: document.getElementById('footswitchStateLabel'),
    };

    this.ledSegments = [];
    this.buildLedArc();
  }

  buildLedArc() {
    const ns = 'http://www.w3.org/2000/svg';
    this.dom.ledArcGroup.innerHTML = '';
    this.ledSegments.length = 0;

    const cx = 170;
    const cy = 166;
    const radius = 132;

    for (let i = -10; i <= 10; i++) {
      const angleDeg = (i / 10) * 52;
      const angleRad = (angleDeg * Math.PI) / 180;
      const x = cx + radius * Math.sin(angleRad);
      const y = cy - radius * Math.cos(angleRad);

      const rect = document.createElementNS(ns, 'rect');
      const w = i === 0 ? 10 : 7.5;
      const h = i === 0 ? 22 : 17;

      rect.setAttribute('x', (-w / 2).toFixed(2));
      rect.setAttribute('y', (-h / 2).toFixed(2));
      rect.setAttribute('width', w.toFixed(2));
      rect.setAttribute('height', h.toFixed(2));
      rect.setAttribute('rx', '2');
      rect.setAttribute('transform', `translate(${x.toFixed(2)}, ${y.toFixed(2)}) rotate(${angleDeg.toFixed(2)})`);
      rect.setAttribute('fill', i === 0 ? '#0c291b' : '#291114');

      this.dom.ledArcGroup.appendChild(rect);
      this.ledSegments.push({ index: i, el: rect });
    }
  }

  renderLedMeter(cents, active) {
    if (!active) {
      for (const seg of this.ledSegments) {
        seg.el.setAttribute('fill', seg.index === 0 ? '#0c291b' : '#291114');
        seg.el.style.filter = 'none';
      }
      this.dom.guideFlatArrow.setAttribute('fill', '#2d1215');
      this.dom.guideSharpArrow.setAttribute('fill', '#2d1215');
      this.dom.guideCenterDot.setAttribute('fill', '#0b291b');
      this.dom.guideCenterDot.style.filter = 'none';
      return;
    }

    const clamped = Math.max(-50, Math.min(50, cents));
    const activeIdx = Math.round((clamped / 50) * 10);
    const isInTune = Math.abs(cents) <= 3.0;

    for (const seg of this.ledSegments) {
      const isCenter = seg.index === 0;
      const isHit = seg.index === activeIdx || (isInTune && isCenter);
      const isTrail =
        (activeIdx < 0 && seg.index >= activeIdx && seg.index < 0) ||
        (activeIdx > 0 && seg.index <= activeIdx && seg.index > 0);

      if (isCenter && isInTune) {
        seg.el.setAttribute('fill', '#00f57a');
        seg.el.style.filter = 'drop-shadow(0 0 8px #00f57a)';
      } else if (isHit) {
        const color = isCenter ? '#00f57a' : '#ff1e27';
        seg.el.setAttribute('fill', color);
        seg.el.style.filter = `drop-shadow(0 0 6px ${color})`;
      } else if (isTrail) {
        seg.el.setAttribute('fill', '#8c1117');
        seg.el.style.filter = 'none';
      } else {
        seg.el.setAttribute('fill', isCenter ? '#0c291b' : '#291114');
        seg.el.style.filter = 'none';
      }
    }

    if (isInTune) {
      this.dom.guideCenterDot.setAttribute('fill', '#00f57a');
      this.dom.guideCenterDot.style.filter = 'drop-shadow(0 0 10px #00f57a)';
      this.dom.guideFlatArrow.setAttribute('fill', '#2d1215');
      this.dom.guideSharpArrow.setAttribute('fill', '#2d1215');
    } else if (cents < -3.0) {
      this.dom.guideFlatArrow.setAttribute('fill', '#ff1e27');
      this.dom.guideCenterDot.setAttribute('fill', '#0b291b');
      this.dom.guideCenterDot.style.filter = 'none';
      this.dom.guideSharpArrow.setAttribute('fill', '#2d1215');
    } else {
      this.dom.guideSharpArrow.setAttribute('fill', '#ff1e27');
      this.dom.guideCenterDot.setAttribute('fill', '#0b291b');
      this.dom.guideCenterDot.style.filter = 'none';
      this.dom.guideFlatArrow.setAttribute('fill', '#2d1215');
    }
  }

  renderStringLockPills(presetKey, manualLockedStringIdx, onSelectAuto, onSelectString) {
    this.dom.stringLockRow.innerHTML = '';

    if (presetKey === 'chromatic') {
      this.dom.stringLockRow.classList.add('hidden');
      return;
    }
    this.dom.stringLockRow.classList.remove('hidden');

    const preset = TUNING_PRESETS[presetKey] || TUNING_PRESETS.standard;
    const isAuto = manualLockedStringIdx === null;

    const autoBtn = document.createElement('button');
    autoBtn.type = 'button';
    autoBtn.className = `py-1 rounded-lg text-[11px] font-mono-num font-bold transition-all border ${
      isAuto
        ? 'bg-emerald-500 text-neutral-950 border-emerald-400 shadow'
        : 'bg-neutral-900 text-neutral-400 border-neutral-800 hover:text-white'
    }`;
    autoBtn.textContent = 'Auto';
    autoBtn.addEventListener('click', onSelectAuto);
    this.dom.stringLockRow.appendChild(autoBtn);

    preset.strings.forEach((str, idx) => {
      const isLocked = manualLockedStringIdx === idx;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `py-1 rounded-lg text-[11px] font-mono-num font-bold transition-all border ${
        isLocked
          ? 'bg-amber-400 text-neutral-950 border-amber-300 shadow'
          : 'bg-neutral-900 text-neutral-400 border-neutral-800 hover:text-white'
      }`;
      btn.textContent = `${str.number}${str.note}${str.acc}`;
      btn.addEventListener('click', () => onSelectString(idx));
      this.dom.stringLockRow.appendChild(btn);
    });
  }

  populateDevices(inputs, selectedId) {
    const current = selectedId || this.dom.audioDeviceSelect.value;
    this.dom.audioDeviceSelect.innerHTML = '<option value="">Default Microphone</option>';

    inputs.forEach((device, idx) => {
      const opt = document.createElement('option');
      opt.value = device.deviceId;
      opt.textContent = device.label || `Microphone ${idx + 1}`;
      this.dom.audioDeviceSelect.appendChild(opt);
    });

    if (current && Array.from(this.dom.audioDeviceSelect.options).some((o) => o.value === current)) {
      this.dom.audioDeviceSelect.value = current;
    }
  }

  setGainLabel(gain) {
    this.dom.gainValueLabel.textContent = `${gain.toFixed(1)}x`;
  }

  setVuLevel(pct) {
    this.dom.vuFill.style.width = `${pct.toFixed(0)}%`;
  }

  pressFootswitchAnimation() {
    this.dom.bossFootswitch.classList.add('depressed');
    setTimeout(() => this.dom.bossFootswitch.classList.remove('depressed'), 120);
  }

  setPowerState(isOn) {
    if (isOn) {
      this.dom.pedalCheckLed.className = 'w-3 h-3 rounded-full check-led-on transition-all duration-150';
      this.dom.footswitchStateLabel.textContent = 'LISTENING';
      this.dom.footswitchStateLabel.className =
        'text-[11px] font-mono-num font-extrabold tracking-widest uppercase text-emerald-300 bg-emerald-950/90 px-3 py-1 rounded-md border border-emerald-600/60 shadow';
      return;
    }

    this.dom.pedalCheckLed.className = 'w-3 h-3 rounded-full check-led-off transition-all duration-150';
    this.dom.footswitchStateLabel.textContent = 'CLICK TO TUNE';
    this.dom.footswitchStateLabel.className =
      'text-[11px] font-mono-num font-extrabold tracking-widest uppercase text-neutral-300 bg-neutral-950/85 px-3 py-1 rounded-md border border-neutral-700';
    this.setVuLevel(0);
    this.renderLedMeter(0, false);
    this.resetDisplay();
  }

  setModeState(mode) {
    const isIntonate = mode === 'intonate';

    this.dom.btnModeTune.className = !isIntonate
      ? 'px-3 py-1 rounded-md text-xs font-bold transition-all bg-emerald-500 text-slate-950'
      : 'px-3 py-1 rounded-md text-xs font-bold transition-all text-slate-400 hover:text-white';

    this.dom.btnModeIntonate.className = isIntonate
      ? 'px-3 py-1 rounded-md text-xs font-bold transition-all bg-amber-400 text-slate-950'
      : 'px-3 py-1 rounded-md text-xs font-bold transition-all text-slate-400 hover:text-white';

    this.dom.intonatePanel.classList.toggle('hidden', !isIntonate);
    this.dom.intonatePanel.classList.toggle('flex', isIntonate);
  }

  showError(message) {
    this.dom.errorBannerText.textContent = message;
    this.dom.errorBanner.classList.remove('hidden');
  }

  hideError() {
    this.dom.errorBanner.classList.add('hidden');
  }

  resetDisplay() {
    this.dom.ledStringNum.textContent = '-';
    this.dom.ledNoteChar.textContent = '-';
    this.dom.ledNoteChar.className = 'font-led text-6xl font-bold led-red relative z-10 leading-none';
    this.dom.ledSharpBadge.className = 'text-xs font-mono-num font-black px-1 rounded bg-neutral-900 text-neutral-700';
    this.dom.ledFlatBadge.className = 'text-xs font-mono-num font-black px-1 rounded bg-neutral-900 text-neutral-700';
    this.dom.ledCentsVal.textContent = '0c';
    this.dom.ledCentsVal.className = 'font-mono-num text-lg font-extrabold text-neutral-500 block leading-tight';
    this.dom.ledFreqHz.textContent = '--- Hz';
    this.dom.openHoldBar.style.width = '0%';
    this.dom.fret12HoldBar.style.width = '0%';
  }

  updateDisplay(res) {
    const isInTune = Math.abs(res.cents) <= 3.0;
    this.renderLedMeter(res.cents, true);

    this.dom.ledStringNum.textContent = res.stringNumber;
    this.dom.ledNoteChar.textContent = res.noteName;
    this.dom.ledNoteChar.className = isInTune
      ? 'font-led text-6xl font-bold led-green relative z-10 leading-none'
      : 'font-led text-6xl font-bold led-red relative z-10 leading-none';

    this.dom.ledSharpBadge.className =
      res.accidental === '♯'
        ? 'text-xs font-mono-num font-black px-1 rounded bg-red-950 text-red-400 border border-red-600'
        : 'text-xs font-mono-num font-black px-1 rounded bg-neutral-900 text-neutral-700';

    this.dom.ledFlatBadge.className =
      res.accidental === '♭'
        ? 'text-xs font-mono-num font-black px-1 rounded bg-red-950 text-red-400 border border-red-600'
        : 'text-xs font-mono-num font-black px-1 rounded bg-neutral-900 text-neutral-700';

    const roundedCents = Math.round(res.cents);
    const sign = roundedCents > 0 ? '+' : '';
    this.dom.ledCentsVal.textContent = `${sign}${roundedCents}c`;
    this.dom.ledCentsVal.className = isInTune
      ? 'font-mono-num text-lg font-extrabold text-emerald-400 block leading-tight'
      : 'font-mono-num text-lg font-extrabold text-rose-400 block leading-tight';

    this.dom.ledFreqHz.textContent = `${res.measuredFreq.toFixed(1)} Hz`;
  }

  renderIntonation(presetKey, manualLockedStringIdx, intonation) {
    const preset = TUNING_PRESETS[presetKey] || TUNING_PRESETS.standard;
    const idx = manualLockedStringIdx !== null ? manualLockedStringIdx : intonation.activeStringIdx;
    const str = preset.strings[idx] || preset.strings[0];

    this.dom.openTargetHz.textContent = `${str.baseFreq.toFixed(1)}Hz`;
    this.dom.fret12TargetHz.textContent = `${(str.baseFreq * 2).toFixed(1)}Hz`;

    this.dom.btnSlotOpen.className = `bg-neutral-950/90 hover:bg-neutral-900 border rounded-xl p-2 text-left transition-all relative overflow-hidden ${
      intonation.activeSlot === 'open' ? 'border-sky-500/70' : 'border-neutral-800'
    }`;
    this.dom.btnSlotFret12.className = `bg-neutral-950/90 hover:bg-neutral-900 border rounded-xl p-2 text-left transition-all relative overflow-hidden ${
      intonation.activeSlot === 'fret12' ? 'border-amber-500/70' : 'border-neutral-800'
    }`;

    if (intonation.openCents !== null) {
      this.dom.openSlotValue.textContent = `Locked: ${formatCents(intonation.openCents)}`;
      this.dom.openSlotValue.className = 'font-mono-num text-sm font-extrabold text-sky-300 mt-0.5';
      this.dom.openHoldBar.style.width = '100%';
    } else {
      this.dom.openSlotValue.textContent = 'Play open...';
      this.dom.openSlotValue.className = 'font-mono-num text-sm font-extrabold text-neutral-400 mt-0.5';
      const pct = intonation.activeSlot === 'open' ? Math.round(intonation.holdProgress * 100) : 0;
      this.dom.openHoldBar.style.width = `${pct}%`;
    }

    if (intonation.fret12Cents !== null) {
      this.dom.fret12SlotValue.textContent = `Locked: ${formatCents(intonation.fret12Cents)}`;
      this.dom.fret12SlotValue.className = 'font-mono-num text-sm font-extrabold text-amber-300 mt-0.5';
      this.dom.fret12HoldBar.style.width = '100%';
    } else {
      this.dom.fret12SlotValue.textContent = 'Play 12th...';
      this.dom.fret12SlotValue.className = 'font-mono-num text-sm font-extrabold text-neutral-400 mt-0.5';
      const pct = intonation.activeSlot === 'fret12' ? Math.round(intonation.holdProgress * 100) : 0;
      this.dom.fret12HoldBar.style.width = `${pct}%`;
    }

    this.dom.intonateActionText.textContent = intonation.actionText;
    this.dom.intonateActionText.className =
      ACTION_TONE_CLASSES[intonation.actionTone] || ACTION_TONE_CLASSES.neutral;
  }
}