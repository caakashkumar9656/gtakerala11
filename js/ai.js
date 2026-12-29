export function createAI(THREE, scene, colliders, assets) {
  const root = new THREE.Group();
  root.position.set(-49, 0, -13);
  scene.add(root);
  const visual = new THREE.Group();
  root.add(visual);
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0x25282b, roughness: .42, metalness: .18 });
  const glassMaterial = new THREE.MeshStandardMaterial({ color: 0x35464b, roughness: .22, metalness: .2 });
  const tireMaterial = new THREE.MeshStandardMaterial({ color: 0x111314, roughness: .86 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.15, .82, 4.2), bodyMaterial);
  body.position.y = .78; body.castShadow = true; visual.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.8, .88, 2.15), glassMaterial);
  cabin.position.set(0, 1.55, -.2); cabin.castShadow = true; visual.add(cabin);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.05, .2, 1), bodyMaterial);
  hood.position.set(0, 1.16, 1.38); visual.add(hood);
  const wheels = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .24, 16), tireMaterial);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(sx * 1.02, .4, sz * 1.32);
    wheel.castShadow = true; visual.add(wheel); wheels.push(wheel);
  }
  const headlightMaterial = new THREE.MeshStandardMaterial({ color: 0xffe7ad, emissive: 0xffcb71, emissiveIntensity: 1.3 });
  for (const x of [-.65, .65]) {
    const light = new THREE.Mesh(new THREE.BoxGeometry(.42, .16, .08), headlightMaterial);
    light.position.set(x, .9, 2.13); visual.add(light);
  }
  assets?.replaceGroup(visual, '/assets/models/rival_suv.glb', [2.2, 2.5, 4.4]);
  const wheelsOnly = visual.children.filter(child => child.geometry?.type === 'CylinderGeometry');

  let pursuit = false;
  let missionPursuit = false;
  let wanted = 0;
  let cooloff = 0;
  let active = true;
  const obstacleRadius = 1.25;
  const normalizeAngle = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
  function blocked(x, z, vehicles) {
    return colliders.some(c =>
      x + obstacleRadius > c.minX && x - obstacleRadius < c.maxX &&
      z + obstacleRadius > c.minZ && z - obstacleRadius < c.maxZ
    ) || vehicles.some(vehicle =>
      Math.hypot(x - vehicle.root.position.x, z - vehicle.root.position.z) < 3.2
    );
  }
  function startPursuit(fromMission = false) {
    pursuit = true;
    missionPursuit ||= fromMission;
    wanted = Math.max(wanted, fromMission ? 3 : 2);
    cooloff = 0;
  }
  function stopPursuit() {
    pursuit = false;
    missionPursuit = false;
    wanted = 0;
    root.visible = false;
  }
  function reportRamming() {
    startPursuit(false);
    wanted = Math.min(5, wanted + 1);
    cooloff = 0;
  }
  function update(dt, target, vehicles = []) {
    if (pursuit && !missionPursuit) {
      cooloff += dt;
      if (cooloff > 35) {
        pursuit = false;
        root.visible = false;
        wanted = Math.max(0, wanted - dt * .45);
      }
    }
    if (!pursuit || !active) {
      if (root.visible) root.visible = false;
      if (!missionPursuit && wanted > 0 && cooloff > 22) {
        cooloff += dt;
        if (cooloff > 22) wanted = Math.max(0, wanted - dt * .35);
      }
      return;
    }
    root.visible = true;
    const dx = target.x - root.position.x;
    const dz = target.z - root.position.z;
    const distance = Math.hypot(dx, dz);
    const desiredYaw = Math.atan2(-dx, -dz);
    const aheadX = root.position.x - Math.sin(root.rotation.y) * 3;
    const aheadZ = root.position.z - Math.cos(root.rotation.y) * 3;
    let adjustedYaw = desiredYaw;
    if (blocked(aheadX, aheadZ, vehicles)) {
      const left = desiredYaw - 1.05;
      const right = desiredYaw + 1.05;
      const leftClear = !blocked(root.position.x - Math.sin(left) * 3, root.position.z - Math.cos(left) * 3, vehicles);
      const rightClear = !blocked(root.position.x - Math.sin(right) * 3, root.position.z - Math.cos(right) * 3, vehicles);
      if (leftClear && rightClear) {
        const leftDistance = Math.hypot(target.x - (root.position.x - Math.sin(left) * 5), target.z - (root.position.z - Math.cos(left) * 5));
        const rightDistance = Math.hypot(target.x - (root.position.x - Math.sin(right) * 5), target.z - (root.position.z - Math.cos(right) * 5));
        adjustedYaw = leftDistance < rightDistance ? left : right;
      } else if (leftClear) adjustedYaw = left;
      else if (rightClear) adjustedYaw = right;
      else adjustedYaw = root.rotation.y + Math.PI;
    }
    root.rotation.y += normalizeAngle(adjustedYaw - root.rotation.y) * Math.min(1, dt * 2.2);
    const speed = distance > 5 ? 7.4 : 4;
    const nextX = root.position.x - Math.sin(root.rotation.y) * speed * dt;
    const nextZ = root.position.z - Math.cos(root.rotation.y) * speed * dt;
    if (!blocked(nextX, nextZ, vehicles)) {
      root.position.x = nextX;
      root.position.z = nextZ;
    } else {
      root.rotation.y += dt * 1.6;
    }
    for (const wheel of wheelsOnly) wheel.rotation.x += speed * dt * 1.5;
  }

  return {
    update,
    startPursuit,
    stopPursuit,
    reportRamming,
    getPosition() { return root.position; },
    get wanted() { return wanted; },
    get pursuing() { return pursuit; },
    get missionPursuit() { return missionPursuit; },
    setActive(value) { active = Boolean(value); },
    intercepted(position, inVehicle) {
      return pursuit && inVehicle && Math.hypot(position.x - root.position.x, position.z - root.position.z) < 7;
    }
  };
}
