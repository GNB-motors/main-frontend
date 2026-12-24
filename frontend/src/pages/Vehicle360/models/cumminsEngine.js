import * as THREE from 'three';

export function buildCumminsEngine(tractor, { part, rounded, cylinder, add, panel }, decals) {
  const engine = part(
    tractor,
    'engine',
    'Cummins 6.7 L diesel engine',
    'Six-cylinder turbo diesel · 300 hp · 1,100 Nm.',
    { chassis: true, powertrain: true },
  );
  engine.position.set(4.29, 1.06, 0);
  const component = (id, name, detail) =>
    part(engine, id, name, detail, { chassis: true, powertrain: true });
  const pipe = (parent, points, radius, finish = 'steel') => {
    const route = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
    return add(parent, new THREE.TubeGeometry(route, 18, radius, 10), finish, [0, 0, 0]);
  };
  const hex = (parent, radius, length, position, axis = 'y') => {
    const bolt = add(
      parent,
      new THREE.CylinderGeometry(radius, radius, length, 6),
      'bolt',
      position,
    );
    if (axis === 'z') bolt.rotation.x = Math.PI / 2;
    if (axis === 'x') bolt.rotation.z = Math.PI / 2;
  };

  // Cast block, six cylinder jackets, stiffening ribs, and scalloped flange.
  panel(
    engine,
    'engine',
    [
      [-0.69, -0.16],
      [-0.69, 0.2],
      [-0.55, 0.29],
      [0.49, 0.29],
      [0.66, 0.18],
      [0.7, -0.065],
      [0.57, -0.16],
      [0.33, -0.16],
      [0.23, -0.09],
      [-0.38, -0.09],
      [-0.45, -0.16],
    ],
    0.46,
    [0, 0, -0.23],
  );
  rounded(engine, 'engine', [1.41, 0.16, 0.62], [0, 0.275, 0], 0.041);
  rounded(engine, 'engineDark', [1.47, 0.095, 0.58], [0, -0.185, 0], 0.026);
  for (let index = 0; index < 6; index += 1) {
    const x = -0.53 + index * 0.216;
    cylinder(engine, 'engine', 0.15, 0.31, [x, 0.14, 0.16]);
    cylinder(engine, 'engine', 0.15, 0.31, [x, 0.14, -0.16]);
    for (const side of [-1, 1]) {
      rounded(engine, 'engineDark', [0.076, 0.148, 0.022], [x, 0.05, side * 0.299], 0.012);
      rounded(engine, 'engine', [0.039, 0.245, 0.054], [x - 0.08, 0.059, side * 0.262], 0.014);
      cylinder(engine, 'bolt', 0.021, 0.022, [x, 0.3, side * 0.327], 'z');
      cylinder(engine, 'bolt', 0.017, 0.021, [x, -0.17, side * 0.3], 'z');
      if (index % 2 === 0) {
        cylinder(engine, 'engineDark', 0.049, 0.022, [x - 0.012, 0.054, side * 0.321], 'z');
        hex(engine, 0.032, 0.028, [x - 0.012, 0.054, side * 0.34], 'z');
        hex(engine, 0.021, 0.029, [x - 0.084, 0.168, side * 0.316], 'z');
      }
    }
  }

  const top = component(
    'valveCover',
    'Engine top cover',
    'The cover seals the valve gear on top of the cylinder head.',
  );
  rounded(top, 'trim', [1.29, 0.166, 0.49], [-0.035, 0.425, 0], 0.067);
  rounded(top, 'frame', [1.1, 0.028, 0.366], [-0.045, 0.505, 0], 0.013);
  for (const z of [-0.17, 0.17])
    rounded(top, 'oilPan', [1.07, 0.026, 0.031], [-0.028, 0.522, z], 0.01);
  cylinder(top, 'trim', 0.058, 0.043, [0.39, 0.52, -0.07]);
  for (const x of [-0.47, -0.16, 0.18, 0.49]) cylinder(top, 'bolt', 0.021, 0.021, [x, 0.516, 0.21]);
  if (decals) labelValveCover(top);

  const sump = component(
    'oilSump',
    'Engine oil pan',
    'The oil pan holds the oil that lubricates the engine.',
  );
  panel(
    sump,
    'oilPan',
    [
      [-0.66, -0.24],
      [-0.52, -0.37],
      [0.11, -0.37],
      [0.31, -0.3],
      [0.66, -0.28],
      [0.66, -0.2],
      [-0.66, -0.2],
    ],
    0.4,
    [0, 0, -0.2],
  );
  for (const x of [-0.4, -0.28, -0.16, -0.04])
    rounded(sump, 'engineDark', [0.031, 0.11, 0.4], [x, -0.29, 0], 0.013);
  cylinder(sump, 'bolt', 0.042, 0.023, [-0.43, -0.385, 0.075]);

  const turbo = component(
    'turbocharger',
    'Turbo and exhaust manifold',
    'The turbo uses exhaust flow to push more air into the engine.',
  );
  pipe(
    turbo,
    [
      [-0.59, 0.27, 0.38],
      [-0.29, 0.26, 0.43],
      [0.05, 0.21, 0.45],
      [0.42, 0.25, 0.4],
    ],
    0.047,
    'exhaust',
  );
  for (const x of [-0.29, 0.44]) {
    cylinder(turbo, 'steel', 0.058, 0.028, [x, 0.257, 0.433], 'x');
  }
  for (let index = 0; index < 6; index += 1) {
    const x = -0.53 + index * 0.216;
    pipe(
      turbo,
      [
        [x, 0.315, 0.29],
        [x, 0.325, 0.37],
        [x - 0.04, 0.25, 0.41],
      ],
      0.029,
      'exhaust',
    );
  }
  cylinder(turbo, 'exhaust', 0.132, 0.089, [-0.04, 0.19, 0.48], 'z');
  cylinder(turbo, 'steel', 0.105, 0.115, [-0.04, 0.19, 0.574], 'z');
  const turboHousing = add(
    turbo,
    new THREE.TorusGeometry(0.091, 0.03, 12, 32),
    'steel',
    [-0.04, 0.19, 0.633],
  );
  turboHousing.rotation.z = -0.32;
  cylinder(turbo, 'trim', 0.06, 0.017, [-0.04, 0.19, 0.644], 'z');
  for (let blade = 0; blade < 9; blade++) {
    const angle = (blade * Math.PI * 2) / 9;
    const fin = rounded(
      turbo,
      'steel',
      [0.039, 0.007, 0.012],
      [-0.04 + 0.032 * Math.cos(angle), 0.19 + 0.032 * Math.sin(angle), 0.653],
      0.003,
    );
    fin.rotation.z = angle + 0.46;
  }
  hex(turbo, 0.018, 0.012, [-0.04, 0.19, 0.659], 'z');
  pipe(
    turbo,
    [
      [0.025, 0.269, 0.59],
      [0.17, 0.37, 0.57],
      [0.33, 0.365, 0.51],
      [0.37, 0.31, 0.39],
    ],
    0.056,
  );

  const pump = component(
    'fuelInjection',
    'Fuel pump and injector lines',
    'The pump sends diesel to the six injectors.',
  );
  cylinder(pump, 'steel', 0.037, 1.12, [-0.02, 0.27, -0.344], 'x');
  rounded(pump, 'steel', [0.27, 0.21, 0.21], [0.423, 0.13, -0.39], 0.038);
  for (let index = 0; index < 6; index += 1) {
    const x = -0.53 + index * 0.216;
    pipe(
      pump,
      [
        [x, 0.27, -0.35],
        [x, 0.41, -0.32],
        [x + 0.04, 0.44, -0.251],
      ],
      0.009,
    );
    cylinder(pump, 'bolt', 0.016, 0.043, [x, 0.3, -0.35]);
  }
  const filters = component(
    'engineFilters',
    'Engine filters',
    'Spin-on service filters on the side of the engine.',
  );
  for (const x of [0.32, 0.49]) {
    cylinder(filters, 'filter', 0.069, 0.22, [x, -0.062, -0.39]);
    cylinder(filters, 'steel', 0.074, 0.027, [x, 0.057, -0.39]);
    cylinder(filters, 'frame', 0.071, 0.022, [x, 0.076, -0.39]);
    cylinder(filters, 'engineDark', 0.0695, 0.03, [x, -0.1, -0.39]);
    hex(filters, 0.025, 0.024, [x, -0.173, -0.39]);
  }

  const accessories = component(
    'engineBelt',
    'Engine belt and pulleys',
    'The belt runs the alternator and other engine accessories.',
  );
  rounded(accessories, 'engine', [0.12, 0.45, 0.47], [0.69, 0.017, 0], 0.075);
  for (const [y, z, r] of [
    [-0.1, 0, 0.135],
    [0.23, -0.1, 0.103],
    [0.12, 0.17, 0.079],
  ]) {
    cylinder(accessories, 'steel', r, 0.064, [0.773, y, z], 'x');
    cylinder(accessories, 'trim', r + 0.007, 0.026, [0.792, y, z], 'x');
    cylinder(accessories, 'bolt', r * 0.35, 0.033, [0.822, y, z], 'x');
  }
  pipe(
    accessories,
    [
      [0.8, -0.228, 0],
      [0.8, -0.14, 0.152],
      [0.8, 0.1, 0.244],
      [0.8, 0.222, 0.115],
      [0.8, 0.326, -0.125],
      [0.8, 0.17, -0.177],
      [0.8, -0.114, -0.134],
      [0.8, -0.228, 0],
    ],
    0.014,
    'rubber',
  );
  for (const [y, z, radius] of [
    [-0.1, 0, 0.118],
    [0.23, -0.1, 0.085],
  ]) {
    for (let index = 0; index < 5; index++) {
      const angle = (index * Math.PI * 2) / 5;
      cylinder(
        accessories,
        'trim',
        0.011,
        0.004,
        [0.814, y + radius * 0.74 * Math.sin(angle), z + radius * 0.74 * Math.cos(angle)],
        'x',
      );
    }
  }
  const alternator = component(
    'alternator',
    'Alternator',
    'The belt-driven alternator charges the batteries and supplies the electrical system.',
  );
  cylinder(alternator, 'steel', 0.103, 0.245, [0.613, 0.12, 0.175], 'x');
  for (const x of [0.516, 0.562, 0.608, 0.654, 0.7]) {
    cylinder(alternator, 'charcoal', 0.106, 0.014, [x, 0.12, 0.175], 'x');
  }
  cylinder(alternator, 'steel', 0.087, 0.023, [0.747, 0.12, 0.175], 'x');
  cylinder(alternator, 'bolt', 0.031, 0.035, [0.761, 0.12, 0.175], 'x');
  pipe(
    alternator,
    [
      [0.52, 0.145, 0.26],
      [0.39, 0.17, 0.3],
      [0.29, 0.1, 0.28],
    ],
    0.012,
    'airLine',
  );

  const cooling = component(
    'coolantCircuit',
    'Engine coolant lines and water pump',
    'Coolant circulates through the block and radiator.',
  );
  cylinder(cooling, 'steel', 0.083, 0.1, [0.646, 0.33, -0.038], 'x');
  pipe(
    cooling,
    [
      [0.706, 0.33, -0.039],
      [0.775, 0.375, -0.07],
      [0.797, 0.357, -0.166],
      [0.787, 0.265, -0.299],
      [0.667, 0.198, -0.329],
    ],
    0.035,
    'rubber',
  );
  pipe(
    cooling,
    [
      [0.64, 0.32, 0.03],
      [0.62, 0.445, 0.16],
      [0.51, 0.449, 0.296],
      [0.25, 0.422, 0.333],
      [-0.08, 0.421, 0.351],
      [-0.49, 0.415, 0.32],
    ],
    0.023,
    'steel',
  );
  for (const x of [-0.35, 0.37]) {
    cylinder(cooling, 'bolt', 0.031, 0.028, [x, 0.423, 0.338], 'x');
  }

  const chargeAir = component(
    'intakeManifold',
    'Charge-air pipe and intake manifold',
    'Bends, hose couplers and the manifold route charge air to the cylinders.',
  );
  rounded(chargeAir, 'engineDark', [0.89, 0.103, 0.185], [-0.087, 0.278, -0.325], 0.027);
  pipe(
    chargeAir,
    [
      [-0.53, 0.304, -0.365],
      [-0.665, 0.337, -0.354],
      [-0.724, 0.423, -0.291],
      [-0.702, 0.472, -0.154],
      [-0.678, 0.476, -0.048],
    ],
    0.059,
    'steel',
  );
  cylinder(chargeAir, 'rubber', 0.066, 0.082, [-0.683, 0.476, -0.086], 'z');
  for (const z of [-0.121, -0.052]) {
    cylinder(chargeAir, 'steel', 0.068, 0.011, [-0.683, 0.476, z], 'z');
    hex(chargeAir, 0.012, 0.016, [-0.677, 0.55, z]);
  }
  for (let index = 0; index < 6; index++) {
    hex(chargeAir, 0.016, 0.024, [-0.515 + index * 0.173, 0.288, -0.421], 'z');
  }

  const wiring = component(
    'engineHarness',
    'Engine wiring and sensor connectors',
    'The loom links the injectors and engine sensors to the engine controller.',
  );
  pipe(
    wiring,
    [
      [-0.6, 0.055, 0.325],
      [-0.412, 0.084, 0.348],
      [-0.13, 0.09, 0.364],
      [0.181, 0.095, 0.355],
      [0.452, 0.083, 0.326],
      [0.59, 0.147, 0.292],
    ],
    0.014,
    'trim',
  );
  for (let index = 0; index < 6; index++) {
    const x = -0.54 + index * 0.196;
    pipe(
      wiring,
      [
        [x - 0.036, 0.085, 0.345],
        [x, 0.11, 0.375],
        [x + 0.027, 0.192, 0.359],
      ],
      0.008,
      'rubber',
    );
    rounded(wiring, 'charcoal', [0.044, 0.036, 0.035], [x + 0.027, 0.197, 0.358], 0.005);
    rounded(wiring, 'steel', [0.012, 0.024, 0.009], [x + 0.035, 0.201, 0.378], 0.002);
  }
}

function labelValveCover(cover) {
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 136;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.fillStyle = '#252626';
  context.fillRect(0, 0, 480, 136);
  context.fillStyle = '#e3e1d8';
  context.font = 'bold 61px Arial';
  context.fillText('Cummins', 24, 83);
  context.font = '30px Arial';
  context.fillText('ISBe 6.7', 311, 80);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.19),
    new THREE.MeshStandardMaterial({ map, roughness: 0.61, metalness: 0.05 }),
  );
  badge.rotation.x = -Math.PI / 2;
  badge.position.set(-0.085, 0.524, 0);
  cover.add(badge);
}
