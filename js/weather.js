const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const smooth = value => value * value * (3 - 2 * value);
const qualityParticleCounts = { low: 350, medium: 950, high: 1800 };

const DAYLIGHT = [
  { time: 0, top: '#111827', horizon: '#3b4057', sun: '#b6c5df', sunPower: .02, moonPower: .34, hemi: .28, fog: '#202638', density: .007 },
  { time: 4, top: '#35445e', horizon: '#a77b7b', sun: '#f3b68e', sunPower: .08, moonPower: .3, hemi: .4, fog: '#716b79', density: .007 },
  { time: 5.3, top: '#536f8d', horizon: '#e6a27d', sun: '#ffd29a', sunPower: .45, moonPower: .12, hemi: .8, fog: '#bba18f', density: .0055 },
  { time: 6.8, top: '#6fadd1', horizon: '#f6d4a7', sun: '#fff0ce', sunPower: 1.4, moonPower: 0, hemi: 1.25, fog: '#ddc7a8', density: .004 },
  { time: 10, top: '#68a8d0', horizon: '#c8e0e7', sun: '#fff4db', sunPower: 2.25, moonPower: 0, hemi: 1.65, fog: '#d9e3df', density: .0025 },
  { time: 15.5, top: '#628eae', horizon: '#efc28d', sun: '#ffe1b1', sunPower: 2.25, moonPower: 0, hemi: 1.45, fog: '#e4c9a9', density: .003 },
  { time: 17.2, top: '#5b8098', horizon: '#f3a45e', sun: '#ffd092', sunPower: 1.8, moonPower: 0, hemi: 1.05, fog: '#dfad8c', density: .004 },
  { time: 19, top: '#394b68', horizon: '#e88469', sun: '#ffac7c', sunPower: .72, moonPower: .06, hemi: .68, fog: '#aa8584', density: .006 },
  { time: 20.5, top: '#151d33', horizon: '#564b5b', sun: '#adbbd8', sunPower: .025, moonPower: .28, hemi: .31, fog: '#26283a', density: .008 },
  { time: 24, top: '#111827', horizon: '#3b4057', sun: '#b6c5df', sunPower: .02, moonPower: .34, hemi: .28, fog: '#202638', density: .007 }
];

