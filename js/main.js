import * as THREE from 'three';
import { createAssetManager } from './assets.js';
import { createAudio } from './audio.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { createVehicles } from './vehicles.js';
import { createNPCs } from './npcs.js';
import { createAI } from './ai.js';
import { createMissions } from './missions.js';
import { createTraffic } from './traffic.js';
import { createWeather } from './weather.js';
import { createStorage } from './storage.js';
import { createUI } from './ui.js';

const QUALITY = {
  low: { pixelRatio: 1, shadowSize: 512 },
  medium: { pixelRatio: 1.5, shadowSize: 1024 },
  high: { pixelRatio: 2, shadowSize: 2048 }
};
const storage = createStorage();
const saved = storage.load();
let quality = QUALITY[saved.quality] ? saved.quality : 'medium';

const host = document.querySelector('#scene');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY[quality].pixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
host.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xe9b988, .004);
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, .1, 700);
const assets = createAssetManager(THREE);
const audio = createAudio(assets);
audio.setMuted(saved.muted);
const world = createWorld(THREE, scene, assets);
const player = createPlayer(THREE, camera, renderer.domElement, world.colliders);
const vehicles = createVehicles(THREE, scene, world.colliders, assets);
const npcs = createNPCs(THREE, scene);
const ai = createAI(THREE, scene, world.colliders, assets);
const traffic = createTraffic(THREE, scene, world.colliders);
const allVehicles = [...vehicles.items, ...traffic.items];
const weather = createWeather(THREE, scene, world, camera, {
  time: saved.timeOfDay,
  raining: saved.raining,
  quality
});
audio.setRain(weather.raining);
const missions = createMissions(THREE, scene, npcs, ai, saved);
scene.add(player.root);

const activeKeys = player.keys;
let activeVehicle = null;
let rammingCooldown = 0;
let saveElapsed = 0;
let ui;
const EMPTY_KEYS = new Set();

function persist() {
  storage.save({
    ...missions.getProgress(),
    muted: audio.muted,
    timeOfDay: weather.time,
    raining: weather.raining,
    quality
  });
}

function applyQuality(value) {
  quality = QUALITY[value] ? value : 'medium';
  const settings = QUALITY[quality];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, settings.pixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  world.sun.shadow.mapSize.set(settings.shadowSize, settings.shadowSize);
  if (world.sun.shadow.map) {
    world.sun.shadow.map.dispose();
    world.sun.shadow.map = null;
  }
  weather.setQuality(quality);
  ui?.setQuality(quality);
  persist();
  return quality;
}

function toggleRain() {
  const raining = weather.toggleRain();
  audio.setRain(raining);
  weather.update(0, vehicles.items, traffic.items);
  persist();
  return raining;
}

function skipTime() {
  weather.skipTime(6);
  weather.update(0, vehicles.items, traffic.items);
  persist();
}

function resetProgress() {
  storage.reset();
  missions.reset();
  ai.stopPursuit();
  if (activeVehicle) {
    activeVehicle.occupied = false;
    if (activeVehicle.beaconOn) audio.toggleSiren(false);
    activeVehicle = null;
  }
  player.setPosition(new THREE.Vector3(-15, 0, 0));
  rammingCooldown = 0;
  weather.update(0, vehicles.items, traffic.items);
  persist();
}

function triggerRamming() {
  if (rammingCooldown > 0) return;
  ai.reportRamming();
  rammingCooldown = 5;
}

function onMissionEvent(event) {
  if (!event) return;
  persist();
  if (event.passed) {
    audio.missionComplete();
    ui.showMissionComplete(event.passed);
  } else if (event.failed) {
    ui.showMissionFailure(event.title);
  } else if (event.started) {
    ui.showNotice(event.title);
  } else if (event.step) {
    ui.showNotice(event.step);
  }
}

function interact() {
  if (!ui.started || ui.paused) return;
  if (ui.dialogueOpen) { ui.hideDialogue(); return; }
  if (activeVehicle) {
    const vehicle = activeVehicle;
    vehicle.occupied = false;
    if (vehicle.beaconOn) {
      vehicle.beaconOn = false;
      audio.toggleSiren(false);
    }
    activeVehicle = null;
    player.setPosition(vehicle.root.position.clone().add(new THREE.Vector3(2, 0, 0)));
    return;
  }
  const person = npcs.nearest(player.position);
  if (person) {
    audio.dialogue();
    onMissionEvent(missions.interact(person));
    ui.showDialogue(person);
    return;
  }
  const parkedVehicle = vehicles.nearest(player.position);
  const stoppedTraffic = traffic.nearestStopped(player.position);
  const vehicle = parkedVehicle || stoppedTraffic;
  if (vehicle) {
    activeVehicle = vehicle;
    vehicle.occupied = true;
    player.setPosition(vehicle.root.position.clone());
  }
}

