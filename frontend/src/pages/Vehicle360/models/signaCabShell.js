import * as THREE from 'three';

// Height, front centre, rear edge, half width and front corner sweep, in metres.
const sections = [
  [1.12, 5.52, 3.16, 1.12, 0.14],
  [1.29, 5.66, 3.12, 1.16, 0.17],
  [1.72, 5.72, 3.11, 1.175, 0.2],
  [2.04, 5.69, 3.11, 1.175, 0.18],
  [2.31, 5.63, 3.11, 1.17, 0.17],
  [2.43, 5.6, 3.11, 1.165, 0.164],
  [2.73, 5.53, 3.11, 1.15, 0.15],
  [3.08, 5.44, 3.12, 1.13, 0.145],
  [3.22, 5.4, 3.13, 1.12, 0.14],
  [3.34, 5.32, 3.15, 1.1, 0.14],
  [3.43, 5.15, 3.25, 1.01, 0.13],
  [3.48, 4.91, 3.44, 0.82, 0.11],
];

function sectionAt(y, column) {
  const index = sections.findIndex(([height]) => height >= y);
  const upper = sections[index < 0 ? sections.length - 1 : index];
  const lower = sections[Math.max(0, (index < 0 ? sections.length - 1 : index) - 1)];
  const t =
    upper === lower ? 0 : THREE.MathUtils.clamp((y - lower[0]) / (upper[0] - lower[0]), 0, 1);
  return THREE.MathUtils.lerp(lower[column], upper[column], t);
}

function frontX(y, z) {
  return sectionAt(y, 1) - sectionAt(y, 4) * Math.pow(Math.abs(z) / sectionAt(y, 3), 3.2);
}

const doorWindow = [
  [4.04, 2.395],
  [4.065, 3.047],
  [5.155, 3.06],
  [5.3, 2.46],
  [5.264, 2.404],
];
const sleeperWindow = [
  [3.3, 2.51],
  [3.3, 2.91],
  [3.733, 2.91],
  [3.786, 2.85],
  [3.786, 2.51],
];
const doorPanel = [
  [3.96, 1.52],
  [3.91, 1.66],
  [3.96, 3.004],
  [4.04, 3.105],
  [5.191, 3.13],
  [5.394, 2.338],
  [5.402, 1.485],
  [5.312, 1.42],
  [4.14, 1.43],
];

