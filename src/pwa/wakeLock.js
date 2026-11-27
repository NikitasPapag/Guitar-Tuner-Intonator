export class WakeLockManager {
  constructor() {
    this.sentinel = null;
    this.shouldHold = false;

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.shouldHold) {
        this.acquire();
      }
    });
  }

  async acquire() {
    this.shouldHold = true;
    if (!('wakeLock' in navigator) || this.sentinel) return;
    try {
      this.sentinel = await navigator.wakeLock.request('screen');
      this.sentinel.addEventListener('release', () => {
        this.sentinel = null;
      });
    } catch {
      // Browser or battery saver denied the wake lock request.
    }
  }

  async release() {
    this.shouldHold = false;
    if (!this.sentinel) return;
    try {
      await this.sentinel.release();
    } catch {
      // Ignore release errors when tab is already inactive.
    } finally {
      this.sentinel = null;
    }
  }
}