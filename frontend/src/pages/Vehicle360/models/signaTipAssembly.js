import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { tataEmblemPaths } from './tataEmblem';
import { addSignaRoadWear, applySignaSurfaceFinishes } from './signaSurfaceFinishes';
import { createTyreSidewall, treadBlock } from './signaTyreDetail';
import { buildSignaDoorSkin, buildSignaFascia } from './signaCabShell';
import { buildCumminsEngine } from './cumminsEngine';
import { buildTrailerAirSuspension } from './trailerAirSuspension';

const tyreRadius = (20 * 0.0254 + 2 * 0.295 * 0.9) / 2;
const steerAxle = 4.75;

export function buildSignaTipAssembly(definition, { decals = false } = {}) {
  const root = new THREE.Group();
  const tractor = new THREE.Group();
  const trailer = new THREE.Group();
  root.add(tractor, trailer);
  const firstDrive = steerAxle - definition.wheelbase;
  const tandem = definition.tractorAxles === 3;
  const driveAxles = tandem ? [firstDrive, firstDrive - 1.32] : [firstDrive];
  const liftMount = new THREE.Group();
  trailer.add(liftMount);
  const liftSuspension = [];
  const parts = new Map();

  function part(parent, id, title, detail, options = {}) {
    const group = new THREE.Group();
    group.name = id;
    group.userData.partId = id;
    parent.add(group);
    let assembly = parent;
    while (assembly.parent !== root) assembly = assembly.parent;
    parts.set(id, {
      id,
      group,
      title,
      detail,
      assembly: assembly === tractor ? 'tractor' : 'trailer',
      ...options,
    });
    return group;
  }

  const palette = {
    cab: ['#e1e0da', 0.31, 0.08],
    glass: ['#1c2832', 0.22, 0.49],
    trim: ['#25282b', 0.75, 0.08],
    charcoal: ['#181a1c', 0.83, 0.05],
    rubber: ['#252525', 0.89, 0],
    bellowRubber: ['#26292c', 0.61, 0.04],
    bellowBand: ['#42454a', 0.53, 0.23],
    airBrass: ['#99834f', 0.43, 0.46],
    airLine: ['#a34c38', 0.64, 0.05],
    steel: ['#85898c', 0.42, 0.63],
    frame: ['#333638', 0.67, 0.25],
    bed: ['#173655', 0.44, 0.15],
    bedTrim: ['#102944', 0.42, 0.21],
    bedFloor: ['#293b4b', 0.66, 0.33],
    stripe: ['#e5b439', 0.48, 0.12],
    lamp: ['#e6e8dc', 0.15, 0.34],
    red: ['#b32c27', 0.38, 0.16],
    amber: ['#f39d31', 0.41, 0.1],
    diesel: ['#41474b', 0.68, 0.06],
    def: ['#343c42', 0.62, 0.03],
    defCap: ['#1964ab', 0.48, 0.03],
    engine: ['#973329', 0.51, 0.28],
    engineDark: ['#562923', 0.47, 0.3],
    exhaust: ['#685b52', 0.69, 0.31],
    oilPan: ['#414347', 0.56, 0.32],
    filter: ['#bdc0c1', 0.65, 0.12],
    bolt: ['#b3b8be', 0.4, 0.53],
    lining: ['#a97343', 0.86, 0.08],
  };
  const material = Object.fromEntries(
    Object.entries(palette).map(([name, [color, roughness, metalness]]) => [
      name,
      new THREE.MeshStandardMaterial({ color, roughness, metalness }),
    ]),
  );
  if (decals) {
    for (const finish of ['cab', 'bed', 'bedTrim', 'glass']) {
      const { color, roughness, metalness } = material[finish];
      material[finish].dispose();
      material[finish] = new THREE.MeshPhysicalMaterial({
        color,
        roughness,
        metalness,
        clearcoat: finish === 'glass' ? 0.78 : 0.42,
        clearcoatRoughness: finish === 'glass' ? 0.12 : 0.27,
      });
    }
  }

  if (decals) applySignaSurfaceFinishes(material);
  material.windshield = new THREE.MeshPhysicalMaterial({
    color: '#465661',
    roughness: 0.17,
    metalness: 0.31,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });

  const add = (parent, geometry, finish, position) => {
    const object = new THREE.Mesh(geometry, material[finish]);
    object.position.set(...position);
    parent.add(object);
    return object;
  };
  const box = (parent, finish, size, position) =>
    add(parent, new THREE.BoxGeometry(...size), finish, position);
  const rounded = (parent, finish, size, position, radius = 0.06) =>
    add(parent, new RoundedBoxGeometry(...size, 2, radius), finish, position);
  const cylinder = (parent, finish, radius, depth, position, axis = 'y') => {
    const mesh = add(
      parent,
      new THREE.CylinderGeometry(radius, radius, depth, 28),
      finish,
      position,
    );
    if (axis === 'z') mesh.rotation.x = Math.PI / 2;
    if (axis === 'x') mesh.rotation.z = Math.PI / 2;
    return mesh;
  };
  const panel = (parent, finish, outline, width, position) => {
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.025,
      bevelThickness: 0.025,
    });
    return add(parent, geometry, finish, position);
  };
  const paint = {
    part,
    box,
    rounded,
    cylinder,
    panel,
    add,
    tyreSidewall: decals ? createTyreSidewall() : null,
    treads: { steer: treadBlock(true), drive: treadBlock(false) },
  };

  const cab = buildCab(tractor, paint, decals);
  const interior = buildCabInterior(tractor, paint);
  buildTractorChassis(tractor, driveAxles, definition.wheelbase, paint);
  buildCumminsEngine(tractor, paint, decals);
  const tanks = buildTanks(tractor, paint);
  const tipping = definition.body ? buildTrailer(trailer, definition.body, paint) : null;
  const rearTrailerAxle = definition.body ? 1.63 - definition.body.length + 1.15 : 0;
  const trailerAxles = definition.body
    ? [rearTrailerAxle + 2.64, rearTrailerAxle + 1.32, rearTrailerAxle]
    : [];

  const runningGear = [
    ...[steerAxle, ...driveAxles].map((x, i) => ({
      x,
      parent: tractor,
      key: `tractor-${i + 1}`,
      label: `Tractor axle ${i + 1}`,
      axleSpec: [
        'Forged reverse-Elliot steering axle',
        tandem ? 'RA 109 SRT driven axle' : 'Heavy-duty single-reduction driven axle',
        'RA 109 SRT driven axle',
      ][i],
      dual: i > 0,
      suspensionType: i === 0 ? 'parabolic' : tandem ? 'bogie' : 'semiElliptic',
    })),
    ...trailerAxles.map((x, i) => ({
      x,
      parent: trailer,
      key: `trailer-${i + 1}`,
      label: `Trailer axle ${i + 1}`,
      axleSpec: 'Tri-axle semi-trailer running gear',
      dual: true,
      isTrailer: true,
      suspensionType: i === 0 && definition.body.frontLift ? 'air' : 'trailerLeaf',
      wheelMount: i === 0 && definition.body.frontLift ? liftMount : trailer,
    })),
  ];
  const wheelEnds = runningGear.flatMap((axle) => buildAxle(axle, paint, liftSuspension));
  if (decals) addSignaRoadWear(root);
  return {
    root,
    parts,
    cab,
    interior,
    tanks,
    tipping,
    wheelEnds,
    setLift: definition.body?.frontLift
      ? (raised) => {
          const rise = Number(raised) * 0.17;
          liftMount.position.y = rise;
          liftSuspension.forEach((move) => move(rise));
        }
      : null,
  };
}

