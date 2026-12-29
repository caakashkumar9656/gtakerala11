import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function createAssetManager(THREE) {
  const gltfLoader = new GLTFLoader();
  const textureLoader = new THREE.TextureLoader();
  const models = new Map();
  const textures = new Map();
  const audio = new Map();

  function fallbackTexture(name) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (name.includes('road')) {
      ctx.fillStyle = '#383b3d';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 900; i++) {
        const shade = 45 + Math.random() * 35;
        ctx.fillStyle = `rgba(${shade},${shade},${shade},.28)`;
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
      }
    } else if (name.includes('sign')) {
      ctx.fillStyle = '#e8d198';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#755b36';
      ctx.lineWidth = 12;
      ctx.strokeRect(8, 8, 240, 240);
    } else {
      ctx.fillStyle = '#b99b77';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(76,57,40,.16)';
      ctx.lineWidth = 2;
      for (let y = 0; y < 256; y += 32) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
        for (let x = (y / 32 % 2) * 32; x < 256; x += 64) {
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 32); ctx.stroke();
        }
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 3);
    return texture;
  }

  function loadModel(path) {
    if (!models.has(path)) {
      models.set(path, new Promise(resolve => {
        try {
          gltfLoader.load(path, result => resolve(result.scene || null), undefined, () => resolve(null));
        } catch {
          resolve(null);
        }
      }));
    }
    return models.get(path);
  }

  function loadTexture(path) {
    if (!textures.has(path)) {
      textures.set(path, new Promise(resolve => {
        try {
          textureLoader.load(path, texture => {
            texture.colorSpace = THREE.SRGBColorSpace;
            resolve(texture);
          }, undefined, () => resolve(fallbackTexture(path)));
        } catch {
          resolve(fallbackTexture(path));
        }
      }));
    }
    return textures.get(path);
  }

  function loadAudio(name, path = null) {
    if (!audio.has(name)) {
      const paths = path ? [path] : [`/assets/audio/${name}.mp3`, `/assets/audio/${name}.wav`];
      audio.set(name, (async () => {
        for (const url of paths) {
          const element = await new Promise(resolve => {
            try {
              const candidate = new Audio();
              candidate.preload = 'auto';
              candidate.addEventListener('canplay', () => resolve(candidate), { once: true });
              candidate.addEventListener('error', () => resolve(null), { once: true });
              candidate.src = url;
              candidate.load();
            } catch {
              resolve(null);
            }
          });
          if (element) return element;
        }
        return null;
      })());
    }
    return audio.get(name);
  }

  async function replaceGroup(fallbackGroup, path, targetSize = [2, 2, 4]) {
    const loaded = await loadModel(path);
    if (!loaded) return false;
    const model = loaded.clone(true);
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const largest = Math.max(size.x, size.y, size.z);
    if (!Number.isFinite(largest) || largest <= 0) return false;
    const scale = Math.max(...targetSize) / largest;
    const center = bounds.getCenter(new THREE.Vector3());
    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
    model.traverse(object => {
      if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; }
    });
    fallbackGroup.clear();
    fallbackGroup.add(model);
    return true;
  }

  async function applyTexture(material, path, repeat = [1, 1]) {
    const texture = await loadTexture(path);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat[0], repeat[1]);
    material.map = texture;
    material.needsUpdate = true;
    return texture;
  }

  return { loadModel, loadTexture, loadAudio, replaceGroup, applyTexture };
}
