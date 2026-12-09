import * as THREE from 'three';

export function buildCumminsEngine(tractor, { part, rounded, cylinder, add, panel }) {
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

  // Cast block, six cylinder jackets, stiffening ribs, and scalloped flange.
  rounded(engine, 'engine', [1.34, 0.43, 0.51], [0.015, 0.04, 0], 0.074);
  rounded(engine, 'engine', [1.41, 0.2, 0.65], [0, 0.28, 0], 0.048);
  rounded(engine, 'engineDark', [1.47, 0.095, 0.58], [0, -0.185, 0], 0.026);
  for (let index = 0; index < 6; index += 1) {
    const x = -0.53 + index * 0.216;
    cylinder(engine, 'engine', 0.15, 0.31, [x, 0.14, 0.16]);
    cylinder(engine, 'engine', 0.15, 0.31, [x, 0.14, -0.16]);
    for (const side of [-1, 1]) {
      rounded(engine, 'engineDark', [0.076, 0.148, 0.022], [x, 0.05, side * 0.299], 0.012);
      cylinder(engine, 'bolt', 0.021, 0.022, [x, 0.3, side * 0.327], 'z');
      cylinder(engine, 'bolt', 0.017, 0.021, [x, -0.17, side * 0.3], 'z');
    }
  }

  const top = component(
    'valveCover',
    'Engine top cover',
    'The cover seals the valve gear on top of the cylinder head.',
  );
  rounded(top, 'engineDark', [1.34, 0.17, 0.52], [-0.035, 0.43, 0], 0.071);
  for (const z of [-0.16, 0, 0.16])
    rounded(top, 'engine', [1.08, 0.032, 0.035], [-0.028, 0.51, z], 0.014);
  cylinder(top, 'trim', 0.058, 0.043, [0.39, 0.52, -0.07]);
  for (const x of [-0.47, -0.16, 0.18, 0.49]) cylinder(top, 'bolt', 0.021, 0.021, [x, 0.516, 0.21]);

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
}
