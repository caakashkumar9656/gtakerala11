export function createWorld(THREE, scene, assets) {
  const colliders = [];
  const groundY = 0;
  const streetLights = [];
  const streetLampMaterials = [];
  const windowMaterials = [];
  const shopBoardMaterials = [];
  const roadMaterials = [];
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(260, 260),
    new THREE.MeshStandardMaterial({ color: 0x71845b, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { top: { value: new THREE.Color(0x628eae) }, horizon: { value: new THREE.Color(0xf6b56e) } },
    vertexShader: 'varying vec3 vWorld; void main(){ vec4 p=modelMatrix*vec4(position,1.0); vWorld=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: 'uniform vec3 top; uniform vec3 horizon; varying vec3 vWorld; void main(){ float h=normalize(vWorld).y; float t=smoothstep(-0.12,0.55,h); gl_FragColor=vec4(mix(horizon,top,t),1.0); }'
  });
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(500, 32, 20),
    skyMaterial
  );
  scene.add(sky);

  const sun = new THREE.DirectionalLight(0xffd09a, 3.1);
  sun.position.set(-65, 90, -35);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -125; sun.shadow.camera.right = 125;
  sun.shadow.camera.top = 125; sun.shadow.camera.bottom = -125;
  sun.shadow.bias = -0.0002;
  scene.add(sun);
  const moon = new THREE.DirectionalLight(0x9ab9ed, 0);
  moon.position.set(30, -40, 50);
  scene.add(moon);
  const hemisphere = new THREE.HemisphereLight(0xb8d9eb, 0x70553b, 1.65);
  scene.add(hemisphere);

  const mat = (color, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness });
  const roadMat = mat(0x34383b, 0.96);
  roadMaterials.push(roadMat);
  assets?.applyTexture(roadMat, '/assets/textures/road.jpg', [8, 1]);
  const whiteMat = mat(0xe9e3cb);
  const yellowMat = mat(0xf1c849);
  const concrete = mat(0xb9b4a4);
  const wallTexture = assets?.loadTexture('/assets/textures/wall.jpg');
  function box(name, x, y, z, w, h, d, material, solid = false) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.castShadow = h > 0.5;
    mesh.receiveShadow = true;
    scene.add(mesh);
    if (solid) colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    return mesh;
  }

  // Two crossing town streets and the north-south NH 66 corridor.
  box('Main road', 0, 0.035, 0, 260, 0.07, 13, roadMat);
  box('Cross street', -28, 0.04, 0, 12, 0.08, 260, roadMat);
  box('NH 66', 55, 0.045, 0, 20, 0.09, 260, roadMat);
  for (let x = -125; x < 130; x += 8) {
    if (Math.abs(x + 28) > 10 && Math.abs(x - 55) > 12) box('Road dash', x, .08, 0, 3.4, .025, .16, whiteMat);
  }
  for (let z = -128; z < 130; z += 10) {
    box('Highway dash', 55, .1, z, .16, .025, 4.2, whiteMat);
    box('Highway edge', 44.2, .1, z, .14, .025, 4, yellowMat);
    box('Highway edge', 65.8, .1, z, .14, .025, 4, yellowMat);
  }
  for (let z = -125; z <= 125; z += 10) {
    box('Cross street dash', -28, .095, z, .15, .025, 4.5, whiteMat);
  }
  // Raised sidewalks along the town roads.
  for (const side of [-1, 1]) {
    box('Main sidewalk', 0, .17, side * 8.4, 260, .28, 3.6, concrete);
    box('Highway sidewalk', 55 + side * 11.4, .16, 0, 2.8, .26, 260, concrete);
    box('Cross sidewalk', -28 + side * 8.2, .16, 0, 3.2, .26, 260, concrete);
  }

  const signMaterial = (text, bg = '#f4d9a1', fg = '#24201b') => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024; canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const paint = (image = null) => {
      if (image) ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      else { ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height); }
      ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = 'bold 76px sans-serif'; ctx.fillText(text, 512, 128, 960);
    };
    paint();
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    assets?.loadTexture('/assets/textures/signboard.png').then(board => {
      paint(board.image);
      texture.needsUpdate = true;
    });
    return new THREE.MeshStandardMaterial({ map: texture, roughness: .8 });
  };
  function sign(text, x, y, z, w, h, bg, fg, rotation = 0) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, .14), mat(0x4b3625));
    board.position.set(x, y, z); board.rotation.y = rotation; scene.add(board);
    const faceMaterial = signMaterial(text, bg, fg);
    if (text === 'IFK HQ' || text === 'IFK തട്ടുകട') {
      faceMaterial.emissive = new THREE.Color(0xffb84a);
      faceMaterial.emissiveIntensity = 0;
      shopBoardMaterials.push(faceMaterial);
      const glow = new THREE.PointLight(0xffb84a, 0, 14, 2);
      glow.position.set(x, y, z + (rotation ? -1 : 1));
      scene.add(glow);
      streetLights.push(glow);
    }
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w - .2, h - .18), faceMaterial);
    face.position.set(x, y, z + .08); face.rotation.y = rotation; scene.add(face);
    return [board, face];
  }
  const colors = [0xd67e58, 0xe8d5a1, 0x8fb9a0, 0xd5a5ad, 0xb5c5d7, 0xd8bd75, 0x9fb8a4];
  function building(name, x, z, w, d, h, color, signText, bg = '#f4d9a1') {
    const parts = [];
    const wallMaterial = mat(color);
    wallTexture?.then(texture => {
      wallMaterial.map = texture;
      wallMaterial.needsUpdate = true;
    });
    parts.push(box(`${name} walls`, x, h / 2, z, w, h, d, wallMaterial, true));
    parts.push(box(`${name} roof`, x, h + .12, z, w + .4, .24, d + .4, mat(0x594d3e)));
    const facingZ = z > 0;
    parts.push(...sign(signText, x, h * .68, z + (facingZ ? d / 2 + .09 : -d / 2 - .09), Math.min(w - .5, 10), 1.25, bg, '#28231e', facingZ ? 0 : Math.PI));
    // A simple shaded entrance and windows give the streets visible depth.
    parts.push(box(`${name} door`, x - w * .22, 1.05, z + (facingZ ? d / 2 + .02 : -d / 2 - .02), 1.1, 2.1, .08, mat(0x463527)));
    for (const offset of [-.28, .28]) {
      const windowMaterial = mat(0x9bbac0, .35);
      windowMaterial.emissive = new THREE.Color(0xffc978);
      windowMaterial.emissiveIntensity = 0;
      windowMaterials.push(windowMaterial);
      parts.push(box(`${name} window`, x + w * offset, h * .48, z + (facingZ ? d / 2 + .025 : -d / 2 - .025), 1.5, 1.1, .08, windowMaterial));
    }
    if (name === 'IFK HQ' && assets) {
      const modelGroup = new THREE.Group();
      modelGroup.position.set(x, 0, z);
      scene.add(modelGroup);
      assets.replaceGroup(modelGroup, '/assets/models/building.glb', [w + 1, h + 1, d + 1]).then(replaced => {
        if (replaced) parts.forEach(part => { part.visible = false; });
      });
    }
  }

  building('IFK HQ', -8, 22, 13, 10, 8, 0xd7c08e, 'IFK HQ', '#f1cf76');
  building('IFK Thattukada', 15, 18, 10, 8, 4.5, 0xc66f45, 'IFK തട്ടുകട', '#f3d18d');
  sign('ചേട്ടന്റെ ചായക്കട', -43, 3.1, 4.1, 8, 1.2, '#ebcf90', '#322819');
  sign('ഹരിപ്പാട് - ആലപ്പുഴ', 54, 5.2, -13, 10, 1.3, '#e9d694', '#243d32', Math.PI / 2);

  const lots = [
    [-43, 19], [-59, 23], [-77, 18], [-97, 23], [-116, 18],
    [-43, -20], [-59, -24], [-78, -19], [-98, -24], [-117, -18],
    [18, 37], [37, 32], [17, -22], [37, -28], [82, 24], [98, 21], [117, 25],
    [82, -22], [101, -28], [119, -22], [-8, 49], [-22, 62], [13, 63]
  ];
  lots.forEach(([x, z], i) => {
    if ((Math.abs(x) < 14 && Math.abs(z) < 14) || (Math.abs(x - 55) < 17)) return;
    const w = 9 + (i % 3) * 2, d = 8 + (i % 2) * 2, h = 4.5 + (i % 4) * .8;
    building(`Town house ${i + 1}`, x, z, w, d, h, colors[i % colors.length],
      ['മലബാർ സ്റ്റോർ', 'ചായക്കട', 'ഫാമിലി മാർട്ട്', 'ഹോട്ടൽ ഹരിപ്പാട്'][i % 4]);
  });

  function coconutTree(x, z, scale = 1) {
    const group = new THREE.Group(); group.position.set(x, 0, z); group.scale.setScalar(scale);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.28, .43, 7, 7), mat(0x765335));
    trunk.position.y = 3.5; trunk.rotation.z = -.08; trunk.castShadow = true; group.add(trunk);
    const crown = new THREE.Group(); crown.position.y = 6.8; group.add(crown);
    for (let i = 0; i < 9; i++) {
      const angle = i * Math.PI * 2 / 9;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(.4, 5.2, 5), mat(i % 2 ? 0x39734a : 0x51834c));
      leaf.position.set(Math.sin(angle) * 1.9, -.48, Math.cos(angle) * 1.9);
      leaf.rotation.set(-.48, angle, Math.PI / 2 + angle); leaf.castShadow = true; crown.add(leaf);
    }
    scene.add(group);
    assets?.replaceGroup(group, '/assets/models/coconut_tree.glb', [6, 11, 6]);
  }
  for (const [x, z] of [
    [-7, 12], [-22, 16], [27, 13], [-38, 12], [38, 15], [-6, 34], [34, 40],
    [-62, 10], [-82, 12], [-105, 11], [-62, -12], [-88, -13], [75, 13], [92, 13],
    [74, -13], [102, -15], [-20, -16], [18, -16], [30, -40], [-32, 40], [118, 40], [-118, -43]
  ]) coconutTree(x, z, .8 + (Math.abs(x + z) % 3) * .12);

  function streetlight(x, z, rotation = 0, addGlow = true) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.12, .17, 6, 8), mat(0x424b4e));
    pole.position.set(x, 3, z); scene.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, .13, .13), mat(0x424b4e));
    arm.position.set(x + Math.cos(rotation) * .65, 5.75, z + Math.sin(rotation) * .65); scene.add(arm);
    const lampMaterial = new THREE.MeshStandardMaterial({ color: 0x55534b, emissive: 0xffc86d, emissiveIntensity: 0 });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(.55, .22, .4), lampMaterial);
    lamp.position.set(x + Math.cos(rotation) * 1.3, 5.7, z + Math.sin(rotation) * 1.3); scene.add(lamp);
    if (addGlow) {
      const glow = new THREE.PointLight(0xffc978, 0, 17, 2);
      glow.position.copy(lamp.position);
      scene.add(glow);
      streetLights.push(glow);
    }
    streetLampMaterials.push(lampMaterial);
  }
  let streetlightIndex = 0;
  for (let z = -110; z <= 110; z += 30, streetlightIndex++) {
    const addGlow = streetlightIndex % 2 === 0;
    streetlight(43, z, 0, addGlow); streetlight(67, z, Math.PI, addGlow);
  }
  streetlightIndex = 0;
  for (let x = -115; x <= 115; x += 38, streetlightIndex++) {
    const addGlow = streetlightIndex % 2 === 0;
    streetlight(x, 10, 0, addGlow); streetlight(x, -10, Math.PI, addGlow);
  }

  // Keep the world bounded with invisible collision walls.
  colliders.push(
    { minX: -132, maxX: -128, minZ: -132, maxZ: 132 },
    { minX: 128, maxX: 132, minZ: -132, maxZ: 132 },
    { minX: -128, maxX: 128, minZ: -132, maxZ: -128 },
    { minX: -128, maxX: 128, minZ: 128, maxZ: 132 }
  );
  return {
    colliders,
    groundY,
    bounds: 128,
    sun,
    moon,
    hemisphere,
    skyMaterial,
    roadMaterials,
    streetLights,
    streetLampMaterials,
    windowMaterials,
    shopBoardMaterials
  };
}