function buildCab(tractor, paint, decals) {
  const { part, box, rounded, cylinder, panel, add } = paint;
  const cab = part(
    tractor,
    'cab',
    'Signa sleeper cab',
    'Cab-over sleeper with step wells, mirrors and a raised roof.',
  );
  const front = part(
    cab,
    'frontLights',
    'Front fascia and lights',
    'Headlamp clusters, indicators, grille and front bumper.',
  );
  buildSignaFascia(cab, front, paint, decals, cabBadge);
  rounded(cab, 'glass', [0.04, 0.33, 0.98], [3.092, 2.73, 0], 0.044);
  for (const height of [1.76, 1.92, 2.08]) box(cab, 'cab', [0.07, 0.052, 1.92], [3.102, height, 0]);
  const intake = part(
    cab,
    'intake',
    'Raised air intake',
    'Air intake and ribbed duct at the back of the cab.',
  );
  cylinder(intake, 'trim', 0.095, 1.66, [3.02, 2.33, -0.99]);
  rounded(intake, 'trim', [0.3, 0.22, 0.26], [3.0, 3.132, -0.99], 0.065);
  for (let rib = 0; rib < 13; rib += 1)
    cylinder(intake, 'frame', 0.103, 0.029, [3.02, 1.59 + rib * 0.117, -0.99]);

  for (const side of [-1, 1]) {
    box(cab, 'stripe', [2.16, 0.045, 0.019], [4.24, 2.19, side * 1.204]);
    const arch = add(
      cab,
      new THREE.CylinderGeometry(0.588, 0.588, 0.46, 36, 1, true, Math.PI / 2, Math.PI),
      'trim',
      [steerAxle, tyreRadius, side * 0.99],
    );
    arch.rotation.x = Math.PI / 2;
    // The moulded arch wraps around the tyre and climbs into the lower cab.
    const archFace = [
      [4.0, 1.05],
      [4.15, 1.2],
      [4.42, 1.32],
      [4.82, 1.327],
      [5.1, 1.24],
      [5.31, 1.1],
      [5.369, 0.96],
      [5.34, 0.895],
    ];
    for (let step = 3; step <= 14; step++) {
      const angle = (step * Math.PI) / 17;
      archFace.push([steerAxle + 0.59 * Math.cos(angle), tyreRadius + 0.59 * Math.sin(angle)]);
    }
    archFace.push([4.18, 0.9], [4.0, 0.92]);
    panel(cab, 'trim', archFace, 0.027, [0, 0, side * 1.18 - 0.013]);
    rounded(cab, 'trim', [0.16, 0.32, 0.35], [steerAxle - 0.56, 0.6, side * 1.08], 0.05);
    const door = part(
      cab,
      side > 0 ? 'rightDoor' : 'leftDoor',
      side > 0 ? 'Right cab door' : 'Left cab door',
      'Door, side glazing, grab handle and access steps.',
    );
    buildSignaDoorSkin(door, cab, side, paint);
    box(door, 'stripe', [1.36, 0.034, 0.014], [4.64, 2.19, side * 1.204]);
    rounded(door, 'charcoal', [0.13, 0.24, 0.047], [3.99, 2.16, side * 1.19], 0.021);
    rounded(door, 'trim', [0.072, 0.15, 0.028], [3.99, 2.17, side * 1.22], 0.014);
    for (const y of [1.72, 1.83]) {
      rounded(door, 'cab', [0.94, 0.047, 0.036], [4.64, y, side * 1.191], 0.012);
    }
    if (decals)
      cabBadge(
        door,
        [5.058, 2.04, side * 1.207],
        0.31,
        0.075,
        '5530.S',
        side === 1 ? 0 : Math.PI,
        '#585d60',
      );
    rounded(door, 'trim', [0.47, 0.54, 0.39], [5.364, 0.94, side * 0.95], 0.055);
    for (const [x, y] of [
      [5.38, 0.717],
      [5.38, 0.987],
    ]) {
      rounded(door, 'steel', [0.42, 0.042, 0.29], [x, y, side * 1.06], 0.016);
      for (const offset of [-0.079, 0, 0.079]) {
        box(door, 'charcoal', [0.34, 0.005, 0.022], [x, y + 0.023, side * 1.06 + offset]);
      }
    }
    rounded(cab, 'amber', [0.123, 0.036, 0.018], [4.35, 1.37, side * 1.19], 0.007);
    const mirror = part(
      cab,
      side > 0 ? 'rightMirror' : 'leftMirror',
      side > 0 ? 'Right mirror' : 'Left mirror',
      'Main and wide-angle exterior mirrors.',
    );
    cylinder(mirror, 'trim', 0.032, 0.43, [5.3, 2.84, side * 1.31], 'z');
    rounded(mirror, 'trim', [0.13, 0.38, 0.21], [5.28, 2.75, side * 1.53], 0.045);
    rounded(mirror, 'glass', [0.025, 0.31, 0.16], [5.202, 2.77, side * 1.53], 0.02);
    rounded(mirror, 'trim', [0.123, 0.16, 0.2], [5.28, 2.46, side * 1.53], 0.042);
    rounded(mirror, 'glass', [0.022, 0.113, 0.151], [5.199, 2.459, side * 1.529], 0.025);
    cylinder(mirror, 'frame', 0.026, 0.355, [5.338, 2.63, side * 1.411], 'z');
    for (const h of [2.49, 2.816]) {
      rounded(mirror, 'trim', [0.097, 0.093, 0.038], [5.235, h, side * 1.205], 0.014);
    }
    rounded(front, 'charcoal', [0.139, 0.208, 0.464], [5.708, 1.34, side * 0.91], 0.026);
    rounded(front, 'steel', [0.11, 0.16, 0.411], [5.745, 1.355, side * 0.91], 0.026);
    for (const offset of [-0.105, 0.105]) {
      const reflector = cylinder(
        front,
        'lamp',
        0.064,
        0.031,
        [5.818, 1.365, side * 0.91 + offset],
        'x',
      );
      reflector.scale.z = 0.9;
    }
    for (const bar of [-0.049, 0, 0.049]) {
      box(front, 'lamp', [0.012, 0.042, 0.007], [5.83, 1.36, side * 0.91 + bar]);
    }
    rounded(front, 'amber', [0.022, 0.029, 0.324], [5.806, 1.277, side * 0.9], 0.008);
  }
  return cab;
}

