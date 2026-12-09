import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Double-convoluted bellows reference: Firestone Airide, Airmount Engineering Manual, p. 11.
// https://www.firestoneairide.com/content/dam/fsip/pdfs/airomatic/ASAM_EN.pdf#page=11
function airSpring(parent, { add, cylinder }, { x, z, radius, height, inletAtBottom = false }) {
  // The metal end plates stay rigid while the two rubber lobes change shape.
  const contour = [
    [0.69, 0],
    [0.77, 0.045],
    [0.91, 0.11],
    [0.99, 0.2],
    [1, 0.27],
    [0.94, 0.35],
    [0.78, 0.43],
    [0.69, 0.48],
    [0.69, 0.52],
    [0.78, 0.57],
    [0.94, 0.65],
    [1, 0.73],
    [0.99, 0.8],
    [0.91, 0.89],
    [0.77, 0.955],
    [0.69, 1],
  ].map(([r, y]) => new THREE.Vector2(radius * r, height * y));
  const profile = new THREE.SplineCurve(contour).getPoints(48);
  const swellAt = (t) => Math.sin(Math.PI * 2 * t) ** 2 * 0.09;
  const flexible = (geometry) => {
    const vertices = geometry.getAttribute('position');
    const bulge = [];
    for (let i = 0; i < vertices.count; i += 1) {
      const swell = swellAt(vertices.getY(i) / height);
      bulge.push(vertices.getX(i) * swell, 0, vertices.getZ(i) * swell);
    }
    geometry.morphTargetsRelative = true;
    geometry.morphAttributes.position = [new THREE.Float32BufferAttribute(bulge, 3)];
    return geometry;
  };
  const flex = new THREE.Group();
  flex.name = 'rubber-bellows';
  parent.add(flex);
  const rubber = add(
    flex,
    flexible(new THREE.LatheGeometry(profile, 64)),
    'bellowRubber',
    [0, 0, 0],
  );

  const hoop = add(flex, new THREE.TorusGeometry(radius * 0.728, 0.005, 10, 56), 'bellowBand', [
    0,
    height / 2,
    0,
  ]);
  hoop.rotation.x = Math.PI / 2;
  // Faint mould lines and fabric ribs follow the rubber profile.
  const seams = [0.205, 0.795].map((t) => {
    const seam = add(flex, new THREE.TorusGeometry(radius * 0.996, 0.0013, 6, 64), 'bellowBand', [
      0,
      height * t,
      0,
    ]);
    seam.rotation.x = Math.PI / 2;
    return [seam, t];
  });
  const ribs = [];
  for (let rib = 0; rib < 24; rib += 1) {
    const a = (rib * Math.PI) / 12;
    for (const [start, end] of [
      [0.1, 0.4],
      [0.6, 0.9],
    ]) {
      const points = profile
        .filter((point) => point.y >= start * height && point.y <= end * height)
        .map(
          ({ x: r, y }) =>
            new THREE.Vector3(Math.cos(a) * (r + 0.00065), y, Math.sin(a) * (r + 0.00065)),
        );
      const path = new THREE.CatmullRomCurve3(points);
      ribs.push(new THREE.TubeGeometry(path, 8, 0.00085, 4));
    }
  }
  const ribsMesh = add(flex, flexible(mergeGeometries(ribs)), 'bellowRubber', [0, 0, 0]);
  ribs.forEach((geometry) => geometry.dispose());

  const endPlate = (top) => {
    const group = new THREE.Group();
    group.name = top ? 'upper-bead-plate' : 'lower-bead-plate';
    parent.add(group);
    const sign = top ? 1 : -1;
    cylinder(group, 'steel', radius * 0.79, 0.019, [0, sign * 0.008, 0]);
    const rim = add(group, new THREE.TorusGeometry(radius * 0.755, 0.006, 10, 48), 'bolt', [
      0,
      sign * 0.003,
      0,
    ]);
    rim.rotation.x = Math.PI / 2;
    for (const offset of [-0.46, 0.46]) {
      cylinder(group, 'steel', 0.019, 0.007, [radius * offset, sign * 0.019, 0]);
      add(group, new THREE.CylinderGeometry(0.0135, 0.0135, 0.013, 6), 'bolt', [
        radius * offset,
        sign * 0.027,
        0,
      ]);
      cylinder(group, 'frame', 0.007, 0.018, [radius * offset, sign * 0.031, 0]);
    }
    if (top !== inletAtBottom) {
      add(group, new THREE.CylinderGeometry(0.017, 0.017, 0.021, 6), 'airBrass', [
        0,
        sign * 0.025,
        0.032,
      ]);
      cylinder(group, 'airBrass', 0.011, 0.029, [0, sign * 0.036, 0.043], 'z');
      cylinder(group, 'airLine', 0.014, 0.009, [0, sign * 0.036, 0.059], 'z');
    }
    return group;
  };
  const lower = endPlate(false);
  const upper = endPlate(true);
  parent.position.set(x, 0, z);
  return (bottom, top) => {
    const gap = top - bottom;
    lower.position.y = bottom;
    upper.position.y = top;
    flex.position.y = bottom;
    flex.scale.y = gap / height;
    const compression = THREE.MathUtils.clamp((height - gap) / (height * 0.55), 0, 1);
    rubber.morphTargetInfluences[0] = ribsMesh.morphTargetInfluences[0] = compression;
    for (const [seam, t] of seams) {
      seam.scale.x = seam.scale.y = 1 + compression * swellAt(t);
    }
  };
}

