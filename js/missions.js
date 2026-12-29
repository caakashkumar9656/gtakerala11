export function createMissions(THREE, scene, npcs, ai, progress = {}) {
  const colors = {
    gold: new THREE.MeshStandardMaterial({ color: 0xffd05d, emissive: 0xffaa28, emissiveIntensity: 1.1, transparent: true, opacity: .9 }),
    beam: new THREE.MeshBasicMaterial({ color: 0xffc455, transparent: true, opacity: .15, depthWrite: false })
  };
  const marker = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, .12, 10, 40), colors.gold);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = .25;
  marker.add(ring);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.12, .75, 4.4, 20, 1, true), colors.beam);
  beam.position.y = 2.35;
  marker.add(beam);
  const beacon = new THREE.PointLight(0xffc455, 2.4, 10);
  beacon.position.y = 1.3;
  marker.add(beacon);
  scene.add(marker);

  const getNPC = name => npcs.items.find(item => item.name === name);
  const townPatrol = ['Karthika', 'Gayatri', 'Abhishek SG', 'Pranav', 'Sanjay', 'Amal', 'Mishaab', 'Abhimanyu', 'Adwaid'];
  const state = {
    index: Number.isInteger(progress.missionIndex) ? Math.min(4, Math.max(0, progress.missionIndex)) : 0,
    phase: 'active',
    score: Number.isFinite(progress.score) ? Math.max(0, Math.floor(progress.score)) : 0,
    chaseTime: 0,
    targetName: null
  };
  const rewards = [250, 350, 700, 500];
  const titles = ['HQ Briefing', 'Highway Contact', 'Rival Turf Check', 'Town Patrol'];
  marker.visible = state.index < titles.length;

  function currentWaypoint() {
    if (state.index === 0) return getNPC('President Alen')?.root.position;
    if (state.index === 1) return getNPC('Ethan Hunt')?.root.position;
    if (state.index === 2) {
      if (state.phase === 'chase') return ai.getPosition();
      return { x: -37, y: 0, z: 0 };
    }
    if (state.index === 3) {
      if (state.phase === 'return') return getNPC('President Alen')?.root.position;
      const target = getNPC(state.targetName || townPatrol[0]);
      return target?.root.position;
    }
    return null;
  }

  function passed() {
    const missionIndex = state.index;
    const reward = rewards[missionIndex];
    state.score += reward;
    state.index += 1;
    state.phase = 'active';
    state.targetName = null;
    return { title: titles[missionIndex], reward, score: state.score };
  }

  function interact(person) {
    if (!person) return null;
    if (state.index === 0 && person.name === 'President Alen') return { passed: passed() };
    if (state.index === 1 && person.name === 'Ethan Hunt') return { passed: passed() };
    if (state.index === 2 && state.phase === 'active' &&
        ['Frank Boy', 'Asteroid', 'Mathan'].includes(person.name)) {
      state.phase = 'chase';
      state.chaseTime = 75;
      ai.startPursuit(true);
      return { started: true, title: 'Rival crew spotted' };
    }
    if (state.index === 3 && state.phase === 'active' && townPatrol.includes(person.name)) {
      state.targetName = person.name;
      state.phase = 'return';
      return { step: `Town contact secured: ${person.name}` };
    }
    if (state.index === 3 && state.phase === 'return' && person.name === 'President Alen') {
      return { passed: passed() };
    }
    return null;
  }

  function update(position, dt, inVehicle) {
    if (state.index === 2 && state.phase === 'chase') {
      state.chaseTime -= dt;
      if (ai.intercepted(position, inVehicle)) {
        ai.stopPursuit();
        return { passed: passed() };
      }
      if (state.chaseTime <= 0) {
        ai.stopPursuit();
        state.phase = 'active';
        state.chaseTime = 0;
        return { failed: true, title: 'Rival SUV escaped' };
      }
    }
    const waypoint = currentWaypoint();
    if (waypoint) {
      marker.visible = true;
      marker.position.set(waypoint.x, 0, waypoint.z);
      const pulse = 1 + Math.sin(performance.now() * .003) * .09;
      ring.scale.setScalar(pulse);
      beacon.intensity = 1.5 + (Math.sin(performance.now() * .004) + 1) * .8;
    } else marker.visible = false;
    return null;
  }

  function getStatus(position) {
    if (state.index >= titles.length) {
      return { title: 'Haripad Secured', objective: 'All story missions complete.', distance: null, waypoint: null, score: state.score, timer: null };
    }
    const title = titles[state.index];
    let objective = '';
    if (state.index === 0) objective = 'Meet President Alen at IFK HQ';
    if (state.index === 1) objective = 'Drive NH 66 to meet Ethan Hunt';
    if (state.index === 2 && state.phase === 'active') objective = 'Confront Frank Boy, Asteroid, and Mathan';
    if (state.index === 2 && state.phase === 'chase') objective = `Intercept the rival SUV · ${Math.ceil(state.chaseTime)}s`;
    if (state.index === 3 && state.phase === 'active') objective = 'Visit a local to secure the town';
    if (state.index === 3 && state.phase === 'return') objective = 'Return to IFK HQ and report in';
    const waypoint = currentWaypoint();
    const distance = waypoint ? Math.round(Math.hypot(position.x - waypoint.x, position.z - waypoint.z)) : null;
    return { title, objective, distance, waypoint, score: state.score, timer: state.index === 2 && state.phase === 'chase' ? state.chaseTime : null };
  }

  function getProgress() {
    return {
      missionIndex: state.index,
      completedMissions: titles.slice(0, state.index),
      score: state.score
    };
  }

  function reset() {
    state.index = 0;
    state.phase = 'active';
    state.score = 0;
    state.chaseTime = 0;
    state.targetName = null;
    ai.stopPursuit();
  }

  return {
    interact, update, getStatus, getProgress, reset,
    get score() { return state.score; },
    get index() { return state.index; }
  };
}