function cabBadge(parent, position, width, height, text, yaw = Math.PI / 2, ink = '#e5e8ed') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = text ? 72 : 170;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.fillStyle = ink;
  if (text) {
    context.font = 'bold 54px Arial';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, 128, 37, 245);
  } else {
    context.setTransform(0.78, 0, 0, 0.78, -48, -15);
    for (const path of tataEmblemPaths) context.fill(new Path2D(path), 'evenodd');
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
  );
  badge.rotation.y = yaw;
  badge.position.set(...position);
  parent.add(badge);
}

function buildCabInterior(tractor, { part, box, rounded, cylinder, add }) {
  const interior = new THREE.Group();
  interior.visible = false;
  tractor.add(interior);
  box(interior, 'frame', [2.12, 0.08, 2.14], [4.26, 1.41, 0]);

  const controls = part(
    interior,
    'driverControls',
    'Steering wheel and dashboard',
    'Right-hand-drive layout with a steering column, instrument cluster and pedals.',
    { interior: true },
  );
  rounded(controls, 'trim', [0.39, 0.28, 2.03], [5.23, 2.245, 0], 0.09);
  rounded(controls, 'trim', [0.24, 0.12, 0.46], [5.168, 2.412, 0.57], 0.047);
  rounded(controls, 'glass', [0.07, 0.105, 0.37], [5.035, 2.385, 0.58], 0.017);
  rounded(controls, 'frame', [0.24, 0.21, 0.36], [5.097, 2.14, 0.003], 0.025);
  rounded(controls, 'glass', [0.032, 0.138, 0.28], [4.966, 2.168, 0.003], 0.012);
  for (const offset of [-0.34, 0.32, 0.91]) {
    rounded(controls, 'charcoal', [0.027, 0.084, 0.17], [5.041, 2.272, offset], 0.008);
    for (let vane = 0; vane < 3; vane++) {
      box(controls, 'frame', [0.013, 0.008, 0.14], [5.021, 2.25 + vane * 0.022, offset]);
    }
  }
  const column = cylinder(controls, 'steel', 0.039, 0.33, [4.96, 2.03, 0.6]);
  column.rotation.z = -0.65;
  const steeringWheel = add(
    controls,
    new THREE.TorusGeometry(0.192, 0.023, 8, 30),
    'trim',
    [4.82, 2.31, 0.6],
  );
  steeringWheel.rotation.y = Math.PI / 2;
  steeringWheel.rotation.x = -0.4;
  rounded(controls, 'frame', [0.043, 0.102, 0.307], [4.82, 2.31, 0.6], 0.017);
  rounded(controls, 'charcoal', [0.065, 0.102, 0.146], [4.797, 2.309, 0.6], 0.026);
  cylinder(controls, 'trim', 0.017, 0.21, [4.945, 2.22, 0.52], 'z');
  for (const z of [0.48, 0.62, 0.76]) box(controls, 'steel', [0.1, 0.035, 0.07], [5.12, 1.55, z]);

  const seats = part(
    interior,
    'cabSeats',
    'Cab seats',
    'Driver and passenger seats in the sleeper cab.',
    { interior: true },
  );
  for (const z of [-0.6, 0.6]) {
    rounded(seats, 'trim', [0.55, 0.14, 0.52], [4.45, 1.78, z], 0.06);
    rounded(seats, 'frame', [0.14, 0.57, 0.5], [4.18, 2.02, z], 0.06).rotation.z = 0.14;
    rounded(seats, 'trim', [0.16, 0.19, 0.283], [4.137, 2.424, z], 0.055);
    for (const side of [-1, 1]) {
      rounded(seats, 'trim', [0.094, 0.438, 0.082], [4.268, 2.06, z + side * 0.172], 0.027);
      cylinder(seats, 'steel', 0.012, 0.095, [4.13, 2.31, z + side * 0.086]);
      rounded(seats, 'frame', [0.433, 0.065, 0.075], [4.441, 1.869, z + side * 0.205], 0.029);
    }
  }
  const bunk = part(interior, 'sleeperBunk', 'Sleeper bunk', 'Rest berth behind the cab seats.', {
    interior: true,
  });
  rounded(bunk, 'frame', [0.7, 0.15, 1.96], [3.65, 1.75, 0], 0.065);
  rounded(bunk, 'steel', [0.47, 0.11, 0.36], [3.64, 1.86, -0.75], 0.05);
  rounded(bunk, 'trim', [0.071, 1.55, 1.98], [3.235, 2.321, 0], 0.022);
  rounded(bunk, 'trim', [1.73, 0.055, 1.9], [4.24, 3.202, 0], 0.025);
  return interior;
}

