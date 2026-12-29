export function createPlayer(THREE, camera, domElement, colliders) {
  const root = new THREE.Group();
  root.position.set(-15, 0, 0);
  const uniform = new THREE.MeshStandardMaterial({ color: 0x9d8054, roughness: .8 });
  const darkKhaki = new THREE.MeshStandardMaterial({ color: 0x66543a, roughness: .8 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xb97d5b, roughness: .9 });
  const black = new THREE.MeshStandardMaterial({ color: 0x171b1c, roughness: .4 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd5ad50, metalness: .6, roughness: .35 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(.72, .95, .38), uniform);
  torso.position.y = 1.42; torso.castShadow = true; root.add(torso);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(.75, .12, .41), black); belt.position.y = 1.03; root.add(belt);
  const badge = new THREE.Mesh(new THREE.CircleGeometry(.075, 8), gold);
  badge.position.set(.22, 1.63, .204); root.add(badge);
  const head = new THREE.Group(); head.position.y = 2.17; root.add(head);
  const face = new THREE.Mesh(new THREE.SphereGeometry(.28, 16, 12), skin); face.scale.set(.84, 1, .87); head.add(face);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .14, 16), darkKhaki); cap.position.y = .28; head.add(cap);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(.48, .045, .35), darkKhaki); brim.position.set(0, .21, .16); head.add(brim);
  const shades = new THREE.Mesh(new THREE.BoxGeometry(.4, .1, .12), black); shades.position.set(0, .04, .235); head.add(shades);
  const limbs = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(side * .48, 1.78, 0);
    const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(.13, .5, 4, 8), uniform);
    armMesh.position.y = -.31; armMesh.castShadow = true; arm.add(armMesh); root.add(arm);
    const leg = new THREE.Group(); leg.position.set(side * .2, .98, 0);
    const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(.16, .55, 4, 8), darkKhaki);
    legMesh.position.y = -.39; legMesh.castShadow = true; leg.add(legMesh);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(.28, .15, .4), black); boot.position.set(0, -.76, .08); leg.add(boot); root.add(leg);
    limbs.push({ arm, leg, side });
  }
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(.52, 20), new THREE.MeshBasicMaterial({ color: 0x17201a, transparent: true, opacity: .22 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = .035; root.add(shadow);
  root.traverse(obj => { if (obj.isMesh) { obj.castShadow = true; obj.receiveShadow = true; } });

  const keys = new Set();
  const onKeyDown = e => { keys.add(e.code); if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); };
  const onKeyUp = e => keys.delete(e.code);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  let yaw = Math.PI, pitch = .28, dragging = false, lastX = 0, lastY = 0;
  domElement.addEventListener('pointerdown', e => { if (e.button === 0) { dragging = true; lastX = e.clientX; lastY = e.clientY; domElement.setPointerCapture(e.pointerId); } });
  domElement.addEventListener('pointermove', e => {
    if (!dragging) return;
    yaw -= (e.clientX - lastX) * .006;
    pitch = Math.max(.05, Math.min(.72, pitch + (e.clientY - lastY) * .004));
    lastX = e.clientX; lastY = e.clientY;
  });
  domElement.addEventListener('pointerup', () => { dragging = false; });
  let verticalSpeed = 0, grounded = true, moving = false;
  const forward = new THREE.Vector3();
  function blocked(x, z) {
    const radius = .45;
    return colliders.some(c => x + radius > c.minX && x - radius < c.maxX && z + radius > c.minZ && z - radius < c.maxZ);
  }
  function update(dt, active = true) {
    if (!active) {
      camera.position.lerp(new THREE.Vector3(root.position.x, root.position.y + 4, root.position.z + 7), 1 - Math.exp(-4 * dt));
      camera.lookAt(root.position.x, root.position.y + 1.2, root.position.z);
      return;
    }
    const forwardInput = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const sideInput = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    moving = Math.abs(forwardInput) + Math.abs(sideInput) > 0;
    const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 8.2 : 5.2;
    forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(-forward.z, 0, forward.x);
    const move = forward.clone().multiplyScalar(forwardInput).addScaledVector(right, sideInput);
    if (move.lengthSq() > 0) {
      move.normalize();
      const nx = root.position.x + move.x * speed * dt;
      const nz = root.position.z + move.z * speed * dt;
      if (!blocked(nx, root.position.z)) root.position.x = nx;
      if (!blocked(root.position.x, nz)) root.position.z = nz;
      root.rotation.y = Math.atan2(-move.x, -move.z);
    }
    if (keys.has('Space') && grounded) { verticalSpeed = 5.3; grounded = false; }
    verticalSpeed -= 14 * dt;
    root.position.y = Math.max(0, root.position.y + verticalSpeed * dt);
    if (root.position.y === 0) { verticalSpeed = 0; grounded = true; }
    const swing = moving ? Math.sin(performance.now() * (speed > 6 ? .015 : .011)) * .6 : 0;
    for (const limb of limbs) {
      limb.arm.rotation.x = moving ? swing * limb.side : 0;
      limb.leg.rotation.x = moving ? -swing * limb.side : 0;
    }
    const distance = 7.5;
    const target = new THREE.Vector3(root.position.x + Math.sin(yaw) * Math.cos(pitch) * distance,
      root.position.y + 3.1 + Math.sin(pitch) * distance,
      root.position.z + Math.cos(yaw) * Math.cos(pitch) * distance);
    camera.position.lerp(target, 1 - Math.exp(-7 * dt));
    camera.lookAt(root.position.x, root.position.y + 1.35, root.position.z);
  }
  function setPosition(position) { root.position.copy(position); }
  function getForward() { return new THREE.Vector3(-Math.sin(root.rotation.y), 0, -Math.cos(root.rotation.y)); }
  return {
    root, update, keys, setPosition, getForward,
    get position() { return root.position; },
    get moving() { return moving; },
    dispose() { window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); }
  };
}
