import { DSP_CONFIG } from '../config/tunings.js';

export class YinDetector {
  constructor() {
    this.diff = new Float32Array(DSP_CONFIG.maxLag + 2);
    this.cmndf = new Float32Array(DSP_CONFIG.maxLag + 2);
  }

  detect(buf, sampleRate, { minFreq, maxFreq, allowSubHarmonicCheck }) {
    const size = buf.length;
    const minLag = Math.max(4, Math.floor(sampleRate / maxFreq));
    const maxLag = Math.min(DSP_CONFIG.maxLag, Math.ceil(sampleRate / minFreq));
    const windowSize = Math.min(DSP_CONFIG.correlationWindow, size - maxLag - 2);
    const startOffset = Math.max(0, size - (windowSize + maxLag + 2));

    let mean = 0;
    for (let i = 0; i < windowSize; i++) {
      mean += buf[startOffset + i];
    }
    mean /= windowSize;

    let rms = 0;
    for (let i = 0; i < windowSize; i++) {
      const sample = buf[startOffset + i] - mean;
      rms += sample * sample;
    }
    rms = Math.sqrt(rms / windowSize);

    if (rms < DSP_CONFIG.rmsGate) {
      return { freq: -1, rms, clarity: 0 };
    }

    const { diff, cmndf } = this;
    diff[0] = 0;
    cmndf[0] = 1;

    let runningSum = 0;
    for (let tau = 1; tau <= maxLag + 1; tau++) {
      let diffSum = 0;
      for (let i = 0; i < windowSize; i++) {
        const delta = buf[startOffset + i] - buf[startOffset + i + tau];
        diffSum += delta * delta;
      }
      diff[tau] = diffSum;
      runningSum += diffSum;
      cmndf[tau] = runningSum > 1e-12 ? (diffSum * tau) / runningSum : 1;
    }

    let searchStart = minLag;
    while (searchStart < maxLag && cmndf[searchStart] < 0.25 && cmndf[searchStart + 1] > cmndf[searchStart]) {
      searchStart++;
    }

    let bestTau = this.#findBestTau(cmndf, searchStart, maxLag);
    if (bestTau === -1) {
      return { freq: -1, rms, clarity: 0 };
    }

    if (allowSubHarmonicCheck) {
      bestTau = this.#resolveLowFundamental(cmndf, bestTau, searchStart, maxLag, minFreq, sampleRate);
    }

    const clarity = Math.max(0, Math.min(1, 1 - cmndf[bestTau]));
    const refinedTau = this.#refineOnRawDifference(diff, bestTau, searchStart, maxLag);

    return {
      freq: sampleRate / refinedTau,
      rms,
      clarity,
    };
  }

  #findBestTau(cmndf, searchStart, maxLag) {
    for (let tau = searchStart; tau <= maxLag; tau++) {
      if (cmndf[tau] < DSP_CONFIG.yinThreshold) {
        while (tau + 1 <= maxLag && cmndf[tau + 1] <= cmndf[tau]) {
          tau++;
        }
        return tau;
      }
    }

    let minVal = 1;
    let minIdx = -1;
    for (let tau = searchStart; tau <= maxLag; tau++) {
      if (cmndf[tau] < minVal) {
        minVal = cmndf[tau];
        minIdx = tau;
      }
    }
    return minIdx !== -1 && minVal < DSP_CONFIG.yinFallbackThreshold ? minIdx : -1;
  }

  #resolveLowFundamental(cmndf, bestTau, searchStart, maxLag, minFreq, sampleRate) {
    const subFreq = (sampleRate / bestTau) * 0.5;
    if (subFreq < minFreq || subFreq >= 125 || bestTau * 2 > maxLag) {
      return bestTau;
    }

    const doubleTau = bestTau * 2;
    const start = Math.max(searchStart, doubleTau - 4);
    const end = Math.min(maxLag, doubleTau + 4);

    let subMinVal = 1;
    let subMinTau = -1;
    for (let t = start; t <= end; t++) {
      if (cmndf[t] < subMinVal) {
        subMinVal = cmndf[t];
        subMinTau = t;
      }
    }

    const midTau = Math.round(bestTau * 1.5);
    const midVal = midTau <= maxLag ? cmndf[midTau] : 0;

    if (subMinTau !== -1 && subMinVal < 0.22 && midVal > 0.45 && subMinVal < cmndf[bestTau] * 0.85) {
      return subMinTau;
    }
    return bestTau;
  }

  #refineOnRawDifference(diff, bestTau, searchStart, maxLag) {
    // Interpolating on raw d[tau] avoids the upward frequency bias CMNDF introduces at large lags.
    let tau = bestTau;
    if (tau > searchStart && tau < maxLag) {
      if (diff[tau - 1] < diff[tau] && diff[tau - 1] <= diff[tau + 1]) {
        tau -= 1;
      } else if (diff[tau + 1] < diff[tau] && diff[tau + 1] < diff[tau - 1]) {
        tau += 1;
      }
    }

    if (tau <= 1 || tau > maxLag) return tau;

    const s0 = diff[tau - 1];
    const s1 = diff[tau];
    const s2 = diff[tau + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (Math.abs(denom) <= 1e-9) return tau;

    const delta = (s2 - s0) / denom;
    return Math.abs(delta) < 1 ? tau + delta : tau;
  }
}