function buildTractorChassis(
  tractor,
  driveAxles,
  wheelbase,
  { part, box, rounded, cylinder, add },
) {
  const [firstDrive, secondDrive] = driveAxles;
  const rearFrame = driveAxles.at(-1) - 0.65;
  const couplingX = secondDrive == null ? firstDrive + 0.1 : (firstDrive + secondDrive) / 2;
  const frame = part(
    tractor,
    'tractorFrame',
    'Tractor chassis',
    `Ladder frame, crossmembers and mudguards. Reference wheelbase ${Math.round(wheelbase * 1000)} mm.`,
  );
  for (const z of [-0.47, 0.47]) {
    box(frame, 'frame', [5.59 - rearFrame, 0.285, 0.13], [(5.59 + rearFrame) / 2, 0.94, z]);
    for (const x of driveAxles) {
      const fender = add(
        frame,
        new THREE.CylinderGeometry(0.59, 0.59, 0.7, 32, 1, true, Math.PI * 0.44, Math.PI * 1.12),
        'trim',
        [x, tyreRadius, z * 1.96],
      );
      fender.rotation.x = Math.PI / 2;
    }
  }
  for (const x of [rearFrame + 0.1, firstDrive + 0.28, 2.2, 3.7, 5.21]) {
    box(frame, 'steel', [0.13, 0.15, 0.93], [x, 0.93, 0]);
  }
  box(frame, 'frame', [1.62, 0.05, 1.11], [1.66, 1.11, 0]);
  for (let bar = 0; bar < 14; bar++) {
    box(frame, 'steel', [0.035, 0.018, 0.92], [0.956 + bar * 0.107, 1.143, 0]);
  }
  for (const z of [-0.99, 0.99]) rounded(frame, 'trim', [0.15, 0.47, 0.5], [rearFrame, 0.74, z]);

  const steering = part(
    tractor,
    'steeringLinkage',
    'Steering linkage',
    'Tie rod and steering linkage on the front axle.',
    { chassis: true },
  );
  cylinder(steering, 'steel', 0.043, 1.59, [steerAxle - 0.27, tyreRadius, 0], 'z');
  for (const z of [-0.79, 0.79]) {
    cylinder(steering, 'frame', 0.089, 0.23, [steerAxle, tyreRadius, z]);
    box(steering, 'steel', [0.27, 0.071, 0.082], [steerAxle - 0.14, tyreRadius, z]);
  }

  if (secondDrive != null) {
    const bogie = part(
      tractor,
      'bogieEqualizer',
      'Rear bogie spring packs',
      'The tandem reference uses a central trunnion and leaf packs to share load between its driven axles.',
      { chassis: true },
    );
    cylinder(bogie, 'steel', 0.11, 1.21, [couplingX, 0.75, 0], 'z');
    for (const z of [-0.51, 0.51]) {
      leafPack(bogie, couplingX, 0.78, z, 1.55, 7, -0.105, add);
      box(bogie, 'frame', [0.29, 0.27, 0.19], [couplingX, 0.84, z]);
      for (const x of driveAxles) box(bogie, 'steel', [0.22, 0.16, 0.18], [x, 0.69, z]);
    }
  }

  const spare = part(
    tractor,
    'spareWheel',
    'Spare wheel and carrier',
    'Horizontal spare wheel mounted under the tractor frame.',
    { chassis: true },
  );
  cylinder(spare, 'rubber', 0.5, 0.255, [secondDrive == null ? 0.53 : 1.54, 0.44, -0.43]);
  cylinder(spare, 'steel', 0.26, 0.265, [secondDrive == null ? 0.53 : 1.54, 0.44, -0.43]);

  const transmission = part(
    tractor,
    'transmission',
    'G1150 gearbox and clutch',
    '9-speed direct drive · 430 mm single-plate dry clutch.',
    { chassis: true },
  );
  cylinder(transmission, 'steel', 0.32, 0.27, [3.66, 1.01, 0], 'x');
  rounded(transmission, 'steel', [0.85, 0.48, 0.51], [3.14, 0.96, 0], 0.104);
  for (const x of [2.94, 3.17, 3.4]) box(transmission, 'frame', [0.05, 0.51, 0.54], [x, 0.96, 0]);

  const driveline = part(
    tractor,
    'driveline',
    'Prop shafts',
    secondDrive == null
      ? 'The gearbox drives the single rear axle.'
      : 'The gearbox drives both rear axles through the tandem driveline.',
    { chassis: true },
  );
  cylinder(driveline, 'steel', 0.071, 2.76 - firstDrive, [(2.76 + firstDrive) / 2, 0.68, 0], 'x');
  if (secondDrive != null)
    cylinder(driveline, 'steel', 0.072, firstDrive - secondDrive, [couplingX, 0.6, 0], 'x');
  for (const x of [firstDrive, 2.76]) cylinder(driveline, 'trim', 0.12, 0.17, [x, 0.68, 0], 'x');

  const exhaust = part(
    tractor,
    'aftertreatment',
    'Exhaust aftertreatment',
    'Diesel oxidation catalyst, particulate filter and SCR assembly.',
  );
  rounded(exhaust, 'steel', [0.8, 0.51, 0.5], [2.82, 0.79, -0.84], 0.075);
  cylinder(exhaust, 'steel', 0.057, 0.68, [3.05, 1.32, -0.86]);
  const air = part(
    tractor,
    'airReservoirs',
    'Compressed-air reservoirs',
    'Supply for the pneumatic braking system.',
    { metric: 'air' },
  );
  for (const z of [-0.18, 0.19]) cylinder(air, 'trim', 0.16, 0.84, [2.12, 0.52, z], 'x');
  const battery = part(
    tractor,
    'battery',
    'Battery box',
    'Electrical supply and starting batteries.',
  );
  rounded(battery, 'trim', [0.61, 0.39, 0.53], [1.4, 0.81, -0.84]);
  box(battery, 'frame', [0.63, 0.055, 0.56], [1.4, 1.01, -0.84]);

  const coupling = part(
    tractor,
    'fifthWheel',
    'Fifth wheel and kingpin',
    'Coupling plate and locking jaws for the semi-trailer kingpin.',
  );
  for (const z of [-0.29, 0.29])
    rounded(coupling, 'trim', [0.91, 0.12, 0.45], [couplingX, 1.22, z], 0.055);
  rounded(coupling, 'trim', [0.47, 0.12, 0.95], [couplingX + 0.21, 1.22, 0], 0.055);
}

