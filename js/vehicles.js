export function createVehicles(THREE, scene, colliders, assets) {
  const vehicles = [];
  const mat = (color, roughness = .5, metalness = .05) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const rubber = mat(0x17191a, .9);
  function createVehicle(name, type, x, z, color) {
    const root = new THREE.Group(); root.position.set(x, 0, z); scene.add(root);
    const visual = new THREE.Group(); root.add(visual);
    const lightGroup = new THREE.Group(); root.add(lightGroup);
    const body = new THREE.Mesh(new THREE.BoxGeometry(type === 'auto' ? 1.7 : 2, type === 'auto' ? .85 : .75, type === 'auto' ? 3 : 4), mat(color));
    body.position.y = .72; body.castShadow = true; visual.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(type === 'auto' ? 1.5 : 1.72, type === 'auto' ? 1.05 : .85, type === 'auto' ? 1.55 : 2), mat(type === 'auto' ? 0xe0ac24 : 0x9cb8bc, .25));
    cabin.position.set(0, 1.42, -.12); cabin.castShadow = true; visual.add(cabin);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(type === 'auto' ? 1.35 : 1.55, .58, .035), mat(0x344c53, .2));
    glass.position.set(0, 1.45, 0.69); visual.add(glass);
    const wheels = [];
    const axleX = type === 'auto' ? .77 : .92, axleZ = type === 'auto' ? 1.02 : 1.28;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, .22, 16), rubber);
      wheel.rotation.z = Math.PI / 2; wheel.position.set(sx * axleX, .38, sz * axleZ); wheel.castShadow = true; visual.add(wheel); wheels.push(wheel);
    }
    if (name === 'Kerala Police Jeep') {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.8, .12, 1.5), mat(0xf0ede0)); roof.position.y = 1.94; visual.add(roof);
      const beacon = new THREE.Group();
      for (const [sx, color] of [[-.32, 0xff2424], [.32, 0x237bff]]) {
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.14, .17, .18, 12), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .35 }));
        lamp.position.x = sx; beacon.add(lamp);
      }
      beacon.position.set(0, 2.1, 0); root.add(beacon);
      const badge = new THREE.Mesh(new THREE.BoxGeometry(.78, .24, .035), mat(0xf1e7c1));
      badge.position.set(0, 1.01, 1.01); visual.add(badge);
      root.userData.beacon = beacon;
    } else if (type === 'auto') {
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.9, .16, 1.8), mat(0x171a19)); canopy.position.y = 2.05; visual.add(canopy);
    } else {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.7, .12, 1.6), mat(0x354956)); roof.position.y = 1.89; visual.add(roof);
    }
    const headlights = [], taillights = [], headlightPoints = [];
    for (const side of [-1, 1]) {
      const headMaterial = new THREE.MeshStandardMaterial({ color: 0xfff1c8, emissive: 0xffd27a, emissiveIntensity: 0 });
      const head = new THREE.Mesh(new THREE.BoxGeometry(.34, .16, .07), headMaterial);
      head.position.set(side * .62, .83, type === 'auto' ? -1.48 : -2.02);
      lightGroup.add(head); headlights.push(headMaterial);
      const tailMaterial = new THREE.MeshStandardMaterial({ color: 0x7e2520, emissive: 0xff3428, emissiveIntensity: 0 });
      const tail = new THREE.Mesh(new THREE.BoxGeometry(.3, .16, .07), tailMaterial);
      tail.position.set(side * .64, .78, type === 'auto' ? 1.48 : 2.02);
      lightGroup.add(tail); taillights.push(tailMaterial);
      const point = new THREE.PointLight(0xffe1a3, 0, 14, 2);
      point.position.set(side * .62, .9, type === 'auto' ? -1.55 : -2.1);
      lightGroup.add(point); headlightPoints.push(point);
    }
    const modelPath = {
      'Kerala Police Jeep': '/assets/models/police_jeep.glb',
      'Auto-Rickshaw': '/assets/models/auto.glb',
      'Street Sedan': '/assets/models/sedan.glb'
    }[name];
    assets?.replaceGroup(visual, modelPath, type === 'auto' ? [1.8, 2.2, 3.2] : [2.1, 2.2, 4.2]);
    const item = { name, type, root, wheels, speed: 0, occupied: false, beaconOn: false, headlights, taillights, headlightPoints };
    vehicles.push(item);
    return item;
  }
  createVehicle('Kerala Police Jeep', 'jeep', -2, 5, 0xe9e4d4);
  createVehicle('Auto-Rickshaw', 'auto', 6, -5, 0xf0b923);
  createVehicle('Street Sedan', 'sedan', 71, 7, 0x276e9b);

  function blocked(x, z, self) {
    const radius = self.type === 'auto' ? 1 : 1.25;
    const insideSolid = colliders.some(c => x + radius > c.minX && x - radius < c.maxX && z + radius > c.minZ && z - radius < c.maxZ);
    if (insideSolid) return true;
    return vehicles.some(v => v !== self && Math.hypot(x - v.root.position.x, z - v.root.position.z) < 2.2);
  }
  return {
    items: vehicles,
    nearest(position, maxDistance = 3.4) {
      let best = null, distance = maxDistance;
      for (const vehicle of vehicles) {
        if (vehicle.occupied) continue;
        const d = Math.hypot(position.x - vehicle.root.position.x, position.z - vehicle.root.position.z);
        if (d < distance) { best = vehicle; distance = d; }
      }
      return best;
    },
    update(dt, activeVehicle, keys, onCollision) {
      for (const vehicle of vehicles) {
        if (vehicle === activeVehicle) {
          const accel = keys.has('KeyW') || keys.has('ArrowUp') ? 13 : 0;
          const brake = keys.has('KeyS') || keys.has('ArrowDown');
          vehicle.speed += (accel - (brake ? 22 : 0) - (accel ? 0 : 3.5) * Math.sign(vehicle.speed)) * dt;
          vehicle.speed = Math.max(-7, Math.min(18, vehicle.speed));
          const steering = (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) - (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
          vehicle.root.rotation.y += steering * Math.min(1, Math.abs(vehicle.speed) / 5) * dt * (vehicle.speed >= 0 ? 1.8 : -1.8);
          const dx = -Math.sin(vehicle.root.rotation.y) * vehicle.speed * dt;
          const dz = -Math.cos(vehicle.root.rotation.y) * vehicle.speed * dt;
          const nx = vehicle.root.position.x + dx, nz = vehicle.root.position.z + dz;
          if (!blocked(nx, nz, vehicle)) {
            vehicle.root.position.x = nx;
            vehicle.root.position.z = nz;
          } else {
            const obstacleVehicle = vehicles.find(other =>
              other !== vehicle && Math.hypot(nx - other.root.position.x, nz - other.root.position.z) < 2.2
            );
            if (obstacleVehicle) onCollision?.(vehicle, obstacleVehicle);
            vehicle.speed = 0;
          }
          for (const wheel of vehicle.wheels) wheel.rotation.x += vehicle.speed * dt * 1.8;
          if (vehicle.beaconOn && vehicle.root.userData.beacon) {
            const pulse = Math.sin(performance.now() * .018) > 0;
            vehicle.root.userData.beacon.children.forEach((lamp, i) => { lamp.material.emissiveIntensity = (pulse === (i === 0)) ? 2.5 : .12; });
          }
        } else {
          vehicle.speed *= Math.exp(-2 * dt);
        }
      }
    },
    getSpeed(vehicle) { return Math.round(Math.abs(vehicle?.speed ?? 0) * 3.6); }
  };
}
