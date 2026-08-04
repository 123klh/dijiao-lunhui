/* =====================================================================
   audio.js — WebAudio 程序合成音效（无任何外部音频文件）
   ===================================================================== */
(function () {
  'use strict';

  const Sfx = {
    ctx: null, master: null, muted: false, ready: false,

    init() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.26;
        this.master.connect(this.ctx.destination);
        this.ready = true;
      } catch (e) { this.ready = false; }
    },
    resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
    toggle() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.26; return !this.muted; },

    _env(node, t, a, d, peak) {
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
      node.connect(g); g.connect(this.master);
      return g;
    },

    /** 单音 */
    tone(freq, dur, type, vol, slideTo, delay) {
      if (!this.ready || this.muted) return;
      const t = this.ctx.currentTime + (delay || 0);
      const o = this.ctx.createOscillator();
      o.type = type || 'square';
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      this._env(o, t, 0.005, dur, vol == null ? .3 : vol);
      o.start(t); o.stop(t + dur + .05);
    },

    /** 噪声 burst */
    noise(dur, vol, filterFreq, q, slideTo, delay) {
      if (!this.ready || this.muted) return;
      const t = this.ctx.currentTime + (delay || 0);
      const n = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, Math.max(1, n), this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const src = this.ctx.createBufferSource(); src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.setValueAtTime(filterFreq || 800, t);
      f.Q.value = q || 1;
      if (slideTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t + dur);
      src.connect(f);
      this._env(f, t, 0.004, dur, vol == null ? .3 : vol);
      src.start(t);
    },

    /* ------------------------- 具体音效 ------------------------- */
    shoot()      { this.tone(720, .07, 'triangle', .16, 300); this.noise(.05, .07, 1800, 1.4, 700); },
    shootBig()   { this.tone(220, .18, 'sawtooth', .2, 70); this.noise(.16, .14, 500, 1.1, 120); },
    laser()      { this.tone(120, .3, 'sawtooth', .22, 60); this.noise(.3, .16, 340, .8, 90); },
    hitEnemy()   { this.noise(.07, .22, 420, 1.6, 160); this.tone(180, .05, 'square', .1, 90); },
    enemyDie()   { this.noise(.2, .3, 260, 1.1, 70); this.tone(140, .16, 'sawtooth', .13, 46); },
    hurt()       { this.tone(300, .22, 'sawtooth', .3, 70); this.noise(.2, .22, 300, 1, 90); },
    heal()       { this.tone(520, .1, 'sine', .22); this.tone(780, .12, 'sine', .2, null, .08); this.tone(1040, .16, 'sine', .16, null, .16); },
    doorOpen()   { this.noise(.28, .2, 220, .7, 90); this.tone(90, .22, 'square', .1, 50); },
    doorEnter()  { this.noise(.14, .12, 500, .8, 200); },
    pickup()     { this.tone(660, .08, 'square', .2); this.tone(880, .1, 'square', .18, null, .07); this.tone(1180, .16, 'square', .16, null, .15); },
    item()       { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, .2, 'triangle', .19, null, i * .085)); },
    explode()    { this.noise(.44, .38, 180, .6, 46); this.tone(70, .34, 'sawtooth', .22, 28); },
    bossRoar()   { this.tone(84, .62, 'sawtooth', .3, 40); this.noise(.6, .26, 200, .5, 60); this.tone(126, .5, 'square', .14, 52, .06); },
    bossDie()    { this.noise(.8, .4, 200, .5, 40); this.tone(120, .7, 'sawtooth', .26, 30);
                   [392, 330, 262].forEach((f, i) => this.tone(f, .34, 'triangle', .14, null, .3 + i * .14)); },
    clear()      { [523, 784].forEach((f, i) => this.tone(f, .2, 'triangle', .16, null, i * .1)); },
    die()        { [330, 262, 196, 147].forEach((f, i) => this.tone(f, .5, 'sawtooth', .2, null, i * .19)); this.noise(.5, .2, 200, .6, 60); },
    win()        { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, .42, 'triangle', .2, null, i * .14)); },
    descend()    { this.tone(300, .5, 'sine', .2, 90); this.noise(.5, .2, 400, .6, 100); },
    charge()     { this.tone(200, .5, 'sawtooth', .1, 620); },
    step()       { this.noise(.04, .05, 900, 2); },
    stomp()      { this.noise(.3, .3, 140, .7, 50); this.tone(60, .26, 'square', .2, 30); },
    ui()         { this.tone(560, .05, 'square', .14); },
  };

  window.Sfx = Sfx;
})();