function shellGeometry() {
  const positions = [];
  const indices = [];
  const uv = [];
  const subdivisions = 24;
  const samples = subdivisions + 1;
  const ringSize = samples + 4;
  for (const section of sections) {
    const [y, front, rear, width, sweep] = section;
    for (let i = 0; i < samples; i++) {
      const z = ((i / subdivisions) * 2 - 1) * width;
      positions.push(front - sweep * Math.pow(Math.abs(z) / width, 3.2), y, z);
      uv.push(z * 0.72 + 0.86, (y - 1.12) * 0.76);
    }
    positions.push(
      rear + 0.14,
      y,
      width,
      rear,
      y,
      width - 0.14,
      rear,
      y,
      -width + 0.14,
      rear + 0.14,
      y,
      -width,
    );
    for (const u of [2.6, 3.4, 4.7, 5.5]) uv.push(u, (y - 1.12) * 0.76);
  }
  for (let row = 0; row < sections.length - 1; row++) {
    for (let column = 0; column < ringSize; column++) {
      if (column === samples - 1 || column === ringSize - 1) continue;
      // Leave a real opening behind the curved front windshield.
      if (
        sections[row][0] >= 2.43 &&
        sections[row + 1][0] <= 3.08 &&
        column >= 3 &&
        column < subdivisions - 3
      )
        continue;
      const here = row * ringSize + column;
      const next = row * ringSize + ((column + 1) % ringSize);
      indices.push(here, here + ringSize, next, next, here + ringSize, next + ringSize);
    }
  }
  for (let column = 1; column < ringSize - 1; column++) {
    const last = (sections.length - 1) * ringSize;
    indices.push(0, column, column + 1, last, last + column + 1, last + column);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function sideSurface(outline, holes, side, offset) {
  const vectors = (points) => points.map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape(vectors(outline));
  shape.holes = holes.map((hole) => new THREE.Path(vectors(hole)));
  const geometry = new THREE.ShapeGeometry(shape);
  const vertices = geometry.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    vertices.setZ(i, side * (sectionAt(vertices.getY(i), 3) + offset));
  }
  if (side < 0) {
    const indices = geometry.index.array;
    for (let i = 0; i < indices.length; i += 3) {
      [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

function frameSidePane(parent, points, side, paint, offset) {
  const { add } = paint;
  const route = points.map(([x, y]) => new THREE.Vector3(x, y, side * (sectionAt(y, 3) + offset)));
  route.push(route[0]);
  for (let i = 1; i < route.length; i++) {
    const segment = new THREE.LineCurve3(route[i - 1], route[i]);
    add(parent, new THREE.TubeGeometry(segment, 2, 0.021, 8), 'trim', [0, 0, 0]);
  }
  add(parent, sideSurface(points, [], side, offset), 'windshield', [0, 0, 0]);
}

export function buildSignaDoorSkin(door, cab, side, paint) {
  const { add, rounded } = paint;
  add(door, sideSurface(doorPanel, [doorWindow], side, 0.025), 'cab', [0, 0, 0]);
  frameSidePane(door, doorWindow, side, paint, 0.036);
  frameSidePane(cab, sleeperWindow, side, paint, 0.018);
  rounded(door, 'trim', [0.051, 0.623, 0.031], [4.57, 2.724, side * 1.202], 0.012);
  const seam = doorPanel.map(([x, y]) => new THREE.Vector3(x, y, side * (sectionAt(y, 3) + 0.018)));
  seam.push(seam[0]);
  for (let i = 1; i < seam.length; i++) {
    add(
      door,
      new THREE.TubeGeometry(new THREE.LineCurve3(seam[i - 1], seam[i]), 2, 0.009, 6),
      'trim',
      [0, 0, 0],
    );
  }
}

function fasciaSurface({ add }, parent, finish, width, lower, upper, offset) {
  const geometry = new THREE.PlaneGeometry(1, 1, 28, 16);
  const vertices = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < vertices.count; i++) {
    const span = 2 * uv.getX(i) - 1;
    const y = THREE.MathUtils.lerp(lower(span), upper(span), uv.getY(i));
    const z = -span * width(y);
    vertices.setXYZ(i, frontX(y, z) + offset, y, z);
  }
  geometry.computeVertexNormals();
  return add(parent, geometry, finish, [0, 0, 0]);
}

function grilleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#151719';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = -5; y < 195; y += 12) {
    for (let x = -8; x < 778; x += 19) {
      const center = x + (((y + 5) / 12) % 2) * 9.5;
      ctx.beginPath();
      for (let p = 0; p < 6; p++) {
        const angle = (p * Math.PI) / 3;
        ctx.lineTo(center + 9 * Math.cos(angle), y + 7.5 * Math.sin(angle));
      }
      ctx.closePath();
      ctx.fillStyle = '#101113';
      ctx.fill();
      ctx.strokeStyle = '#44494b';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function buildSignaFascia(cab, front, paint, decals, badge) {
  const { add, box, rounded } = paint;
  add(cab, shellGeometry(), 'cab', [0, 0, 0]);
  const outline = [
    ...sections.map(([y, x, , , sweep]) => [x - sweep, y]),
    ...sections
      .slice()
      .reverse()
      .map(([y, , rear]) => [rear + 0.14, y]),
  ];
  for (const side of [-1, 1]) {
    add(cab, sideSurface(outline, [doorWindow, sleeperWindow], side, 0), 'cab', [0, 0, 0]);
  }
  const glassWidth = (y) => 1.05 - (y - 2.37) * 0.09;
  const glassBottom = (s) => 2.35 + 0.04 * s ** 2;
  const glassTop = (s) => 3.156 - 0.075 * s ** 4;
  const framePath = [];
  for (const [edge, direction] of [
    [glassBottom, 1],
    [glassTop, -1],
  ]) {
    for (let i = 0; i <= 20; i++) {
      const span = (i / 10 - 1) * direction;
      const y = edge(span);
      const z = span * glassWidth(y);
      framePath.push(new THREE.Vector3(frontX(y, z) + 0.024, y, z));
    }
  }
  const seal = new THREE.CatmullRomCurve3(framePath, true, 'centripetal');
  add(cab, new THREE.TubeGeometry(seal, 96, 0.024, 8, true), 'trim', [0, 0, 0]);
  fasciaSurface(
    paint,
    cab,
    'windshield',
    (y) => glassWidth(y) - 0.007,
    (s) => glassBottom(s) + 0.01,
    (s) => glassTop(s) - 0.009,
    0.026,
  );
  fasciaSurface(
    paint,
    cab,
    'charcoal',
    (y) => glassWidth(y) - 0.018,
    glassBottom,
    (s) => glassBottom(s) + 0.058,
    0.028,
  );
  for (const side of [-1, 1]) {
    const route = [
      [2.41, side * 0.83],
      [2.44, side * 0.55],
      [2.48, side * 0.27],
      [2.5, side * 0.07],
    ].map(([y, z]) => new THREE.Vector3(frontX(y, z) + 0.038, y, z));
    add(
      cab,
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(route), 12, 0.013, 7),
      'trim',
      [0, 0, 0],
    );
    rounded(cab, 'trim', [0.038, 0.033, 0.086], [5.567, 2.382, side * 0.8], 0.01);
  }

  const grilleBottom = (s) => 1.64 + 0.18 * s ** 4;
  const grilleTop = (s) => 2.025 + 0.075 * s ** 2;
  fasciaSurface(paint, front, 'steel', () => 1.045, grilleBottom, grilleTop, 0.024);
  const grille = fasciaSurface(
    paint,
    front,
    'charcoal',
    () => 0.997,
    (s) => grilleBottom(s) + 0.041,
    (s) => grilleTop(s) - 0.04,
    0.032,
  );
  if (decals) {
    grille.material = grille.material.clone();
    grille.material.map = grilleTexture();
    if (grille.material.map) grille.material.color.set('#d1d3d4');
  }
  fasciaSurface(
    paint,
    front,
    'cab',
    () => 1.033,
    (s) => 1.95 + 0.13 * s ** 2,
    (s) => 2.075 + 0.052 * s ** 2,
    0.048,
  );
  fasciaSurface(
    paint,
    front,
    'steel',
    () => 1.045,
    (s) => 2.067 + 0.047 * s ** 2,
    (s) => 2.112 + 0.045 * s ** 2,
    0.053,
  );
  if (decals) {
    const mount = rounded(front, 'charcoal', [0.025, 0.187, 0.26], [5.772, 1.979, 0], 0.012);
    badge(front, [mount.position.x + 0.016, 1.98, 0], 0.237, 0.159);
    badge(front, [5.822, 1.354, 0], 0.238, 0.072, 'SIGNA');
    badge(front, [5.666, 2.22, 0], 0.25, 0.083, 'TATA', Math.PI / 2, '#777a78');
  }
  for (let row = 0; row < 3; row++) {
    const position = 2.194 + row * 0.027;
    for (const side of [-1, 1]) {
      const z = side * 0.282;
      rounded(
        front,
        'frame',
        [0.019, 0.011, 0.125],
        [frontX(position, z) + 0.01, position, z],
        0.005,
      );
    }
  }
  rounded(front, 'trim', [0.3, 0.37, 2.38], [5.568, 1.311, 0], 0.078);
  rounded(front, 'frame', [0.111, 0.168, 1.28], [5.742, 1.302, 0], 0.026);
  for (let index = -6; index <= 6; index++) {
    box(front, 'charcoal', [0.018, 0.099, 0.055], [5.801, 1.301, index * 0.089]);
  }
  rounded(front, 'charcoal', [0.02, 0.081, 0.32], [5.813, 1.36, 0], 0.012);
  rounded(front, 'frame', [0.13, 0.11, 2.06], [5.72, 0.92, 0], 0.022);
}
