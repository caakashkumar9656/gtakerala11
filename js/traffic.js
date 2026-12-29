export function createTraffic(THREE, scene, colliders) {
  const items = [];
  const routes = [
    [
      { x: -120, z: 3 }, { x: 50, z: 3 }, { x: 55, z: 0 },
      { x: 55, z: -118 }, { x: 61, z: -120 }, { x: 61, z: 0 },
      { x: 58, z: 3 }
    ],
    [
      { x: 51, z: 120 }, { x: 51, z: 6 }, { x: 55, z: 0 },
      { x: 59, z: 6 }, { x: 59, z: 120 }
    ],
    [
      { x: -31, z: -120 }, { x: -31, z: -5 }, { x: -28, z: 0 },
      { x: -25, z: 5 }, { x: -25, z: 120 }, { x: -31, z: 120 }
    ]
  ];

  const makeMaterial = (color, roughness = .55, metalness = .05) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  function createTrafficVehicle(name, type, color, routeIndex, startIndex, cruiseSpeed) {
    const route = routes[routeIndex];
    const root = new THREE.Group();
    const spawn = route[startIndex];
    root.position.set(spawn.x, 0, spawn.z);
    scene.add(root);
    const visual = new THREE.Group();
    root.add(visual);
    const lightsGroup = new THREE.Group();
    root.add(lightsGroup);
    const isBus = type === 'bus';
    const width = isBus ? 2.45 : type === 'auto' ? 1.7 : 2;
    const length = isBus ? 6.6 : type === 'auto' ? 3.1 : 4.1;
    const base = makeMaterial(color, .48, .12);
    const glassMaterial = makeMaterial(0x344c53, .24, .1);
    const tireMaterial = makeMaterial(0x151819, .9);
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, isBus ? 1.45 : .76, length), base);
    body.position.y = isBus ? 1.13 : .72;
    body.castShadow = true;
    visual.add(body);
    if (isBus) {
      const windowBand = new THREE.Mesh(new THREE.BoxGeometry(width - .12, .78, length - .65), glassMaterial);
      windowBand.position.set(0, 2.15, -.08);
      visual.add(windowBand);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(width + .03, .15, length - .1), makeMaterial(0xf0c83e, .48));
      stripe.position.set(0, 1.42, 0);
      visual.add(stripe);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(width - .12, .16, length - .2), makeMaterial(0x9f2c28));
      roof.position.y = 2.67;
      visual.add(roof);
    } else {
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(width * .84, type === 'auto' ? .9 : .82, type === 'auto' ? 1.65 : 2.05),
        type === 'auto' ? makeMaterial(0xe3b321, .55) : glassMaterial
      );
      cabin.position.set(0, 1.4, -.12);
      cabin.castShadow = true;
      visual.add(cabin);
      if (type === 'auto') {
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(width + .16, .15, 1.9), makeMaterial(0x151817));
        canopy.position.y = 2.05;
        visual.add(canopy);
      }
    }
    const wheels = [];
    const wheelX = width * .48;
    const wheelZ = length * .32;
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(isBus ? .48 : .34, isBus ? .48 : .34, .22, 14), tireMaterial);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * wheelX, isBus ? .48 : .36, end * wheelZ);
      wheel.castShadow = true;
      visual.add(wheel);
      wheels.push(wheel);
    }
    const headlights = [], taillights = [];
    for (const side of [-1, 1]) {
      const headMaterial = new THREE.MeshStandardMaterial({ color: 0xfff0c3, emissive: 0xffd27a, emissiveIntensity: 0 });
      const head = new THREE.Mesh(new THREE.BoxGeometry(.34, .16, .07), headMaterial);
      head.position.set(side * (width * .32), isBus ? .9 : .82, -length / 2 - .02);
      lightsGroup.add(head);
      headlights.push(headMaterial);
      const tailMaterial = new THREE.MeshStandardMaterial({ color: 0x822921, emissive: 0xff382b, emissiveIntensity: 0 });
      const tail = new THREE.Mesh(new THREE.BoxGeometry(.32, .17, .07), tailMaterial);
      tail.position.set(side * (width * .32), isBus ? 1.1 : .78, length / 2 + .02);
      lightsGroup.add(tail);
      taillights.push(tailMaterial);
    }
    root.rotation.y = Math.atan2(-(route[(startIndex + 1) % route.length].x - spawn.x),
      -(route[(startIndex + 1) % route.length].z - spawn.z));
    root.traverse(object => {
      if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; }
    });
    const item = {
      name, type, root, wheels, headlights, taillights, headlightPoints: [],
      route, routeIndex: (startIndex + 1) % route.length,
      cruiseSpeed, speed: cruiseSpeed * .7, occupied: false, ambient: true, wait: 0,
      halfWidth: width * .55
    };
    items.push(item);
    return item;
  }

  createTrafficVehicle('Haripad Auto', 'auto', 0xe4b51d, 0, 0, 7);
  createTrafficVehicle('Town Sedan', 'sedan', 0x42809b, 1, 0, 9);
  createTrafficVehicle('KSRTC Service', 'bus', 0xb3322c, 2, 0, 5.7);
  createTrafficVehicle('Highway Auto', 'auto', 0xe0ae24, 0, 3, 7.2);
  createTrafficVehicle('Coastal Sedan', 'sedan', 0x637c91, 1, 3, 8.4);

  function collidesWithWorld(x, z, item) {
    const radius = item.halfWidth;
    return colliders.some(c =>
      x + radius > c.minX && x - radius < c.maxX &&
      z + radius > c.minZ && z - radius < c.maxZ
    );
  }

  function frontBlocker(item, candidates) {
    const fx = -Math.sin(item.root.rotation.y);
    const fz = -Math.cos(item.root.rotation.y);
    let nearest = Infinity;
    for (const candidate of candidates) {
      if (!candidate || candidate === item || candidate.root === item.root) continue;
      const dx = candidate.root.position.x - item.root.position.x;
      const dz = candidate.root.position.z - item.root.position.z;
      const forward = dx * fx + dz * fz;
      const lateral = Math.abs(dx * fz - dz * fx);
      if (forward > 0 && forward < nearest && lateral < item.halfWidth + (candidate.halfWidth || .8)) nearest = forward;
    }
    return nearest;
  }

  function updateTraffic(item, dt, candidates) {
    const target = item.route[item.routeIndex];
    let dx = target.x - item.root.position.x;
    let dz = target.z - item.root.position.z;
    let distance = Math.hypot(dx, dz);
    if (distance < 2.6) {
      item.routeIndex = (item.routeIndex + 1) % item.route.length;
      const next = item.route[item.routeIndex];
      dx = next.x - item.root.position.x;
      dz = next.z - item.root.position.z;
      distance = Math.hypot(dx, dz);
    }
    const targetYaw = Math.atan2(-dx, -dz);
    const angle = Math.atan2(Math.sin(targetYaw - item.root.rotation.y), Math.cos(targetYaw - item.root.rotation.y));
    item.root.rotation.y += Math.max(-1.8 * dt, Math.min(1.8 * dt, angle));
    const obstacle = frontBlocker(item, candidates);
    const desiredSpeed = Number.isFinite(obstacle)
      ? Math.min(item.cruiseSpeed, Math.max(0, (obstacle - 3.2) * 1.7))
      : item.cruiseSpeed;
    const rate = desiredSpeed < item.speed ? 13 : 3.3;
    item.speed += Math.sign(desiredSpeed - item.speed) * Math.min(Math.abs(desiredSpeed - item.speed), rate * dt);
    const nextX = item.root.position.x - Math.sin(item.root.rotation.y) * item.speed * dt;
    const nextZ = item.root.position.z - Math.cos(item.root.rotation.y) * item.speed * dt;
    if (!collidesWithWorld(nextX, nextZ, item)) {
      item.root.position.x = nextX;
      item.root.position.z = nextZ;
    } else {
      item.speed = 0;
      item.root.rotation.y += Math.sign(angle || 1) * dt;
    }
    for (const wheel of item.wheels) wheel.rotation.x += item.speed * dt * 1.7;
  }

  function driveTraffic(item, dt, keys, obstacles, onCollision) {
    const accel = keys.has('KeyW') || keys.has('ArrowUp') ? 10 : 0;
    const brake = keys.has('KeyS') || keys.has('ArrowDown');
    item.speed += (accel - (brake ? 17 : 0) - (accel ? 0 : 3) * Math.sign(item.speed)) * dt;
    item.speed = Math.max(-6, Math.min(14, item.speed));
    const steer = (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) - (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
    item.root.rotation.y += steer * Math.min(1, Math.abs(item.speed) / 4) * dt * (item.speed >= 0 ? 1.7 : -1.7);
    const x = item.root.position.x - Math.sin(item.root.rotation.y) * item.speed * dt;
    const z = item.root.position.z - Math.cos(item.root.rotation.y) * item.speed * dt;
    const hit = obstacles.find(other =>
      other && other !== item && Math.hypot(x - other.root.position.x, z - other.root.position.z) < 2.4
    );
    if (hit || collidesWithWorld(x, z, item)) {
      if (hit) onCollision?.(item, hit);
      item.speed = 0;
    } else {
      item.root.position.x = x;
      item.root.position.z = z;
    }
    for (const wheel of item.wheels) wheel.rotation.x += item.speed * dt * 1.7;
  }

  return {
    items,
    nearestStopped(position, maxDistance = 4.2) {
      let nearest = null;
      let distance = maxDistance;
      for (const item of items) {
        if (item.occupied || Math.abs(item.speed) > .65) continue;
        const candidate = Math.hypot(position.x - item.root.position.x, position.z - item.root.position.z);
        if (candidate < distance) { nearest = item; distance = candidate; }
      }
      return nearest;
    },
    update(dt, playerPosition, activeTraffic = null, keys = new Set(), parkedItems = [], onCollision) {
      const obstacles = [...items, ...parkedItems];
      if (playerPosition && !activeTraffic) {
        obstacles.push({ root: { position: playerPosition }, halfWidth: .45 });
      }
      for (const item of items) {
        if (item === activeTraffic) {
          item.occupied = true;
          driveTraffic(item, dt, keys, obstacles, onCollision);
          continue;
        }
        item.occupied = false;
        updateTraffic(item, dt, obstacles);
      }
    }
  };
}
