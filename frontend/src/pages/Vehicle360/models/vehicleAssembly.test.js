import { describe, expect, it } from 'vitest';
import { Box3 } from 'three';
import { buildSignaTipAssembly } from './signaTipAssembly';
import { addSignaRoadWear } from './signaSurfaceFinishes';
import { tankLiquidGeometry } from './tankLiquid';
import {
  signa4x2TipTrailer,
  signaTipTrailer,
  vehicleAssemblyFor,
  vehicleAssemblyOptions,
} from './vehicleAssemblyCatalog';

const tractor = {
  manufacturer: 'Tata Motors',
  model: 'SIGNA 5530.S',
  axleClass: '6 × 4',
  bodyType: 'TIP TRAILER',
};

it('adds wear to exterior finishes without changing the multi-material tank liquid', () => {
  const model = buildSignaTipAssembly(signaTipTrailer);
  const { shell, liquid } = model.tanks.fuel;
  shell.material.userData.signaFinish = 'plastic';

  addSignaRoadWear(model.root);

  expect(shell.geometry.attributes.color.count).toBe(shell.geometry.attributes.position.count);
  expect(liquid.geometry.attributes.color).toBeUndefined();
});

describe('vehicle assembly routing', () => {
  it('uses the recorded model, drive layout and trailer attachment', () => {
    expect(vehicleAssemblyFor({ fleetMaster: tractor })).toBe(signaTipTrailer);
    expect(
      vehicleAssemblyFor({
        fleetMaster: { bodyType: 'Tip Trailer' },
        fleetEdge: { vehicleModel: 'SIGNA 5530.S 6X4' },
      }),
    ).toBe(signaTipTrailer);
  });

  it.each(['6x4', '6×4'])(
    'uses the reference trailer when %s is in the model name and body type is missing',
    (drive) => {
      expect(
        vehicleAssemblyFor({
          fleetMaster: { manufacturer: 'TATA', model: `Tata Signa 5530.S ${drive}` },
        }),
      ).toBe(signaTipTrailer);
    },
  );

  it.each(['5530', '5530.s', '5530S', 'signa 5530', 'Tata Signa 5530.S'])(
    'accepts the Tata alias %s and offers both layouts when the axle class is missing',
    (model) => {
      const fleetMaster = { manufacturer: 'TATA', model, bodyType: 'Tip trailer' };
      expect(vehicleAssemblyOptions({ fleetMaster })).toEqual([
        signa4x2TipTrailer,
        signaTipTrailer,
      ]);
      expect(vehicleAssemblyFor({ fleetMaster: { ...fleetMaster, axleClass: '4x2' } })).toBe(
        signa4x2TipTrailer,
      );
    },
  );

  it('prefers editable axle and body fields over old model text', () => {
    const definition = vehicleAssemblyFor({
      fleetMaster: {
        ...tractor,
        model: 'SIGNA 5530.S 6X4',
        axleClass: '4x2',
        bodyType: 'Tractor only',
      },
    });
    expect(definition).toMatchObject({ tractorAxles: 2, body: null });
    expect(buildSignaTipAssembly(definition).parts.has('trailerFrame')).toBe(false);
  });

  it.each([
    { model: 'PRIMA 5530.S' },
    { model: 'SIGNA 5525.S' },
    { manufacturer: 'BHARATBENZ', model: '5530' },
    { axleClass: '6X2' },
    { axleClass: '', axleCount: 3 },
    { bodyType: 'Side Wall Trailer' },
    { bodyType: 'Flatbed Trailer' },
    { bodyType: '26 CUM TIP TRAILER' },
    { bodyType: 'Tipper' },
    { bodyType: '', model: 'Signa 5530.S 6x4 Flatbed Trailer' },
    { bodyType: '', model: 'Signa 5530.S 6x4 36 CU.M. Tip Trailer' },
  ])('keeps the illustration for %o', (override) => {
    expect(vehicleAssemblyFor({ fleetMaster: { ...tractor, ...override } })).toBeNull();
  });
});