window.addEventListener('keydown', event => {
  if (event.code === 'KeyE' && !event.repeat) interact();
  if (!ui.started) return;
  if (event.code === 'KeyL' && !event.repeat && activeVehicle?.name === 'Kerala Police Jeep' && !ui.paused) {
    activeVehicle.beaconOn = !activeVehicle.beaconOn;
    audio.toggleSiren(activeVehicle.beaconOn);
  }
  if (event.code === 'KeyH' && !event.repeat && activeVehicle && !ui.paused) audio.horn();
  if (event.code === 'KeyT' && !event.repeat) skipTime();
  if (event.code === 'KeyR' && !event.repeat) toggleRain();
});

function checkRamming(position, speedKmh, dt) {
  rammingCooldown = Math.max(0, rammingCooldown - dt);
  if (!activeVehicle || speedKmh < 18 || rammingCooldown > 0) return;
  const hitNPC = npcs.items.some(npc =>
    ['Frank Boy', 'Asteroid', 'Mathan'].includes(npc.name) &&
    Math.hypot(position.x - npc.root.position.x, position.z - npc.root.position.z) < 1.65
  );
  const hitVehicle = allVehicles.some(vehicle =>
    vehicle !== activeVehicle &&
    Math.hypot(position.x - vehicle.root.position.x, position.z - vehicle.root.position.z) < 2.05
  );
  if (hitNPC || hitVehicle) triggerRamming();
}

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), .05);
  if (!ui.started) {
    player.update(dt, false);
  } else if (!ui.paused) {
    if (activeVehicle?.ambient) {
      vehicles.update(dt, null, activeKeys);
      traffic.update(dt, activeVehicle.root.position, activeVehicle, activeKeys, vehicles.items, triggerRamming);
    } else if (activeVehicle) {
      vehicles.update(dt, activeVehicle, activeKeys, triggerRamming);
      traffic.update(dt, activeVehicle.root.position, null, EMPTY_KEYS, vehicles.items.filter(item => item !== activeVehicle), triggerRamming);
    } else {
      vehicles.update(dt, null, activeKeys);
      traffic.update(dt, player.position, null, EMPTY_KEYS, vehicles.items, triggerRamming);
    }

    if (activeVehicle) {
      player.setPosition(activeVehicle.root.position.clone());
      const behind = new THREE.Vector3(
        Math.sin(activeVehicle.root.rotation.y) * 8,
        4,
        Math.cos(activeVehicle.root.rotation.y) * 8
      );
      camera.position.lerp(activeVehicle.root.position.clone().add(behind), 1 - Math.exp(-4 * dt));
      camera.lookAt(activeVehicle.root.position.x, 1.1, activeVehicle.root.position.z);
    } else {
      player.update(dt, true);
    }

    const position = activeVehicle ? activeVehicle.root.position : player.position;
    const speed = vehicles.getSpeed(activeVehicle);
    checkRamming(position, speed, dt);
    ai.update(dt, position, allVehicles);
    npcs.update(clock.elapsedTime, camera);
    onMissionEvent(missions.update(position, dt, activeVehicle));
    weather.update(dt, vehicles.items, traffic.items);
    saveElapsed += dt;
    if (saveElapsed >= 10) {
      saveElapsed = 0;
      persist();
    }
  }

  const position = activeVehicle ? activeVehicle.root.position : player.position;
  const speed = vehicles.getSpeed(activeVehicle);
  audio.setEngine(ui.started && !ui.paused ? activeVehicle : null, ui.paused ? 0 : speed);
  const nearPerson = npcs.nearest(position, activeVehicle ? 0 : 3.4);
  const nearVehicle = activeVehicle || vehicles.nearest(position) || traffic.nearestStopped(position);
  ui.update({
    position,
    yaw: activeVehicle ? activeVehicle.root.rotation.y : player.root.rotation.y,
    near: nearPerson || nearVehicle,
    vehicle: activeVehicle,
    speed,
    mission: missions.getStatus(position),
    wanted: ai.wanted,
    chase: ai.pursuing ? ai.getPosition() : null,
    weather,
    dt
  });
  renderer.render(scene, camera);
}

window.addEventListener('pagehide', persist);
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY[quality].pixelRatio));
});

ui = createUI(THREE, camera, player, npcs, audio, {
  quality,
  raining: weather.raining,
  onStart: persist,
  onMuteChange: persist,
  onRainToggle: toggleRain,
  onTimeSkip: skipTime,
  onQualityChange: applyQuality,
  onResetProgress: resetProgress,
  onPauseChange: persist
});

applyQuality(quality);
weather.update(0, vehicles.items, traffic.items);
animate();
