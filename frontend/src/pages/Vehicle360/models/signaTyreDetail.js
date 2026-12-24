import * as THREE from 'three';

export function createTyreSidewall() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const around = (text, radius, center, spacing) => {
    for (let index = 0; index < text.length; index++) {
      const angle = center + (index - (text.length - 1) / 2) * spacing;
      context.save();
      context.translate(256 + Math.sin(angle) * radius, 256 - Math.cos(angle) * radius);
      context.rotate(angle);
      context.lineWidth = 1.2;
      context.strokeStyle = '#252420';
      context.fillStyle = '#72706a';
      context.strokeText(text[index], 0, 0);
      context.fillText(text[index], 0, 0);
      context.restore();
    }
  };
  context.font = 'bold 21px Arial';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  around('295/90 R20', 187, 0, 0.077);
  around('RADIAL', 189, Math.PI * 0.83, 0.077);
  context.font = 'bold 10px Arial';
  around('R20', 164, Math.PI * 1.62, 0.037);
  for (let i = 0; i < 96; i++) {
    context.save();
    context.translate(256, 256);
    context.rotate((i * Math.PI) / 48);
    context.fillStyle = i % 4 === 0 ? '#62605a' : '#343430';
    context.fillRect(-1, -204, 2, i % 4 === 0 ? 9 : 5);
    context.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({
    map,
    color: '#72716c',
    alphaTest: 0.3,
    roughness: 0.91,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
}

export function treadBlock(steering) {
  const outline = steering
    ? [
        [-0.037, -0.028],
        [-0.025, -0.032],
        [0.03, -0.031],
        [0.039, -0.016],
        [0.039, 0.025],
        [0.021, 0.031],
        [-0.033, 0.03],
      ]
    : [
        [-0.032, -0.036],
        [0.002, -0.036],
        [0.039, -0.021],
        [0.031, 0.003],
        [0.038, 0.023],
        [0.019, 0.035],
        [-0.037, 0.026],
        [-0.024, -0.006],
      ];
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, {
    depth: steering ? 0.004 : 0.009,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelThickness: 0.0018,
    bevelSize: 0.0022,
  }).rotateX(-Math.PI / 2);
}