describe('Signa 5530.S 6×4 assembly', () => {
  it('exposes the engine accessories as inspectable parts of the Cummins assembly', () => {
    const { parts } = buildSignaTipAssembly(signaTipTrailer);
    const engine = parts.get('engine').group;
    for (const id of ['turbocharger', 'fuelInjection', 'engineBelt', 'oilSump', 'engineFilters']) {
      expect(parts.get(id).group.parent).toBe(engine);
    }
  });

  it('keeps the fuel surface level as the reading changes', () => {
    for (const fraction of [0.12, 0.35, 0.92, 1]) {
      const geometry = tankLiquidGeometry([1.14, 0.62, 0.6], 0.082, fraction);
      geometry.computeBoundingBox();
      expect(geometry.boundingBox.min.y).toBeCloseTo(-0.31);
      expect(geometry.boundingBox.max.y).toBeCloseTo(-0.31 + 0.62 * fraction);
      expect(geometry.groups).toHaveLength(2);
      geometry.dispose();
    }
  });
  it('builds independent tractor and trailer running gear with individually addressable components', () => {
    const { root, parts, wheelEnds, tanks } = buildSignaTipAssembly(signaTipTrailer);
    const ids = [...parts.keys()];
    const tractorTyres = ids.filter(
      (id) => id.startsWith('tractor-') && parts.get(id).metric === 'tyre',
    );
    const trailerTyres = ids.filter(
      (id) => id.startsWith('trailer-') && parts.get(id).metric === 'tyre',
    );
    expect(root.children).toHaveLength(2);
    expect(tractorTyres).toHaveLength(10);
    expect(trailerTyres).toHaveLength(12);
    expect(wheelEnds).toHaveLength(12);
    expect(parts.get('tractor-2-right-brake').metric).toBe('brake');
    expect(tanks.fuel.liquid.visible).toBe(false);
    expect(tanks.def.liquid.visible).toBe(false);
    expect(new Box3().setFromObject(root).min.y).toBeCloseTo(0, 1);
  });

  it('uses a single drive axle, six tractor tyres, and the mechanical trailer reference for the 4×2', () => {
    const { parts, setLift } = buildSignaTipAssembly(signa4x2TipTrailer);
    const wheels = [...parts.values()].filter(
      (p) => p.assembly === 'tractor' && p.metric === 'tyre',
    );
    expect(wheels).toHaveLength(6);
    expect(parts.get('tractor-2-suspension').title).toMatch(/Semi-elliptic/);
    expect(parts.has('bogieEqualizer')).toBe(false);
    expect(setLift).toBeNull();
  });

  it('lifts only the front trailer axle on the 6×4 trailer reference', () => {
    const { root, parts, setLift } = buildSignaTipAssembly(signaTipTrailer);
    const height = (id) => new Box3().setFromObject(parts.get(id).group).min.y;
    root.updateMatrixWorld(true);
    const front = height('trailer-1-right-outer');
    const rear = height('trailer-2-right-outer');
    setLift(true);
    root.updateMatrixWorld(true);
    expect(parts.get('trailer-1-suspension').title).toMatch(/Air suspension/);
    expect(height('trailer-1-right-outer')).toBeGreaterThan(front + 0.15);
    expect(height('trailer-2-right-outer')).toBeCloseTo(rear);
  });

  it('compresses the ride bellows, extends the lift bags, and keeps the ride top plates fixed', () => {
    const { parts, setLift } = buildSignaTipAssembly(signaTipTrailer);
    for (const side of ['left', 'right']) {
      const ride = parts.get(`trailer-1-${side}-ride-air-spring`).group;
      const lift = parts.get(`trailer-1-${side}-lift-air-spring`).group;
      const plateGap = (spring) =>
        spring.getObjectByName('upper-bead-plate').position.y -
        spring.getObjectByName('lower-bead-plate').position.y;
      const top = ride.getObjectByName('upper-bead-plate').position.y;
      setLift(false);
      const down = [plateGap(ride), plateGap(lift)];

      setLift(0.5);
      expect(plateGap(ride)).toBeLessThan(down[0]);
      expect(plateGap(lift)).toBeGreaterThan(down[1]);
      const midRide = plateGap(ride);
      setLift(true);
      expect(plateGap(ride)).toBeLessThan(midRide);
      expect(ride.getObjectByName('upper-bead-plate').position.y).toBe(top);
      expect(
        ride.getObjectByName('rubber-bellows').children[0].morphTargetInfluences[0],
      ).toBeGreaterThan(0);
      expect(parts.has('trailer-2-right-ride-air-spring')).toBe(false);
    }
  });

  it('adds inspectable bellows to the 4×2 only when its air-suspension preview is selected', () => {
    const mechanical = buildSignaTipAssembly(signa4x2TipTrailer);
    const air = buildSignaTipAssembly({
      ...signa4x2TipTrailer,
      body: { ...signa4x2TipTrailer.body, frontLift: true },
    });
    expect(mechanical.parts.has('trailer-1-left-lift-air-spring')).toBe(false);
    expect(air.parts.has('trailer-1-left-lift-air-spring')).toBe(true);
  });

  it('raises the body and extends the ram around a fixed rear hinge', () => {
    const { root, parts, tipping } = buildSignaTipAssembly(signaTipTrailer);
    root.updateMatrixWorld(true);
    const hinge = tipping.pivot.position.clone();
    const closed = new Box3().setFromObject(parts.get('tipBody').group);
    const closedRam = new Box3().setFromObject(tipping.hydraulic);
    tipping.setTipAngle(Math.PI / 6);
    root.updateMatrixWorld(true);
    expect(tipping.pivot.position).toEqual(hinge);
    expect(new Box3().setFromObject(parts.get('tipBody').group).max.y).toBeGreaterThan(
      closed.max.y + 3,
    );
    expect(new Box3().setFromObject(tipping.hydraulic).max.y).toBeGreaterThan(closedRam.max.y + 3);
  });
});
