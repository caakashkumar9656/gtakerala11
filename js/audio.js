export function createAudio(assets) {
  let context = null;
  let master = null;
  let engineGain = null;
  let engineOscillator = null;
  let sirenOscillator = null;
  let sirenLfo = null;
  let sirenGain = null;
  let ambientGain = null;
  let muted = false;
  let sirenOn = false;
  let rainOn = false;
  let rainSource = null;
  let rainGain = null;
  const external = new Map();
  const externalElements = new Map();

  for (const name of ['siren', 'horn', 'engine', 'ambient']) {
    const pending = assets.loadAudio(name);
    external.set(name, pending);
    pending.then(element => { if (element) externalElements.set(name, element); });
  }

  function unlock() {
    if (!context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      context = new AudioContextClass();
      master = context.createGain();
      master.gain.value = muted ? 0 : .72;
      master.connect(context.destination);

      const engineFilter = context.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 700;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      engineOscillator = context.createOscillator();
      engineOscillator.type = 'sawtooth';
      engineOscillator.frequency.value = 65;
      engineOscillator.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);
      engineOscillator.start();

      ambientGain = context.createGain();
      ambientGain.gain.value = .018;
      const ambient = context.createOscillator();
      ambient.type = 'sine';
      ambient.frequency.value = 55;
      ambient.connect(ambientGain);
      ambientGain.connect(master);
      ambient.start();
      if (rainOn) startRainNoise();
    }
    if (context.state === 'suspended') context.resume();
    playExternal('ambient', true);
  }

  function playExternal(name, loop = false) {
    const pending = external.get(name);
    if (!pending) return false;
    pending.then(element => {
      if (!element || !context) return;
      element.loop = loop;
      element.volume = muted ? 0 : .45;
      if (!loop) element.currentTime = 0;
      element.play().catch(() => {});
    });
    return true;
  }

  function tone(frequency, duration, type = 'sine', volume = .12, endFrequency = frequency) {
    if (!context || !master) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, context.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), context.currentTime + duration);
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start();
    oscillator.stop(context.currentTime + duration);
  }

  function toggleSiren(enabled) {
    if (!context) return;
    sirenOn = Boolean(enabled);
    if (sirenOn) {
      const pending = external.get('siren');
      pending?.then(element => {
        if (sirenOn && element) {
          element.loop = true;
          element.volume = muted ? 0 : .55;
          element.play().catch(() => startSynthSiren());
        } else if (sirenOn) startSynthSiren();
      });
    } else {
      external.get('siren')?.then(element => { if (element) element.pause(); });
      stopSynthSiren();
    }
  }

  function startSynthSiren() {
    if (!context || sirenOscillator) return;
    sirenOscillator = context.createOscillator();
    sirenLfo = context.createOscillator();
    sirenGain = context.createGain();
    const depth = context.createGain();
    sirenOscillator.type = 'sawtooth';
    sirenOscillator.frequency.value = 620;
    sirenLfo.type = 'sine';
    sirenLfo.frequency.value = 1.15;
    depth.gain.value = 270;
    sirenLfo.connect(depth);
    depth.connect(sirenOscillator.frequency);
    sirenGain.gain.value = muted ? 0 : .1;
    sirenOscillator.connect(sirenGain);
    sirenGain.connect(master);
    sirenOscillator.start();
    sirenLfo.start();
  }

  function stopSynthSiren() {
    if (!sirenOscillator) return;
    sirenOscillator.stop();
    sirenLfo.stop();
    sirenOscillator.disconnect();
    sirenLfo.disconnect();
    sirenGain.disconnect();
    sirenOscillator = sirenLfo = sirenGain = null;
  }

  function startRainNoise() {
    if (!context || rainSource) return;
    const frameCount = context.sampleRate * 2;
    const buffer = context.createBuffer(1, frameCount, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) samples[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const highPass = context.createBiquadFilter();
    highPass.type = 'highpass';
    highPass.frequency.value = 160;
    const lowPass = context.createBiquadFilter();
    lowPass.type = 'lowpass';
    lowPass.frequency.value = 1450;
    rainGain = context.createGain();
    rainGain.gain.value = muted ? 0 : .065;
    source.connect(highPass);
    highPass.connect(lowPass);
    lowPass.connect(rainGain);
    rainGain.connect(master);
    source.start();
    rainSource = source;
  }

  function stopRainNoise() {
    if (!rainSource) return;
    rainSource.stop();
    rainSource.disconnect();
    rainSource = null;
    rainGain?.disconnect();
    rainGain = null;
  }

  function setRain(enabled) {
    rainOn = Boolean(enabled);
    if (rainOn) startRainNoise();
    else stopRainNoise();
  }

  function horn() {
    if (!context) return;
    external.get('horn')?.then(element => {
      if (element) {
        element.currentTime = 0;
        element.volume = muted ? 0 : .55;
        element.play().catch(() => fallbackHorn());
      } else fallbackHorn();
    });
  }

  function fallbackHorn() {
    tone(210, .42, 'square', .1, 180);
    tone(280, .42, 'sawtooth', .055, 250);
  }

  function setEngine(vehicle, speedKmh) {
    if (!context || !engineGain || !engineOscillator) return;
    const speed = Math.max(0, Math.min(100, speedKmh));
    engineGain.gain.setTargetAtTime(vehicle ? .025 + speed / 1800 : 0, context.currentTime, .12);
    engineOscillator.frequency.setTargetAtTime(vehicle ? 48 + speed * 2.1 : 48, context.currentTime, .12);
    const element = externalElements.get('engine');
    if (!element) return;
    element.loop = true;
    element.playbackRate = .75 + speed / 80;
    element.volume = vehicle && !muted ? Math.min(.28, speed / 180) : 0;
    if (vehicle && element.paused) element.play().catch(() => {});
    if (!vehicle && !element.paused) element.pause();
  }

  function missionComplete() {
    if (!context) return;
    tone(660, .18, 'sine', .13, 880);
    window.setTimeout(() => tone(880, .32, 'sine', .13, 1120), 130);
  }

  function dialogue() {
    if (context) tone(580, .08, 'sine', .045, 420);
  }

  function setMuted(value) {
    muted = Boolean(value);
    if (master && context) {
      master.gain.setTargetAtTime(muted ? 0 : .72, context.currentTime, .025);
      if (rainGain) rainGain.gain.setTargetAtTime(muted ? 0 : .065, context.currentTime, .025);
      if (sirenGain) sirenGain.gain.setTargetAtTime(muted ? 0 : .1, context.currentTime, .025);
    }
    for (const pending of external.values()) pending.then(element => {
      if (element) element.volume = muted ? 0 : .5;
    });
    return muted;
  }

  return {
    unlock, toggleSiren, horn, setEngine, setRain, setMuted, missionComplete, dialogue,
    toggleMute() { return setMuted(!muted); },
    get muted() { return muted; },
    get sirenOn() { return sirenOn; }
  };
}
