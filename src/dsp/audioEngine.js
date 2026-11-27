import { DSP_CONFIG } from '../config/tunings.js';

export class AudioEngine {
  constructor() {
    this.isActive = false;
    this.audioCtx = null;
    this.micStream = null;
    this.sourceNode = null;
    this.highpassFilter = null;
    this.gainNode = null;
    this.lowpassFilter = null;
    this.analyser = null;
    this.timeDomainBuffer = null;
  }

  get sampleRate() {
    return this.audioCtx ? this.audioCtx.sampleRate : 44100;
  }

  async listInputDevices() {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices.filter((d) => d.kind === 'audioinput');
    } catch {
      return [];
    }
  }

  async start({ deviceId = '', gain = 3.5, mode = 'tune' }) {
    if (this.micStream) {
      this.micStream.getTracks().forEach((track) => track.stop());
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: deviceId ? { exact: deviceId } : undefined,
          echoCancellation: false,
          autoGainControl: false,
          noiseSuppression: false,
          channelCount: 1,
        },
      });
    } catch {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: deviceId ? { deviceId: { ideal: deviceId } } : true,
      });
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!this.audioCtx) this.audioCtx = new AudioCtx();
    if (this.audioCtx.state === 'suspended') await this.audioCtx.resume();

    const source = this.audioCtx.createMediaStreamSource(stream);

    // 42 Hz HPF (Q = 0.5) strips room rumble without attenuating low E2 (82.4 Hz) or Drop D2 (73.4 Hz).
    const highpass = this.audioCtx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = DSP_CONFIG.hpfHz;
    highpass.Q.value = DSP_CONFIG.hpfQ;

    const gainNode = this.audioCtx.createGain();
    gainNode.gain.value = gain;

    const lowpass = this.audioCtx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = mode === 'intonate' ? DSP_CONFIG.lpfIntonateHz : DSP_CONFIG.lpfTuneHz;
    lowpass.Q.value = 0.7071;

    const analyser = this.audioCtx.createAnalyser();
    analyser.fftSize = DSP_CONFIG.fftSize;
    analyser.smoothingTimeConstant = 0;

    source.connect(highpass);
    highpass.connect(gainNode);
    gainNode.connect(lowpass);
    lowpass.connect(analyser);

    this.micStream = stream;
    this.sourceNode = source;
    this.highpassFilter = highpass;
    this.gainNode = gainNode;
    this.lowpassFilter = lowpass;
    this.analyser = analyser;
    this.timeDomainBuffer = new Float32Array(analyser.fftSize);
    this.isActive = true;
  }

  stop() {
    if (this.micStream) {
      this.micStream.getTracks().forEach((track) => track.stop());
      this.micStream = null;
    }
    this.isActive = false;
  }

  setGain(gain) {
    if (this.gainNode) {
      this.gainNode.gain.value = gain;
    }
  }

  setMode(mode) {
    if (this.lowpassFilter && this.audioCtx) {
      const cutoff = mode === 'intonate' ? DSP_CONFIG.lpfIntonateHz : DSP_CONFIG.lpfTuneHz;
      this.lowpassFilter.frequency.setTargetAtTime(cutoff, this.audioCtx.currentTime, 0.015);
    }
  }

  readTimeDomainData() {
    if (!this.isActive || !this.analyser || !this.timeDomainBuffer) return null;
    this.analyser.getFloatTimeDomainData(this.timeDomainBuffer);
    return this.timeDomainBuffer;
  }
}