export function createWeather(THREE, scene, world, camera, options = {}) {
  let time = Number.isFinite(options.time) ? ((options.time % 24) + 24) % 24 : 17.5;
  let raining = Boolean(options.raining);
  let quality = options.quality || 'medium';

  const rainCount = Math.max(...Object.values(qualityParticleCounts));
  const rainPositions = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPositions[i * 3] = (Math.random() - .5) * 90;
    rainPositions[i * 3 + 1] = Math.random() * 48;
    rainPositions[i * 3 + 2] = (Math.random() - .5) * 90;
  }
  const rainGeometry = new THREE.BufferGeometry();
  rainGeometry.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  rainGeometry.setDrawRange(0, qualityParticleCounts[quality] || qualityParticleCounts.medium);
  const rainMaterial = new THREE.PointsMaterial({
    color: 0xb9d4e2, size: .11, transparent: true, opacity: .68, depthWrite: false, sizeAttenuation: true
  });
  const rain = new THREE.Points(rainGeometry, rainMaterial);
  rain.frustumCulled = false;
  rain.visible = raining;
  scene.add(rain);

  const cloudGroup = new THREE.Group();
  const cloudMaterial = new THREE.MeshBasicMaterial({
    color: 0x363e4a, transparent: true, opacity: 0, depthWrite: false
  });
  for (let z = -90; z <= 90; z += 45) {
    for (let x = -90; x <= 90; x += 45) {
      const cloud = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 9), cloudMaterial);
      cloud.position.set(x, 42 + (x * z % 5), z);
      cloud.scale.set(14 + Math.abs(x % 9), 1.8, 8 + Math.abs(z % 7));
      cloudGroup.add(cloud);
    }
  }
  scene.add(cloudGroup);

  const topColor = new THREE.Color();
  const horizonColor = new THREE.Color();
  const sunColor = new THREE.Color();
  const fogColor = new THREE.Color();
  const colorScratch = new THREE.Color();
  const stormTop = new THREE.Color(0x303b49);
  const stormHorizon = new THREE.Color(0x62666a);
  const stormFog = new THREE.Color(0x454d56);
  let appliedRain = null;
  const blendColor = (target, left, right, amount) =>
    target.set(left).lerp(colorScratch.set(right), amount);

  function currentClimate() {
    let left = DAYLIGHT[0], right = DAYLIGHT[1];
    for (let i = 0; i < DAYLIGHT.length - 1; i++) {
      if (time >= DAYLIGHT[i].time && time <= DAYLIGHT[i + 1].time) {
        left = DAYLIGHT[i];
        right = DAYLIGHT[i + 1];
        break;
      }
    }
    const span = right.time - left.time || 1;
    const amount = smooth(clamp((time - left.time) / span));
    const scalar = key => left[key] + (right[key] - left[key]) * amount;
    return {
      top: blendColor(topColor, left.top, right.top, amount),
      horizon: blendColor(horizonColor, left.horizon, right.horizon, amount),
      sunColor: blendColor(sunColor, left.sun, right.sun, amount),
      fog: blendColor(fogColor, left.fog, right.fog, amount),
      sunPower: scalar('sunPower'),
      moonPower: scalar('moonPower'),
      hemi: scalar('hemi'),
      density: scalar('density')
    };
  }

  function phaseName() {
    if (time >= 4.5 && time < 6.5) return 'Dawn';
    if (time >= 6.5 && time < 15.5) return 'Morning';
    if (time >= 15.5 && time < 18) return 'Golden Hour';
    if (time >= 18 && time < 20.5) return 'Sunset';
    return 'Night';
  }

  function setRain(value) {
    raining = Boolean(value);
    rain.visible = raining;
    return raining;
  }

  function setTime(value) {
    time = ((Number(value) % 24) + 24) % 24;
    return time;
  }

  function skipTime(hours = 6) {
    return setTime(time + hours);
  }

  function setQuality(value) {
    quality = Object.hasOwn(qualityParticleCounts, value) ? value : 'medium';
    rainGeometry.setDrawRange(0, qualityParticleCounts[quality]);
    rainMaterial.size = quality === 'low' ? .09 : .11;
  }

  function update(dt, vehicleItems = [], trafficItems = []) {
    time = (time + dt * .02) % 24;
    const climate = currentClimate();
    const day = clamp(climate.sunPower / 1.6);
    const darkness = 1 - day;
    const storm = raining ? 1 : 0;

    world.skyMaterial.uniforms.top.value.copy(climate.top).lerp(stormTop, storm * .42);
    world.skyMaterial.uniforms.horizon.value.copy(climate.horizon).lerp(stormHorizon, storm * .38);
    world.sun.color.copy(climate.sunColor);
    const sunAngle = (time - 6) / 24 * Math.PI * 2;
    world.sun.position.set(Math.cos(sunAngle) * 82, Math.sin(sunAngle) * 92 + 8, Math.sin(sunAngle * .7) * 42);
    world.sun.intensity = climate.sunPower * (raining ? .62 : 1);
    world.moon.position.set(-Math.cos(sunAngle) * 72, -Math.sin(sunAngle) * 82 + 12, -Math.sin(sunAngle * .7) * 36);
    world.moon.intensity = climate.moonPower * (raining ? .72 : 1);
    world.hemisphere.intensity = climate.hemi * (raining ? .78 : 1);
    world.hemisphere.color.copy(climate.top);
    world.hemisphere.groundColor.set(raining ? 0x302e31 : 0x70553b);
    scene.fog.color.copy(climate.fog).lerp(stormFog, storm * .5);
    scene.fog.density = climate.density + storm * .0025;

    const lampPower = darkness * (raining ? 2.4 : 2);
    for (const light of world.streetLights) light.intensity = lampPower;
    for (const material of world.streetLampMaterials) material.emissiveIntensity = darkness * 2;
    for (const material of world.windowMaterials) material.emissiveIntensity = darkness * 1.35;
    for (const material of world.shopBoardMaterials) material.emissiveIntensity = darkness * 1.8;
    if (appliedRain !== raining) {
      for (const road of world.roadMaterials) {
        road.roughness = raining ? .23 : .96;
        road.metalness = raining ? .18 : 0;
        road.needsUpdate = true;
      }
      appliedRain = raining;
    }
    const applyHeadlights = vehicle => {
      for (const material of vehicle.headlights || []) material.emissiveIntensity = darkness * 2.1;
      for (const material of vehicle.taillights || []) material.emissiveIntensity = darkness * 1.5;
      for (const light of vehicle.headlightPoints || []) light.intensity = darkness * 1.35;
    };
    for (const vehicle of vehicleItems) applyHeadlights(vehicle);
    for (const vehicle of trafficItems) applyHeadlights(vehicle);

    cloudMaterial.opacity = storm * .25;
    rain.visible = raining;
    rainMaterial.opacity = raining ? .72 : 0;
    if (raining) {
      const attribute = rainGeometry.getAttribute('position');
      const positions = attribute.array;
      const activeCount = qualityParticleCounts[quality] || qualityParticleCounts.medium;
      for (let i = 0; i < activeCount; i++) {
        const offset = i * 3;
        positions[offset] += .9 * dt;
        positions[offset + 1] -= (19 + (i % 11)) * dt;
        positions[offset + 2] += .35 * dt;
        if (positions[offset + 1] < camera.position.y - 8) {
          positions[offset] = camera.position.x + (Math.random() - .5) * 90;
          positions[offset + 1] = camera.position.y + 12 + Math.random() * 36;
          positions[offset + 2] = camera.position.z + (Math.random() - .5) * 90;
        }
      }
      attribute.needsUpdate = true;
    }
  }

  setRain(raining);
  setQuality(quality);
  return {
    update,
    setRain,
    toggleRain() { return setRain(!raining); },
    setTime,
    skipTime,
    setQuality,
    get time() { return time; },
    get raining() { return raining; },
    get phase() { return phaseName(); },
    get timeString() {
      const hour24 = Math.floor(time) % 24;
      const minutes = Math.floor((time - Math.floor(time)) * 60);
      const hour12 = hour24 % 12 || 12;
      return `${String(hour12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${hour24 >= 12 ? 'PM' : 'AM'}`;
    },
    get weatherLabel() { return raining ? 'MONSOON RAIN' : 'CLEAR'; },
    get weatherIcon() {
      if (raining) return '🌧';
      if (phaseName() === 'Night') return '🌙';
      if (phaseName() === 'Dawn' || phaseName() === 'Sunset' || phaseName() === 'Golden Hour') return '🌅';
      return '☀';
    }
  };
}