function buildTanks(tractor, { part, add, rounded, cylinder }) {
  const tanks = {};
  for (const tank of [
    {
      id: 'fuel',
      title: 'Diesel tank',
      detail: 'Main fuel tank. Reference size 365 L.',
      finish: 'diesel',
      color: '#a96b1c',
      surface: '#f6bc58',
      size: [1.18, 0.66, 0.64],
      position: [2.38, 0.71, 0.91],
    },
    {
      id: 'def',
      title: 'AdBlue tank',
      detail: 'Holds AdBlue for the exhaust treatment system.',
      finish: 'def',
      color: '#5298b3',
      surface: '#a9d5e5',
      size: [0.6, 0.46, 0.53],
      position: [2.04, 0.7, -0.88],
    },
  ]) {
    const group = part(tractor, tank.id, tank.title, tank.detail, { metric: tank.id });
    const [width, height, depth] = tank.size;
    const shell = rounded(group, tank.finish, tank.size, [0, 0, 0], 0.105);
    group.position.set(...tank.position);
    cylinder(group, tank.finish === 'def' ? 'defCap' : 'trim', 0.078, 0.07, [
      width * 0.22,
      height / 2,
      depth * 0.26,
    ]);
    for (const x of [-width * 0.32, width * 0.32]) {
      const shape = new THREE.Shape();
      const opening = new THREE.Path();
      for (const [path, margin] of [
        [shape, 0.011],
        [opening, -0.003],
      ]) {
        const w = depth / 2 + margin;
        const h = height / 2 + margin;
        const r = 0.105 + margin;
        path.moveTo(-w + r, -h);
        path.lineTo(w - r, -h);
        path.quadraticCurveTo(w, -h, w, -h + r);
        path.lineTo(w, h - r);
        path.quadraticCurveTo(w, h, w - r, h);
        path.lineTo(-w + r, h);
        path.quadraticCurveTo(-w, h, -w, h - r);
        path.lineTo(-w, -h + r);
        path.quadraticCurveTo(-w, -h, -w + r, -h);
      }
      shape.holes.push(opening);
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.039, bevelEnabled: false });
      add(group, geometry, 'steel', [x - 0.02, 0, 0]).rotation.y = Math.PI / 2;
    }
    const liquid = new THREE.Mesh(new THREE.BufferGeometry(), [
      new THREE.MeshStandardMaterial({ color: tank.color, roughness: 0.28, metalness: 0.05 }),
      new THREE.MeshStandardMaterial({ color: tank.surface, roughness: 0.14, metalness: 0.12 }),
    ]);
    group.add(liquid);
    liquid.userData.omitFromPicking = true;
    liquid.visible = false;
    const opaque = shell.material;
    const transparent = opaque.clone();
    transparent.color.set('#c1d4dc');
    transparent.map = null;
    transparent.bumpMap = null;
    transparent.vertexColors = false;
    transparent.roughness = 0.2;
    transparent.metalness = 0.05;
    transparent.transparent = true;
    transparent.opacity = 0.21;
    transparent.depthWrite = false;
    transparent.side = THREE.DoubleSide;
    shell.renderOrder = 1;
    tanks[tank.id] = {
      shell,
      opaque,
      transparent,
      liquid,
      inside: [width - 0.04, height - 0.04, depth - 0.04],
      fraction: null,
    };
  }
  return tanks;
}

