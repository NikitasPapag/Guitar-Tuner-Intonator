export const NOTE_NAMES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const DSP_CONFIG = {
  fftSize: 8192,
  correlationWindow: 4096,
  maxLag: 1200,
  hpfHz: 42,
  hpfQ: 0.5,
  lpfTuneHz: 900,
  lpfIntonateHz: 1500,
  yinThreshold: 0.16,
  yinFallbackThreshold: 0.30,
  medianWindow: 7,
  emaAlpha: 0.24,
  switchConfirmFrames: 5,
  hysteresisCents: 68,
  minClarity: 0.76,
  displayMinClarity: 0.72,
  pluckDisplayGateMs: 45,
  attackGateMs: 220,
  sustainMaxDeltaCents: 1.8,
  rmsGate: 0.0028,
  idleTimeoutMs: 1200,
};

export const TUNING_PRESETS = {
  standard: {
    useFlats: false,
    strings: [
      { index: 0, number: 6, note: 'E', acc: '',  octave: 2, baseFreq: 82.41 },
      { index: 1, number: 5, note: 'A', acc: '',  octave: 2, baseFreq: 110.00 },
      { index: 2, number: 4, note: 'D', acc: '',  octave: 3, baseFreq: 146.83 },
      { index: 3, number: 3, note: 'G', acc: '',  octave: 3, baseFreq: 196.00 },
      { index: 4, number: 2, note: 'B', acc: '',  octave: 3, baseFreq: 246.94 },
      { index: 5, number: 1, note: 'E', acc: '',  octave: 4, baseFreq: 329.63 },
    ],
  },
  drop_d: {
    useFlats: false,
    strings: [
      { index: 0, number: 6, note: 'D', acc: '',  octave: 2, baseFreq: 73.42 },
      { index: 1, number: 5, note: 'A', acc: '',  octave: 2, baseFreq: 110.00 },
      { index: 2, number: 4, note: 'D', acc: '',  octave: 3, baseFreq: 146.83 },
      { index: 3, number: 3, note: 'G', acc: '',  octave: 3, baseFreq: 196.00 },
      { index: 4, number: 2, note: 'B', acc: '',  octave: 3, baseFreq: 246.94 },
      { index: 5, number: 1, note: 'E', acc: '',  octave: 4, baseFreq: 329.63 },
    ],
  },
  eb_standard: {
    useFlats: true,
    strings: [
      { index: 0, number: 6, note: 'E', acc: '♭', octave: 2, baseFreq: 77.78 },
      { index: 1, number: 5, note: 'A', acc: '♭', octave: 2, baseFreq: 103.83 },
      { index: 2, number: 4, note: 'D', acc: '♭', octave: 3, baseFreq: 138.59 },
      { index: 3, number: 3, note: 'G', acc: '♭', octave: 3, baseFreq: 185.00 },
      { index: 4, number: 2, note: 'B', acc: '♭', octave: 3, baseFreq: 233.08 },
      { index: 5, number: 1, note: 'E', acc: '♭', octave: 4, baseFreq: 311.13 },
    ],
  },
  d_standard: {
    useFlats: false,
    strings: [
      { index: 0, number: 6, note: 'D', acc: '',  octave: 2, baseFreq: 73.42 },
      { index: 1, number: 5, note: 'G', acc: '',  octave: 2, baseFreq: 98.00 },
      { index: 2, number: 4, note: 'C', acc: '',  octave: 3, baseFreq: 130.81 },
      { index: 3, number: 3, note: 'F', acc: '',  octave: 3, baseFreq: 174.61 },
      { index: 4, number: 2, note: 'A', acc: '',  octave: 3, baseFreq: 220.00 },
      { index: 5, number: 1, note: 'D', acc: '',  octave: 4, baseFreq: 293.66 },
    ],
  },
  open_g: {
    useFlats: false,
    strings: [
      { index: 0, number: 6, note: 'D', acc: '',  octave: 2, baseFreq: 73.42 },
      { index: 1, number: 5, note: 'G', acc: '',  octave: 2, baseFreq: 98.00 },
      { index: 2, number: 4, note: 'D', acc: '',  octave: 3, baseFreq: 146.83 },
      { index: 3, number: 3, note: 'G', acc: '',  octave: 3, baseFreq: 196.00 },
      { index: 4, number: 2, note: 'B', acc: '',  octave: 3, baseFreq: 246.94 },
      { index: 5, number: 1, note: 'D', acc: '',  octave: 4, baseFreq: 293.66 },
    ],
  },
  open_d: {
    useFlats: false,
    strings: [
      { index: 0, number: 6, note: 'D', acc: '',  octave: 2, baseFreq: 73.42 },
      { index: 1, number: 5, note: 'A', acc: '',  octave: 2, baseFreq: 110.00 },
      { index: 2, number: 4, note: 'D', acc: '',  octave: 3, baseFreq: 146.83 },
      { index: 3, number: 3, note: 'F', acc: '♯', octave: 3, baseFreq: 185.00 },
      { index: 4, number: 2, note: 'A', acc: '',  octave: 3, baseFreq: 220.00 },
      { index: 5, number: 1, note: 'D', acc: '',  octave: 4, baseFreq: 293.66 },
    ],
  },
  dadgad: {
    useFlats: false,
    strings: [
      { index: 0, number: 6, note: 'D', acc: '',  octave: 2, baseFreq: 73.42 },
      { index: 1, number: 5, note: 'A', acc: '',  octave: 2, baseFreq: 110.00 },
      { index: 2, number: 4, note: 'D', acc: '',  octave: 3, baseFreq: 146.83 },
      { index: 3, number: 3, note: 'G', acc: '',  octave: 3, baseFreq: 196.00 },
      { index: 4, number: 2, note: 'A', acc: '',  octave: 3, baseFreq: 220.00 },
      { index: 5, number: 1, note: 'D', acc: '',  octave: 4, baseFreq: 293.66 },
    ],
  },
};