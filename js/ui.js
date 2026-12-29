export function createUI(THREE, camera, player, npcs, audio, callbacks = {}) {
  const hud = document.querySelector('#hud');
  const start = document.querySelector('#start-screen');
  const loading = document.querySelector('#loading');
  const prompt = document.querySelector('#interaction-prompt');
  const dialogue = document.querySelector('#dialogue');
  const speedometer = document.querySelector('#speedometer');
  const speedValue = document.querySelector('#speed-value');
  const missionTitle = document.querySelector('#mission-title');
  const missionText = document.querySelector('#mission-text');
  const missionDistance = document.querySelector('#mission-distance');
  const radar = document.querySelector('#radar');
  const ctx = radar.getContext('2d');
  const wantedStars = [...document.querySelectorAll('.wanted-stars span')];
  const controlsPanel = document.querySelector('#controls-panel');
  const controlsButton = document.querySelector('#controls-toggle');
  const muteButton = document.querySelector('#mute-toggle');
  const weatherButton = document.querySelector('#weather-quick');
  const pauseMuteButton = document.querySelector('#pause-mute-toggle');
  const menuRainButton = document.querySelector('#rain-toggle-menu');
  const fpsReadout = document.querySelector('#fps-readout');
  const worldTime = document.querySelector('#world-time');
  const worldWeather = document.querySelector('#world-weather');
  const pauseMenu = document.querySelector('#pause-menu');
  const qualityButtons = [...document.querySelectorAll('[data-quality]')];
  const completeCard = document.querySelector('#mission-complete');
  let started = false, paused = false, activeDialogue = null, bannerTimeout = 0;
  let quality = callbacks.quality || 'medium';
  let rainingState = null;
  let fps = 0, fpsFrames = 0, fpsElapsed = 0;
  let resetConfirmTimeout = 0;

  document.querySelector('#play-button').addEventListener('click', () => {
    started = true;
    start.classList.add('dismissed');
    hud.classList.remove('hidden');
    resize();
    audio.unlock();
    callbacks.onStart?.();
  });
  function toggleControls(force) {
    const open = force ?? controlsPanel.classList.contains('hidden');
    controlsPanel.classList.toggle('hidden', !open);
    controlsButton.setAttribute('aria-expanded', String(open));
  }
  function setMuted(muted) {
    const label = muted ? 'AUDIO OFF' : 'AUDIO ON';
    muteButton.textContent = label;
    muteButton.setAttribute('aria-pressed', String(muted));
    pauseMuteButton.textContent = label;
  }
  function setRainState(raining) {
    raining = Boolean(raining);
    if (rainingState === raining) return raining;
    rainingState = raining;
    const label = raining ? '🌧 RAIN ON' : '☀ CLEAR';
    weatherButton.textContent = label;
    weatherButton.setAttribute('aria-pressed', String(raining));
    menuRainButton.textContent = raining ? 'RAIN: ON' : 'RAIN: OFF';
  }
  function setQuality(value) {
    quality = value;
    qualityButtons.forEach(button => {
      const selected = button.dataset.quality === quality;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    fpsReadout.textContent = `FPS ${fps || '--'} · ${quality.toUpperCase()}`;
  }
  function togglePause(force) {
    if (!started) return;
    paused = force ?? !paused;
    pauseMenu.classList.toggle('hidden', !paused);
    controlsPanel.classList.add('hidden');
    controlsButton.setAttribute('aria-expanded', 'false');
    callbacks.onPauseChange?.(paused);
    if (paused) document.querySelector('#resume-button').focus();
  }
  controlsButton.addEventListener('click', () => toggleControls());
  muteButton.addEventListener('click', () => {
    const muted = audio.toggleMute();
    setMuted(muted);
    callbacks.onMuteChange?.(muted);
  });
  weatherButton.addEventListener('click', () => setRainState(callbacks.onRainToggle?.()));
  document.querySelector('#pause-toggle').addEventListener('click', () => togglePause(true));
  document.querySelector('#resume-button').addEventListener('click', () => togglePause(false));
  pauseMuteButton.addEventListener('click', () => {
    const muted = audio.toggleMute();
    setMuted(muted);
    callbacks.onMuteChange?.(muted);
  });
  document.querySelector('#time-skip').addEventListener('click', () => callbacks.onTimeSkip?.());
  menuRainButton.addEventListener('click', () => setRainState(callbacks.onRainToggle?.()));
  qualityButtons.forEach(button => button.addEventListener('click', () => {
    setQuality(callbacks.onQualityChange?.(button.dataset.quality) || button.dataset.quality);
  }));
  document.querySelector('#reset-progress').addEventListener('click', event => {
    const button = event.currentTarget;
    if (button.dataset.confirm !== 'true') {
      button.dataset.confirm = 'true';
      button.textContent = 'CONFIRM RESET?';
      window.clearTimeout(resetConfirmTimeout);
      resetConfirmTimeout = window.setTimeout(() => {
        button.dataset.confirm = 'false';
        button.textContent = 'RESET PROGRESS';
      }, 3500);
      return;
    }
    window.clearTimeout(resetConfirmTimeout);
    button.dataset.confirm = 'false';
    button.textContent = 'RESET PROGRESS';
    callbacks.onResetProgress?.();
  });
  window.addEventListener('keydown', event => {
    if (!started) return;
    if (event.code === 'Escape' || event.code === 'KeyP') {
      event.preventDefault();
      togglePause();
    } else if (event.code === 'KeyC' && !event.repeat) {
      toggleControls();
    }
  });

  const resize = () => {
    const ratio = window.devicePixelRatio || 1;
    const size = radar.clientWidth || Number.parseFloat(getComputedStyle(radar).width) || 166;
    radar.width = Math.round(size * ratio);
    radar.height = Math.round(size * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  window.addEventListener('resize', resize);
  resize();
  setMuted(audio.muted);
  setRainState(Boolean(callbacks.raining));
  setQuality(quality);

  function showDialogue(person) {
    activeDialogue = person;
    document.querySelector('#dialogue-name').textContent = person.name;
    document.querySelector('#dialogue-text').textContent = person.line;
    dialogue.classList.remove('hidden');
    prompt.classList.add('hidden');
  }
  function hideDialogue() {
    activeDialogue = null;
    dialogue.classList.add('hidden');
  }
  function showMissionComplete(result) {
    window.clearTimeout(bannerTimeout);
    completeCard.classList.remove('failed');
    document.querySelector('#mission-complete-label').textContent = 'MISSION PASSED';
    document.querySelector('#mission-complete-title').textContent = result.title;
    document.querySelector('#mission-reward').textContent = `+$${result.reward} REWARD  ·  ${result.score.toLocaleString()} TOTAL SCORE`;
    completeCard.classList.remove('hidden');
    bannerTimeout = window.setTimeout(() => completeCard.classList.add('hidden'), 3800);
  }
  function showMissionFailure(title) {
    window.clearTimeout(bannerTimeout);
    completeCard.classList.add('failed');
    document.querySelector('#mission-complete-label').textContent = 'TARGET LOST';
    document.querySelector('#mission-complete-title').textContent = title;
    document.querySelector('#mission-reward').textContent = 'Return to the rival crew to restart the intercept.';
    completeCard.classList.remove('hidden');
    bannerTimeout = window.setTimeout(() => {
      completeCard.classList.add('hidden');
      completeCard.classList.remove('failed');
    }, 4200);
  }
  function showNotice(title) {
    window.clearTimeout(bannerTimeout);
    completeCard.classList.remove('failed');
    document.querySelector('#mission-complete-label').textContent = 'OBJECTIVE UPDATED';
    document.querySelector('#mission-complete-title').textContent = title;
    document.querySelector('#mission-reward').textContent = '';
    completeCard.classList.remove('hidden');
    bannerTimeout = window.setTimeout(() => completeCard.classList.add('hidden'), 2600);
  }

  function npcTag(name) {
    if (name === 'President Alen') return 'ffd05d';
    if (['Mathan', 'Asteroid', 'Frank Boy'].includes(name)) return 'ff5353';
    return name === 'Adwaid' ? '68f0ba' : '5ee5ce';
  }

  function drawRadar(position, yaw, waypoint, chase) {
    const w = radar.clientWidth, h = radar.clientHeight;
    const cx = w / 2, cy = h / 2, radius = w / 2;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, radius - 2, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = 'rgba(19,31,33,.94)';
    ctx.fillRect(0, 0, w, h);
    const scale = radius / 54;
    const line = (x1, z1, x2, z2, color, width) => {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
      ctx.moveTo(cx + (x1 - position.x) * scale, cy + (z1 - position.z) * scale);
      ctx.lineTo(cx + (x2 - position.x) * scale, cy + (z2 - position.z) * scale);
      ctx.stroke();
    };
    line(-128, 0, 128, 0, 'rgba(206,208,185,.37)', 3);
    line(-28, -128, -28, 128, 'rgba(206,208,185,.37)', 3);
    line(55, -128, 55, 128, 'rgba(231,197,106,.65)', 5);
    ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1;
    for (const r of [radius * .33, radius * .66]) {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    }
    for (const npc of npcs.items) {
      const dx = (npc.root.position.x - position.x) * scale;
      const dz = (npc.root.position.z - position.z) * scale;
      if (Math.hypot(dx, dz) > radius - 7) continue;
      ctx.beginPath();
      ctx.fillStyle = `#${npcTag(npc.name)}`;
      ctx.arc(cx + dx, cy + dz, npc.name === 'President Alen' ? 4.5 : 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
    if (waypoint) {
      const dx = (waypoint.x - position.x) * scale;
      const dz = (waypoint.z - position.z) * scale;
      if (Math.hypot(dx, dz) < radius - 7) {
        const pulse = 5 + (Math.sin(performance.now() * .008) + 1) * 1.5;
        ctx.beginPath(); ctx.strokeStyle = 'rgba(255,199,83,.45)'; ctx.lineWidth = 2;
        ctx.arc(cx + dx, cy + dz, pulse + 3, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.fillStyle = '#ffd05d';
        ctx.arc(cx + dx, cy + dz, pulse / 2, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (chase) {
      const dx = (chase.x - position.x) * scale;
      const dz = (chase.z - position.z) * scale;
      const pulse = 3 + (Math.sin(performance.now() * .012) + 1) * 1.8;
      if (Math.hypot(dx, dz) < radius - 5) {
        ctx.beginPath(); ctx.fillStyle = 'rgba(255,69,69,.35)';
        ctx.arc(cx + dx, cy + dz, pulse + 4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.fillStyle = '#ff4c4c';
        ctx.arc(cx + dx, cy + dz, pulse, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.translate(cx, cy);
    ctx.rotate(-yaw);
    ctx.fillStyle = '#f8f4e9';
    ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 4); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function update({ position, yaw, near, vehicle, speed, mission, wanted, chase, weather, dt }) {
    loading.classList.add('done');
    if (!started) return;
    missionTitle.textContent = mission.title;
    missionText.textContent = mission.objective;
    missionDistance.textContent = mission.distance === null ? '' : `${mission.distance} M TO WAYPOINT`;
    wantedStars.forEach((star, index) => star.classList.toggle('active', index < wanted));
    worldTime.textContent = `${weather.timeString} · ${weather.phase}`;
    worldWeather.textContent = `${weather.weatherIcon} ${weather.weatherLabel}`;
    setRainState(weather.raining);
    if (activeDialogue && near !== activeDialogue && near !== null) hideDialogue();
    if (!activeDialogue) {
      if (vehicle) prompt.textContent = 'E  EXIT VEHICLE';
      else if (near?.line) prompt.textContent = 'E  TALK';
      else if (near) prompt.textContent = 'E  ENTER VEHICLE';
      prompt.classList.toggle('hidden', !near);
    }
    speedometer.classList.toggle('hidden', !vehicle);
    if (vehicle) speedValue.textContent = String(speed);
    fpsElapsed += dt;
    fpsFrames++;
    if (fpsElapsed >= .5) {
      fps = Math.round(fpsFrames / fpsElapsed);
      fpsFrames = 0;
      fpsElapsed = 0;
      fpsReadout.textContent = `FPS ${fps} · ${quality.toUpperCase()}`;
    }
    drawRadar(position, yaw, mission.waypoint, chase);
  }

  return {
    get started() { return started; },
    get paused() { return paused; },
    get dialogueOpen() { return Boolean(activeDialogue); },
    showDialogue, hideDialogue, showMissionComplete, showMissionFailure, showNotice, update,
    setMuted, setRainState, setQuality,
    setPaused(value) { togglePause(value); }
  };
}