function buildTrailer(trailer, body, { part, box, rounded, cylinder, panel, add }) {
  const { length, width, height } = body;
  const front = 1.63;
  const rear = front - length;
  const floor = 1.43;
  const frame = part(
    trailer,
    'trailerFrame',
    'Trailer chassis',
    'Separate semi-trailer frame with a rear tipping hinge.',
  );
  for (const z of [-0.44, 0.44]) {
    box(frame, 'frame', [length - 0.28, 0.29, 0.14], [front - length / 2, 1.23, z]);
  }
  for (let index = 0; index < 7; index += 1) {
    const x = rear + 0.3 + (index * (length - 0.65)) / 6;
    box(frame, 'steel', [0.16, 0.16, 1.04], [x, 1.21, 0]);
  }

  const legs = part(
    trailer,
    'landingGear',
    'Landing gear',
    'Retractable support legs for the uncoupled trailer.',
  );
  for (const z of [-0.75, 0.75]) {
    box(legs, 'frame', [0.21, 0.67, 0.21], [-1.69, 0.86, z]);
    box(legs, 'steel', [0.15, 0.29, 0.15], [-1.69, 0.47, z]);
    box(legs, 'trim', [0.39, 0.055, 0.34], [-1.68, 0.32, z]);
  }
  cylinder(legs, 'steel', 0.038, 1.65, [-1.69, 0.75, 0], 'z');

  const guard = part(
    trailer,
    'sideGuards',
    'Side guards and toolbox',
    'Side underrun rails and a trailer-mounted storage box.',
  );
  for (const z of [-1.06, 1.06]) {
    for (const y of [0.57, 0.75]) box(guard, 'steel', [2.1, 0.065, 0.06], [-3.26, y, z]);
    for (const x of [-4.24, -2.28]) box(guard, 'frame', [0.07, 0.62, 0.09], [x, 0.88, z]);
  }
  rounded(guard, 'trim', [0.89, 0.38, 0.57], [-3.3, 0.91, 0.75]);

  const hinge = part(
    trailer,
    'tipHinge',
    'Rear tipping hinge',
    'The body pivots on the trailer frame during a tip.',
  );
  cylinder(hinge, 'steel', 0.085, 2.08, [rear + 0.28, floor, 0], 'z');

  const pivot = new THREE.Group();
  pivot.position.set(rear + 0.28, floor, 0);
  trailer.add(pivot);
  const bed = part(
    pivot,
    'tipBody',
    '32 m³ tip body',
    `Open-top steel body · reference load dimensions ${length.toFixed(2)} × ${width.toFixed(2)} × ${height.toFixed(2)} m.`,
  );
  const centre = length / 2 - 0.28;
  box(bed, 'bedFloor', [length, 0.14, width], [centre, 0.02, 0]);
  for (const z of [-width / 2, width / 2]) {
    panel(
      bed,
      'bed',
      [
        [-0.28, 0.1],
        [length - 0.54, 0.1],
        [length - 0.28, height],
        [-0.28, height],
      ],
      0.072,
      [0, 0, z - 0.036],
    );
    rounded(bed, 'bedTrim', [length + 0.05, 0.105, 0.15], [centre, height, z], 0.018);
    box(bed, 'bedTrim', [length, 0.14, 0.13], [centre, 0.15, z]);
    const bays = 6;
    const pitch = (length - 0.97) / bays;
    const outer = Math.sign(z);
    for (let index = 0; index < 12; index++) {
      const x = 0.11 + ((length - 0.87) * index) / 11;
      box(bed, index % 2 ? 'lamp' : 'red', [0.24, 0.044, 0.01], [x, 0.148, z + outer * 0.069]);
    }
    for (let index = 0; index <= bays; index += 1) {
      const x = -0.1 + index * pitch;
      // The upright has a tapered face and flat mounting flanges against the sheet.
      const hat = new THREE.Shape(
        [
          [-0.132, 0.23],
          [-0.118, height - 0.075],
          [0.111, height - 0.075],
          [0.13, 0.21],
          [0.085, 0.175],
          [-0.075, 0.175],
        ].map(([u, v]) => new THREE.Vector2(u, v)),
      );
      add(
        bed,
        new THREE.ExtrudeGeometry(hat, {
          depth: 0.041,
          bevelEnabled: true,
          bevelSize: 0.008,
          bevelThickness: 0.008,
          bevelSegments: 1,
        }),
        'bedTrim',
        [x, 0, z + outer * 0.039 - 0.0205],
      );
      rounded(
        bed,
        'bed',
        [0.097, height - 0.165, 0.089],
        [x + 0.014, height / 2 + 0.051, z + outer * 0.089],
        0.015,
      );
      box(bed, 'bed', [0.2, 0.095, 0.18], [x, 0.23, z + outer * 0.045]);
      if (index < bays) {
        rounded(
          bed,
          'bed',
          [pitch - 0.24, 0.235, 0.058],
          [x + pitch / 2, height * 0.42, z + outer * 0.042],
          0.024,
        );
      }
      for (const y of [0.23, height - 0.11]) {
        box(bed, 'bedTrim', [0.22, 0.061, 0.097], [x, y, z + outer * 0.085]);
      }
      if (index % 2 === 0) box(bed, 'amber', [0.17, 0.038, 0.024], [x, 0.18, z + outer * 0.144]);
    }
  }
  box(bed, 'bed', [0.095, height, width], [length - 0.4, height / 2, 0]).rotation.z = -0.15;
  box(bed, 'bedTrim', [0.1, 0.09, width + 0.14], [length - 0.27, height, 0]);

  const tailgate = part(
    pivot,
    'tailgate',
    'Tailgate',
    'Reinforced top-hinged gate with latches at the lower edge.',
  );
  box(tailgate, 'bed', [0.094, height, width], [-0.28, height / 2, 0]);
  for (const z of [-1.12, -0.64, 0, 0.64, 1.12]) {
    box(tailgate, 'bedTrim', [0.1, height, 0.095], [-0.36, height / 2, z]);
  }
  for (const y of [0.16, height - 0.045])
    box(tailgate, 'bedTrim', [0.15, 0.09, width + 0.1], [-0.35, y, 0]);
  for (const z of [-0.94, 0.94]) box(tailgate, 'steel', [0.14, 0.18, 0.13], [-0.43, 0.19, z]);
  for (const z of [-width * 0.41, width * 0.41]) {
    cylinder(tailgate, 'steel', 0.067, 0.233, [-0.388, height - 0.105, z], 'z');
    cylinder(tailgate, 'frame', 0.041, 0.268, [-0.388, height - 0.105, z], 'z');
    rounded(tailgate, 'frame', [0.064, 0.23, 0.11], [-0.443, 0.236, z], 0.017);
    cylinder(tailgate, 'steel', 0.021, 0.314, [-0.471, 0.259, z]);
    box(tailgate, 'steel', [0.052, 0.053, 0.16], [-0.491, 0.109, z]);
  }

  const rearBar = part(
    trailer,
    'trailerLights',
    'Rear underrun bar and lights',
    'Rear lamp units and underrun protection.',
  );
  box(rearBar, 'frame', [0.16, 0.2, width], [rear - 0.05, 0.57, 0]);
  for (const z of [-0.92, 0.92]) {
    box(rearBar, 'frame', [0.12, 0.68, 0.12], [rear + 0.12, 0.91, z]);
    box(rearBar, 'red', [0.036, 0.12, 0.23], [rear - 0.145, 0.58, z]);
    box(rearBar, 'amber', [0.036, 0.12, 0.13], [rear - 0.145, 0.58, z * 0.75]);
  }

  const hydraulic = part(
    trailer,
    'hydraulicRam',
    'Hydraulic tipping ram',
    'Telescopic ram raises the front of the body around the rear hinge.',
  );
  const barrel = cylinder(hydraulic, 'trim', 0.13, 1, [0, 0, 0]);
  const piston = cylinder(hydraulic, 'steel', 0.078, 1, [0, 0, 0]);
  const base = new THREE.Vector3(front - 0.48, 1.1, 0);
  const mount = new THREE.Vector3(length - 0.61, height * 0.67, 0);
  const up = new THREE.Vector3(0, 1, 0);
  cylinder(hydraulic, 'steel', 0.051, 0.35, [base.x, base.y, base.z], 'z');
  for (const z of [-0.151, 0.151]) {
    rounded(hydraulic, 'frame', [0.24, 0.21, 0.063], [base.x, base.y + 0.023, z], 0.031);
    cylinder(hydraulic, 'bolt', 0.032, 0.04, [base.x, base.y, z * 1.15], 'z');
  }
  const feed = new THREE.CatmullRomCurve3(
    [
      [base.x - 0.45, base.y + 0.1, 0.24],
      [base.x - 0.29, base.y - 0.075, 0.195],
      [base.x - 0.091, base.y - 0.095, 0.184],
      [base.x + 0.06, base.y + 0.052, 0.082],
    ].map((point) => new THREE.Vector3(...point)),
  );
  add(hydraulic, new THREE.TubeGeometry(feed, 15, 0.019, 8), 'rubber', [0, 0, 0]);

  function setTipAngle(angle) {
    pivot.rotation.z = angle;
    const top = mount
      .clone()
      .applyAxisAngle(new THREE.Vector3(0, 0, 1), angle)
      .add(pivot.position);
    const direction = top.clone().sub(base);
    const distance = direction.length();
    direction.normalize();
    const barrelLength = Math.min(1.05, distance * 0.78);
    for (const [mesh, start, length] of [
      [barrel, 0, barrelLength],
      [piston, barrelLength * 0.85, distance - barrelLength * 0.85],
    ]) {
      mesh.quaternion.setFromUnitVectors(up, direction);
      mesh.position.copy(base).addScaledVector(direction, start + length / 2);
      mesh.scale.y = length;
    }
  }
  setTipAngle(0);
  return { pivot, hydraulic, setTipAngle };
}

