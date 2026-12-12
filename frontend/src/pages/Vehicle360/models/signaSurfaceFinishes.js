import * as THREE from 'three';

const finishes = {
  enamel: { tone: 230, grain: 8, cloud: 12, scratches: 25, bump: 0.0012 },
  trailer: { tone: 220, grain: 13, cloud: 28, scratches: 112, bump: 0.0038 },
  bedFloor: { tone: 187, grain: 22, cloud: 37, scratches: 180, bump: 0.005 },
  rubber: { tone: 207, grain: 21, cloud: 17, scratches: 5, bump: 0.0018 },
  casting: { tone: 209, grain: 31, cloud: 28, scratches: 20, bump: 0.0034 },
  steel: { tone: 223, grain: 16, cloud: 24, scratches: 93, bump: 0.0015 },
  plastic: { tone: 224, grain: 27, cloud: 15, scratches: 16, bump: 0.002 },
};

const materialFinish = {
  cab: 'enamel',
  bed: 'trailer',
  bedTrim: 'trailer',
  bedFloor: 'bedFloor',
  rubber: 'rubber',
  bellowRubber: 'rubber',
  bellowBand: 'steel',
  steel: 'steel',
  frame: 'casting',
  engine: 'casting',
  engineDark: 'casting',
  exhaust: 'casting',
  oilPan: 'casting',
  bolt: 'steel',
  trim: 'plastic',
  charcoal: 'plastic',
  diesel: 'plastic',
  def: 'plastic',
};

function valueNoise(x, y, scale, seed) {
  const sx = x * scale;
  const sy = y * scale;
  const ix = Math.floor(sx);
  const iy = Math.floor(sy);
  const wrap = (value) => (value + scale) % scale;
  const cell = (cx, cy) => {
    let n = Math.imul(wrap(cx) + seed, 0x45d9f3b) ^ Math.imul(wrap(cy) + 17, 0x119de1f3);
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  const tx = THREE.MathUtils.smoothstep(sx - ix, 0, 1);
  const ty = THREE.MathUtils.smoothstep(sy - iy, 0, 1);
  return THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(cell(ix, iy), cell(ix + 1, iy), tx),
    THREE.MathUtils.lerp(cell(ix, iy + 1), cell(ix + 1, iy + 1), tx),
    ty,
  );
}

function makeSurface(profile, seed) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const image = context.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const speckle = valueNoise(x / size, y / size, size, seed) - 0.5;
      const cloud = valueNoise(x / size, y / size, 8, seed) - 0.5;
      const mottling = valueNoise(x / size, y / size, 24, seed + 13) - 0.5;
      const tone = profile.tone + speckle * profile.grain + cloud * profile.cloud + mottling * 12;
      const offset = (y * size + x) * 4;
      image.data[offset] = tone;
      image.data[offset + 1] = tone;
      image.data[offset + 2] = tone;
      image.data[offset + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  for (let index = 0; index < profile.scratches; index++) {
    const x = size * valueNoise(index / profile.scratches, 0.27, size, seed + 6);
    const y = size * valueNoise(0.77, index / profile.scratches, size, seed + 8);
    const length = 3 + ((index * 13) % 34);
    context.strokeStyle = index % 3 ? 'rgba(30, 29, 28, 0.13)' : 'rgba(252, 245, 228, 0.26)';
    context.lineWidth = index % 7 ? 0.58 : 0.95;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + length * (profile === finishes.trailer ? 0.28 : 1), y + (index % 7) - 3);
    context.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  const bump = map.clone();
  bump.colorSpace = THREE.NoColorSpace;
  return { map, bump };
}

export function applySignaSurfaceFinishes(materials) {
  const surfaces = new Map();
  for (const [name, finish] of Object.entries(materialFinish)) {
    if (!surfaces.has(finish))
      surfaces.set(finish, makeSurface(finishes[finish], surfaces.size + 19));
    const surface = surfaces.get(finish);
    if (!surface) continue;
    const material = materials[name];
    material.map = surface.map;
    material.bumpMap = surface.bump;
    material.bumpScale = finishes[finish].bump;
    material.vertexColors = true;
    material.userData.signaFinish = finish;
  }
}

export function addSignaRoadWear(root) {
  root.updateMatrixWorld(true);
  const point = new THREE.Vector3();
  root.traverse((mesh) => {
    const finish = mesh.material?.userData?.signaFinish;
    if (!finish || mesh.isInstancedMesh || !mesh.geometry.attributes.position) return;
    const positions = mesh.geometry.attributes.position;
    const colors = new Float32Array(positions.count * 3);
    for (let index = 0; index < positions.count; index++) {
      point.fromBufferAttribute(positions, index).applyMatrix4(mesh.matrixWorld);
      const { x, y, z } = point;
      const noise = valueNoise((x + 14) / 30, (y + z + 2.5) / 8, 44, 31);
      const lowerPanel = 1 - THREE.MathUtils.smoothstep(y, 1.05, 2.16);
      const rimDust = finish === 'rubber' ? 0.18 * (1 - THREE.MathUtils.smoothstep(y, 0, 0.78)) : 0;
      const wear = lowerPanel * (0.14 + noise * 0.27);
      const tone = 0.97 - (wear + rimDust) * (finish === 'enamel' ? 1 : 0.62);
      colors[index * 3] = tone;
      colors[index * 3 + 1] = tone * (1 - wear * 0.11);
      colors[index * 3 + 2] = tone * (1 - wear * 0.2);
    }
    mesh.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  });
}