// Under-beam layout, adapted as an illustrative trailer fitment.
// https://www.hendrickson-intl.com/getattachment/affe4007-9746-4c77-a2ac-f5f88754092b/L801.pdf
export function buildTrailerAirSuspension(parent, axle, paint) {
  const { part, cylinder, rounded, add } = paint;
  const { x, key } = axle;
  const movingParts = [];
  const inspect = { chassis: true, airAxleKey: key };
  const hose = (group, points) =>
    add(
      group,
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),
        30,
        0.008,
        8,
      ),
      'airLine',
      [0, 0, 0],
    );
  const airLines = part(
    parent,
    `${key}-air-lines`,
    'Lift axle air lines',
    'Air lines carry compressed air to the ride springs and lift bags.',
    inspect,
  );

  for (const side of [-1, 1]) {
    const z = side * 0.53;
    const label = side > 0 ? 'right' : 'left';
    const rideX = x - 0.3;
    const liftX = x + 0.18;
    const ride = part(
      parent,
      `${key}-${label}-ride-air-spring`,
      `Ride air spring · ${label}`,
      'This two-lobe air bag supports the trailer when the axle is down. The steel plates and centre ring hold the rubber bellows in shape.',
      { ...inspect, airSpring: true },
    );
    const lift = part(
      parent,
      `${key}-${label}-lift-air-spring`,
      `Lift air bag · ${label}`,
      'This separate two-lobe bag pushes the lift linkage up. Watch the lift bag extend as the ride spring shortens.',
      { ...inspect, airSpring: true },
    );
    const setRide = airSpring(ride, paint, { x: rideX, z, radius: 0.163, height: 0.31 });
    const setLift = airSpring(lift, paint, {
      x: liftX,
      z: z * 0.71,
      radius: 0.105,
      height: 0.225,
      inletAtBottom: true,
    });

    const arm = part(
      parent,
      `${key}-${label}-trailing-arm`,
      `Trailing arm · ${label}`,
      'The pivoted arm links the axle to the trailer frame and carries the lower air spring mount.',
      inspect,
    );
    const beam = rounded(arm, 'frame', [1, 0.095, 0.15], [0, 0, 0], 0.033);
    const saddle = rounded(arm, 'steel', [0.21, 0.06, 0.23], [rideX, 0.68, z], 0.015);
    rounded(arm, 'frame', [0.18, 0.285, 0.23], [x + 0.49, 0.925, z], 0.025);
    cylinder(arm, 'bolt', 0.061, 0.255, [x + 0.49, 0.795, z], 'z');
    const liftBracket = rounded(arm, 'frame', [0.21, 0.04, 0.31], [liftX, 0.745, z * 0.83], 0.013);
    rounded(arm, 'frame', [0.23, 0.06, 0.29], [liftX, 0.561, z * 0.82], 0.015);
    rounded(arm, 'steel', [0.27, 0.045, 0.32], [rideX, 1.031, z], 0.016);

    const damper = part(
      parent,
      `${key}-${label}-damper`,
      `Shock absorber · ${label}`,
      'The telescoping shock absorber slows bouncing after a bump.',
      inspect,
    );
    const housing = cylinder(damper, 'frame', 0.038, 1, [0, 0, 0]);
    const rod = cylinder(damper, 'bolt', 0.019, 1, [0, 0, 0]);
    const fixed = new THREE.Vector3(x + 0.24, 1.01, z + side * 0.13);
    cylinder(damper, 'bolt', 0.023, 0.053, fixed.toArray(), 'z');
    hose(airLines, [
      [rideX, 1.053, z + 0.06],
      [rideX + 0.05, 1.075, z + 0.1],
      [x + 0.22, 1.09, z + 0.1],
      [x + 0.35, 1.06, z * 0.61],
    ]);
    hose(airLines, [
      [liftX, 0.55, z * 0.71 + 0.06],
      [liftX + 0.17, 0.54, z * 0.71 + 0.09],
      [x + 0.52, 0.75, z * 0.62],
      [x + 0.35, 1.06, z * 0.61],
    ]);
    cylinder(airLines, 'airBrass', 0.015, 0.058, [x + 0.35, 1.054, z * 0.61], 'x');
    const up = new THREE.Vector3(0, 1, 0);
    const hanging = new THREE.Vector3(x - 0.06, 0.69, z + side * 0.13);
    const pivot = new THREE.Vector3(x + 0.49, 0.795, z);
    const armEnd = new THREE.Vector3(rideX, 0.66, z);
    const direction = new THREE.Vector3();
    const lowerEye = cylinder(damper, 'bolt', 0.025, 0.057, hanging.toArray(), 'z');
    movingParts.push((rise) => {
      setRide(0.693 + rise, 1.005);
      setLift(0.581, 0.729 + rise * 0.45);
      liftBracket.position.y = 0.745 + rise * 0.45;
      saddle.position.y = 0.652 + rise;
      armEnd.y = 0.64 + rise;
      direction.subVectors(armEnd, pivot);
      beam.position.copy(pivot).addScaledVector(direction, 0.5);
      beam.scale.x = direction.length() + 0.1;
      beam.rotation.z = Math.atan2(-direction.y, -direction.x);
      hanging.y = 0.69 + rise;
      lowerEye.position.copy(hanging);
      direction.subVectors(fixed, hanging);
      const length = direction.length();
      direction.normalize();
      const half = length * 0.54;
      rod.scale.y = length;
      rod.position.copy(hanging).addScaledVector(direction, length / 2);
      rod.quaternion.setFromUnitVectors(up, direction);
      housing.scale.y = half;
      housing.position.copy(fixed).addScaledVector(direction, -half / 2);
      housing.quaternion.copy(rod.quaternion);
    });
  }
  const move = (rise) => movingParts.forEach((update) => update(rise));
  move(0);
  return move;
}