function leafPack(parent, x, y, z, length, count, arch, add) {
  for (let leaf = 0; leaf < count; leaf += 1) {
    const halfSpan = (length - leaf * 0.1) / 2;
    const thickness = 0.018;
    const edge = Array.from({ length: 13 }, (_, index) => {
      const along = ((index / 12) * 2 - 1) * halfSpan;
      return [along, arch * (along / (length / 2)) ** 2 - leaf * 0.021];
    });
    const outline = [
      ...edge,
      ...edge
        .slice()
        .reverse()
        .map(([a, b]) => [a, b - thickness]),
    ];
    const shape = new THREE.Shape(outline.map(([a, b]) => new THREE.Vector2(a, b)));
    add(parent, new THREE.ExtrudeGeometry(shape, { depth: 0.102, bevelEnabled: false }), 'steel', [
      x,
      y,
      z - 0.051,
    ]);
  }
}

function buildSuspension(axle, paint, liftSuspension) {
  const { parent, x, key, label, isTrailer, suspensionType } = axle;
  const { part, box, cylinder, add } = paint;
  const types = {
    parabolic: [
      'Parabolic leaf springs',
      'Tapered front spring leaves with bushed spring eyes.',
      2,
      0.105,
    ],
    semiElliptic: [
      'Semi-elliptic leaf springs',
      'The 4×2 single drive axle uses stacked rear leaf springs.',
      8,
      0.125,
    ],
    bogie: [
      'Bogie axle mounts',
      'Spring seats link this axle to the central bogie spring packs.',
      0,
      0,
    ],
    trailerLeaf: [
      'Mechanical leaf springs',
      'Trailer multi-leaf spring pack with hanger brackets and axle clamps.',
      6,
      0.091,
    ],
    air: [
      'Air suspension and lift axle',
      'The front trailer axle uses ride air springs and separate lift bags. Select either bag for a close-up.',
      0,
      0,
    ],
  };
  const [name, description, leaves, arch] = types[suspensionType];
  const suspension = part(parent, `${key}-suspension`, `${label} · ${name}`, description, {
    chassis: true,
    ...(suspensionType === 'air' ? { airAxleKey: key } : {}),
  });
  if (suspensionType === 'air') {
    liftSuspension.push(buildTrailerAirSuspension(suspension, axle, paint));
    return;
  }
  for (const z of [-0.52, 0.52]) {
    box(suspension, 'frame', [0.19, 0.1, 0.19], [x, 0.7, z]);
    for (const dx of [-0.087, 0.087]) cylinder(suspension, 'steel', 0.021, 0.17, [x + dx, 0.7, z]);
    if (!leaves) continue;
    const length = suspensionType === 'semiElliptic' ? 1.34 : 1.19;
    leafPack(suspension, x, 0.755, z, length, leaves, arch, add);
    for (const side of [-1, 1]) {
      const endX = x + (side * length) / 2;
      cylinder(suspension, 'steel', 0.052, 0.135, [endX, 0.75 + arch, z], 'z');
      box(
        suspension,
        'frame',
        [0.125, isTrailer ? 0.36 : 0.18, 0.145],
        [endX, isTrailer ? 0.99 : 0.925, z],
      );
    }
    if (suspensionType === 'parabolic') {
      cylinder(suspension, 'frame', 0.063, 0.34, [x + 0.31, 0.89, z]).rotation.z = -0.32;
      cylinder(suspension, 'steel', 0.033, 0.25, [x + 0.37, 0.73, z]).rotation.z = -0.32;
    }
  }
}

