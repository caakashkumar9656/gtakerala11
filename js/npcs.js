export function createNPCs(THREE, scene) {
  const defs = [
    { name: 'President Alen', x: -11, z: 15, color: 0xc39a40, tag: 0xffd05d, line: 'Inspector Sudevan, Mathan, Asteroid and Frank Boy are stirring trouble near the junction. Keep an eye on them.' },
    { name: 'Mathan', x: -36, z: 5, color: 0x382d2d, tag: 0xff5353, line: 'You found us, Inspector. Asteroid, Frank—let us see if you can keep up!' },
    { name: 'Asteroid', x: -32, z: -7, color: 0x343948, tag: 0xff5353, line: 'The SUV is waiting, Sudevan. Catch us if you can!' },
    { name: 'Frank Boy', x: -43, z: -3, color: 0x493638, tag: 0xff5353, line: 'Enough talk. The whole crew is leaving together—try to stop us!' },
    { name: 'Karthika', x: 23, z: 12, color: 0x8d536c, tag: 0x5ee5ce, line: 'The evening light looks lovely over Haripad, alle?' },
    { name: 'Gayatri', x: 32, z: 17, color: 0x6a8399, tag: 0x5ee5ce, line: 'Did you try the tea at the thattukada? Super aanu!' },
    { name: 'Abhishek SG', x: 46, z: 27, color: 0x4a7160, tag: 0x5ee5ce, line: 'NH 66 is busy today. Drive safe, Inspector.' },
    { name: 'Pranav', x: 61, z: 32, color: 0x596789, tag: 0x5ee5ce, line: 'Any news from the town junction?' },
    { name: 'Sanjay', x: 77, z: 5, color: 0x9b684e, tag: 0x5ee5ce, line: 'A little rain and a hot chai — that is Kerala.' },
    { name: 'Amal', x: 92, z: -5, color: 0x526c80, tag: 0x5ee5ce, line: 'The highway takes you all the way to Alappuzha.' },
    { name: 'Mishaab', x: 53, z: -33, color: 0x597348, tag: 0x5ee5ce, line: 'Inspector, the town feels peaceful when you are around.' },
    { name: 'Abhimanyu', x: 69, z: -38, color: 0x876c40, tag: 0x5ee5ce, line: 'One day I will drive all the way down the coast!' },
    { name: 'Ethan Hunt', x: 57, z: -48, color: 0x40464b, tag: 0x5ee5ce, line: 'The highway is clear. Mission, should you choose to accept it: enjoy the ride.' },
    { name: 'Adwaid', x: 81, z: 42, color: 0x437d78, tag: 0x68f0ba, line: 'Welcome to Haripad, Inspector! Enthokkeyundu?' }
  ];
  const npcs = defs.map((def, index) => {
    const root = new THREE.Group(); root.position.set(def.x, 0, def.z);
    const outfit = new THREE.MeshStandardMaterial({ color: def.color, roughness: .86 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xb98060, roughness: .9 });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.27, .52, 4, 8), outfit); torso.position.y = 1.15; root.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.23, 12, 10), skin); head.position.y = 1.78; root.add(head);
    const legs = [];
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(.12, .48, 4, 7), new THREE.MeshStandardMaterial({ color: index % 2 ? 0x34383a : 0x514b3f }));
      leg.position.set(side * .14, .48, 0); root.add(leg); legs.push(leg);
    }
    root.traverse(child => { if (child.isMesh) { child.castShadow = true; child.receiveShadow = true; } });
    scene.add(root);
    const tag = createTag(THREE, def.name, def.tag);
    tag.position.set(def.x, 2.55, def.z); scene.add(tag);
    return { ...def, root, tag, legs, phase: index * 1.7, roaming: index > 3 };
  });
  function createTag(THREE, text, color) {
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 96;
    const context = canvas.getContext('2d');
    context.font = '700 48px Arial, sans-serif'; context.textAlign = 'center'; context.textBaseline = 'middle';
    context.lineWidth = 9; context.strokeStyle = 'rgba(12,18,18,.88)'; context.strokeText(text, 256, 48);
    context.fillStyle = `#${color.toString(16).padStart(6, '0')}`; context.fillText(text, 256, 48);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
    sprite.scale.set(Math.max(2.2, text.length * .16), .42, 1);
    return sprite;
  }
  return {
    items: npcs,
    update(time, camera) {
      for (const npc of npcs) {
        if (npc.roaming) {
          const a = time * .22 + npc.phase;
          npc.root.position.x = npc.x + Math.sin(a) * 1.7;
          npc.root.position.z = npc.z + Math.cos(a * .8) * 1.2;
          npc.legs[0].rotation.x = Math.sin(time * 2 + npc.phase) * .12;
          npc.legs[1].rotation.x = -npc.legs[0].rotation.x;
        }
        npc.tag.position.set(npc.root.position.x, 2.55, npc.root.position.z);
        npc.tag.quaternion.copy(camera.quaternion);
      }
    },
    nearest(position, maxDistance = 3.4) {
      let best = null, distance = maxDistance;
      for (const npc of npcs) {
        const d = Math.hypot(position.x - npc.root.position.x, position.z - npc.root.position.z);
        if (d < distance) { best = npc; distance = d; }
      }
      return best;
    }
  };
}