function buildAxle(axle, paint, liftSuspension) {
  const { part, cylinder, add, tyreSidewall, treads } = paint;
  const { parent, wheelMount = parent, x, key, label, dual, axleSpec, isTrailer } = axle;
  const beam = part(wheelMount, `${key}-beam`, label, axleSpec, { chassis: !isTrailer });
  if (!dual && !isTrailer) {
    const path = new THREE.CatmullRomCurve3(
      [
        [0, 0.025, -1.06],
        [0, -0.098, -0.65],
        [0, -0.11, 0],
        [0, -0.098, 0.65],
        [0, 0.025, 1.06],
      ].map((point) => new THREE.Vector3(...point)),
    );
    for (const [height, radius] of [
      [-0.039, 0.046],
      [0.039, 0.046],
      [0, 0.036],
    ]) {
      add(beam, new THREE.TubeGeometry(path, 24, radius, 8), 'frame', [x, tyreRadius + height, 0]);
    }
  } else {
    cylinder(beam, 'frame', 0.085, 2.16, [x, tyreRadius, 0], 'z');
  }
  if (dual && !isTrailer) {
    const carrier = add(beam, new THREE.SphereGeometry(0.22, 28, 16), 'frame', [x, tyreRadius, 0]);
    carrier.scale.set(1.13, 0.96, 1);
    cylinder(beam, 'frame', 0.154, 0.23, [x + 0.187, tyreRadius, 0], 'x');
    cylinder(beam, 'steel', 0.09, 0.055, [x + 0.321, tyreRadius, 0], 'x');
    for (const z of [-0.236, 0.236]) {
      cylinder(beam, 'steel', 0.119, 0.047, [x, tyreRadius, z], 'z');
    }
  }

  buildSuspension(axle, paint, liftSuspension);

  return [-1, 1].map((sign) => {
    const side = sign > 0 ? 'right' : 'left';
    const brake = part(
      wheelMount,
      `${key}-${side}-brake`,
      `${label} ${side} brake`,
      'Drum, friction shoes and air chamber shown for inspection.',
      { metric: 'brake' },
    );
    const hubZ = sign * (dual ? 0.81 : 1.02);
    cylinder(brake, 'frame', 0.268, 0.14, [x, tyreRadius, hubZ], 'z');
    for (const angle of [0.15, Math.PI + 0.15]) {
      const segment = new THREE.CylinderGeometry(0.286, 0.286, 0.082, 24, 1, true, angle, 2.86);
      const shoe = add(brake, segment, 'lining', [x, tyreRadius, hubZ + sign * 0.081]);
      shoe.rotation.x = Math.PI / 2;
    }
    const chamberX = x + 0.21;
    const chamberZ = sign * 0.59;
    cylinder(brake, 'steel', 0.111, 0.194, [chamberX, 0.64, chamberZ], 'x');
    cylinder(brake, 'frame', 0.119, 0.032, [chamberX + 0.03, 0.64, chamberZ], 'x');
    cylinder(brake, 'trim', 0.086, 0.071, [chamberX + 0.11, 0.64, chamberZ], 'x');
    cylinder(brake, 'steel', 0.017, 0.19, [chamberX - 0.16, 0.64, chamberZ], 'x');
    cylinder(brake, 'frame', 0.031, 0.24, [x + 0.052, 0.607, sign * 0.716], 'z');
    const airHose = new THREE.CatmullRomCurve3(
      [
        [chamberX + 0.1, 0.715, chamberZ],
        [chamberX + 0.21, 0.755, chamberZ],
        [chamberX + 0.19, 0.85, sign * 0.43],
      ].map((point) => new THREE.Vector3(...point)),
    );
    add(brake, new THREE.TubeGeometry(airHose, 12, 0.012, 7), 'rubber', [0, 0, 0]);
    const tyres = (dual ? ['inner', 'outer'] : ['single']).map((fitment) => {
      const z = sign * (fitment === 'inner' ? 0.773 : fitment === 'outer' ? 1.085 : 1.02);
      const description = `${label} ${side}${fitment === 'single' ? '' : ` ${fitment}`}`;
      const wheel = part(
        wheelMount,
        `${key}-${side}-${fitment}`,
        `${description} tyre`,
        isTrailer
          ? 'Trailer wheel position. Fitted tyre size is unverified.'
          : '295/90 R20 radial tyre.',
        { metric: 'tyre' },
      );
      const crossSection = [
        [0.276, -0.13],
        [0.337, -0.146],
        [0.425, -0.151],
        [0.474, -0.145],
        [tyreRadius, -0.107],
        [tyreRadius, 0.107],
        [0.474, 0.145],
        [0.425, 0.151],
        [0.337, 0.146],
        [0.276, 0.13],
        [0.276, -0.13],
      ];
      const tyre = add(
        wheel,
        new THREE.LatheGeometry(
          crossSection.map(([r, y]) => new THREE.Vector2(r, y)),
          56,
        ),
        'rubber',
        [x, tyreRadius, z],
      );
      tyre.rotation.x = Math.PI / 2;
      const steering = axle.suspensionType === 'parabolic';
      const tread = new THREE.InstancedMesh(
        steering ? treads.steer : treads.drive,
        tyre.material,
        steering ? 160 : 120,
      );
      const rows = steering ? 4 : 3;
      const lug = new THREE.Object3D();
      for (let index = 0; index < tread.count; index += 1) {
        const band = index % rows;
        const angle = ((Math.floor(index / rows) + (band % 2) / 2) * Math.PI) / 20;
        const radial = tyreRadius - 0.001;
        const lateral = band - (rows - 1) / 2;
        lug.position.set(
          x - Math.sin(angle) * radial,
          tyreRadius + Math.cos(angle) * radial,
          z + lateral * (steering ? 0.052 : 0.072),
        );
        lug.rotation.z = angle;
        lug.rotation.y = steering ? 0 : lateral * 0.24;
        lug.updateMatrix();
        tread.setMatrixAt(index, lug.matrix);
      }
      wheel.add(tread);
      buildWheelFace(wheel, [x, tyreRadius, z], sign, paint);
      if (tyreSidewall && !isTrailer && fitment !== 'inner') {
        const lettering = new THREE.Mesh(new THREE.PlaneGeometry(1.01, 1.01), tyreSidewall);
        lettering.position.set(x, tyreRadius, z + sign * 0.153);
        if (sign < 0) lettering.rotation.y = Math.PI;
        lettering.userData.omitFromPicking = true;
        lettering.userData.followPartVisibility = true;
        wheel.add(lettering);
      }
      return wheel;
    });
    return { axleKey: key, brake, tyres };
  });
}

function buildWheelFace(wheel, [x, y, z], side, { add, cylinder }) {
  const dish = new THREE.Shape();
  dish.absarc(0, 0, 0.266, 0, Math.PI * 2, false);
  for (let index = 0; index < 10; index++) {
    const angle = (index * Math.PI) / 5;
    const vent = new THREE.Path();
    vent.absellipse(
      0.212 * Math.cos(angle),
      0.212 * Math.sin(angle),
      0.03,
      0.023,
      0,
      2 * Math.PI,
      true,
      angle,
    );
    dish.holes.push(vent);
    const hubNut = add(wheel, new THREE.CylinderGeometry(0.016, 0.016, 0.021, 6), 'bolt', [
      x + 0.134 * Math.cos(angle),
      y + 0.134 * Math.sin(angle),
      z + side * 0.115,
    ]);
    hubNut.rotation.x = Math.PI / 2;
  }
  cylinder(wheel, 'charcoal', 0.275, 0.117, [x, y, z], 'z');
  add(
    wheel,
    new THREE.ExtrudeGeometry(dish, {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 1,
      curveSegments: 6,
    }),
    'steel',
    [x, y, z + side * 0.083 - 0.015],
  );
  add(wheel, new THREE.TorusGeometry(0.263, 0.015, 10, 48), 'steel', [x, y, z + side * 0.112]);
  cylinder(wheel, 'frame', 0.104, 0.105, [x, y, z + side * 0.086], 'z');
  cylinder(wheel, 'steel', 0.061, 0.029, [x, y, z + side * 0.153], 'z');
  add(wheel, new THREE.TorusGeometry(0.341, 0.005, 6, 48), 'rubber', [x, y, z + side * 0.141]);
  add(wheel, new THREE.TorusGeometry(0.405, 0.004, 6, 48), 'rubber', [x, y, z + side * 0.15]);
}
