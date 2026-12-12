import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { disposeGroup } from '../vehicleModel';
import { tankLiquidGeometry } from './tankLiquid';

function visible(mesh) {
  for (let object = mesh; object; object = object.parent) {
    if (!object.visible) return false;
  }
  return true;
}

function partId(mesh) {
  for (let object = mesh; object; object = object.parent) {
    if (object.userData.partId) return object.userData.partId;
  }
  return null;
}

export function createAssemblyScene(host, build, { onPick, onUnavailable }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const canvas = renderer.domElement;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 120);
  const controls = new OrbitControls(camera, canvas);
  const lights = [new THREE.HemisphereLight('#edf0f4', '#81776c', 0.67)];
  for (const [color, strength, position] of [
    ['#fff6eb', 2.35, [5, 12, 6]],
    ['#e6efff', 0.63, [-4, 4, -6]],
  ]) {
    const light = new THREE.DirectionalLight(color, strength);
    light.position.set(...position);
    lights.push(light);
  }
  scene.add(...lights);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  controls.enablePan = false;
  controls.minPolarAngle = 0.24;
  controls.maxPolarAngle = Math.PI / 2 - 0.035;
  controls.minDistance = 0.8;
  controls.maxDistance = 90;

  let model;
  let environment;
  let observer;
  let contactShadow;
  let highlighted = [];
  let faded = [];
  let hidden = [];
  let selected = '';
  let tipped = false;
  let framedPart = '';
  let drawFrame = 0;
  let liftFrame = 0;
  let liftPosition = 0;
  let liftTarget = 0;
  let start;
  let contextLost = false;
  const meshByPart = new Map();
  const pickable = [];
  const surroundingParts = new THREE.MeshStandardMaterial({
    color: '#788b9c',
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
  });

  function render() {
    if (contextLost || drawFrame) return;
    drawFrame = requestAnimationFrame(() => {
      drawFrame = 0;
      renderer.render(scene, camera);
    });
  }

  function focus(id) {
    framedPart = id;
    model.root.updateMatrixWorld(true);
    const part = model.parts.get(id);
    const object = part?.group;
    const bounds = new THREE.Box3().setFromObject(object || model.root);
    const target = bounds.getCenter(new THREE.Vector3());
    const side = object && target.z < -0.2 ? -1 : 1;
    const direction = new THREE.Vector3(
      id === 'engine' || id === 'engineBelt' ? 0.84 : object ? 0.34 : 0.97,
      part?.airSpring ? 0.43 : part?.chassis ? 0.68 : object ? 0.44 : 0.25,
      side,
    ).normalize();
    camera.position.copy(target).addScaledVector(direction, 22);
    controls.target.copy(target);
    camera.lookAt(target);
    camera.updateMatrixWorld();

    const vertical = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.91;
    const horizontal = vertical * camera.aspect;
    const fittingBounds = object
      ? [bounds]
      : Array.from(model.parts.values(), ({ group }) =>
          visible(group) ? new THREE.Box3().setFromObject(group) : null,
        ).filter((box) => box && !box.isEmpty());
    const corners = [];
    let distance = part?.airSpring
      ? Math.max(0.245 / vertical, 0.285 / horizontal, controls.minDistance)
      : Math.max(0.78 / vertical, 1.02 / horizontal);
    for (const { min, max } of fittingBounds) {
      for (const x of [min.x, max.x]) {
        for (const y of [min.y, max.y]) {
          for (const z of [min.z, max.z]) {
            const viewPoint = new THREE.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse);
            const depth = viewPoint.z + 22;
            corners.push(viewPoint);
            distance = Math.max(
              distance,
              depth + Math.abs(viewPoint.x) / horizontal,
              depth + Math.abs(viewPoint.y) / vertical,
            );
          }
        }
      }
    }
    if (!object && corners.length) {
      const horizontalFrame = corners.map((point) => point.x / (distance - point.z - 22));
      const verticalFrame = corners.map((point) => point.y / (distance - point.z - 22));
      const frameCenter = (axis) => ((Math.min(...axis) + Math.max(...axis)) * distance) / 2;
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      target.addScaledVector(right, frameCenter(horizontalFrame));
      target.addScaledVector(up, frameCenter(verticalFrame));
      controls.target.copy(target);
    }
    camera.position
      .copy(target)
      .addScaledVector(direction, Math.min(distance, controls.maxDistance));
    controls.update();
    render();
  }

  function resize() {
    const width = host.clientWidth || 1;
    const height = host.clientHeight || 1;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    focus(framedPart);
  }

  function highlight(id) {
    for (const [mesh, original] of highlighted) {
      mesh.material.dispose();
      mesh.material = original;
    }
    for (const [mesh, original] of faded) {
      mesh.material = original;
      mesh.castShadow = !original.transparent;
    }
    for (const mesh of hidden) mesh.visible = true;
    highlighted = [];
    faded = [];
    hidden = [];
    const part = model.parts.get(id);
    if (id === 'fuel' || id === 'def') return;
    for (const mesh of part?.powertrain || part?.airAxleKey ? [] : (meshByPart.get(id) ?? [])) {
      const original = mesh.material;
      if (mesh.userData.omitFromPicking || !original.emissive) continue;
      mesh.material = original.clone();
      mesh.material.emissive.set('#a3b7c1');
      mesh.material.emissiveIntensity = 0.12;
      highlighted.push([mesh, original]);
    }
    if (
      part?.powertrain ||
      part?.airAxleKey ||
      id.endsWith('-suspension') ||
      id.endsWith('-beam') ||
      id === 'bogieEqualizer'
    ) {
      surroundingParts.opacity = part?.powertrain || part?.airSpring ? 0.065 : 0.13;
      for (const [otherId, meshes] of meshByPart) {
        if (otherId === id) continue;
        if (id === 'engine' && model.parts.get(otherId)?.powertrain) continue;
        if (
          part?.powertrain &&
          !['tractorFrame', 'transmission', 'steeringLinkage'].includes(otherId)
        ) {
          for (const mesh of meshes) {
            if (!mesh.visible) continue;
            hidden.push(mesh);
            mesh.visible = false;
          }
          continue;
        }
        if (
          part?.airAxleKey &&
          id === `${part.airAxleKey}-suspension` &&
          model.parts.get(otherId)?.airAxleKey === part.airAxleKey
        )
          continue;
        for (const mesh of meshes) {
          if (mesh.userData.omitFromPicking) {
            if (mesh.visible) {
              hidden.push(mesh);
              mesh.visible = false;
            }
            continue;
          }
          faded.push([mesh, mesh.material]);
          mesh.material = surroundingParts;
          mesh.castShadow = false;
        }
      }
    }
  }

  function animateLift(raised) {
    const target = raised ? 1 : 0;
    if (!model.setLift || liftTarget === target) return;
    liftTarget = target;
    cancelAnimationFrame(liftFrame);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      liftPosition = target;
      model.setLift(target);
      return;
    }
    const from = liftPosition;
    const started = performance.now();
    const advance = (time) => {
      const progress = Math.min(1, (time - started) / 420);
      liftPosition = THREE.MathUtils.lerp(from, target, 1 - (1 - progress) ** 3);
      model.setLift(liftPosition);
      renderer.shadowMap.needsUpdate = true;
      render();
      liftFrame = progress < 1 ? requestAnimationFrame(advance) : 0;
    };
    liftFrame = requestAnimationFrame(advance);
  }

  function update(options) {
    if (selected !== options.selected) {
      selected = options.selected;
      highlight(selected);
    }
    const selectedPart = model.parts.get(selected);
    const showInterior = Boolean(selectedPart?.interior);
    model.cab.visible = !options.chassis && !showInterior;
    model.interior.visible = showInterior || !options.chassis;
    if (model.tipping) {
      model.tipping.pivot.visible = !options.chassis;
      model.tipping.hydraulic.visible = !options.chassis;
    }
    animateLift(options.axleRaised);
    for (const { axleKey, brake, tyres } of model.wheelEnds) {
      const brakeSelected = brake.name === selected;
      const suspensionSelected =
        selectedPart?.airAxleKey === axleKey ||
        selected === `${axleKey}-suspension` ||
        selected === `${axleKey}-beam` ||
        (selected === 'bogieEqualizer' && ['tractor-2', 'tractor-3'].includes(axleKey));
      const innerSelected = tyres[0].name === selected && tyres.length === 2;
      for (const tyre of tyres)
        tyre.visible =
          !brakeSelected && !suspensionSelected && !(innerSelected && tyre === tyres[1]);
    }
    for (const [id, tank] of Object.entries(model.tanks)) {
      const inspecting = id === selected;
      const fraction = options[id] == null ? 0 : options[id] / 100;
      if (tank.shell.material !== surroundingParts) {
        tank.shell.material = inspecting ? tank.transparent : tank.opaque;
        tank.shell.castShadow = !inspecting;
      }
      tank.liquid.visible = inspecting && fraction > 0;
      if (tank.liquid.visible && tank.fraction !== fraction) {
        tank.liquid.geometry.dispose();
        tank.liquid.geometry = tankLiquidGeometry(tank.inside, 0.082, fraction);
        tank.fraction = fraction;
      }
    }
    const showRaised = options.tipped && !options.chassis;
    if (tipped !== showRaised) {
      tipped = showRaised;
      model.tipping?.setTipAngle(tipped ? THREE.MathUtils.degToRad(30) : 0);
      focus('');
    }
    contactShadow.material.opacity = selected ? 0.12 : 0.22;
    renderer.shadowMap.needsUpdate = true;
    render();
  }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const onDown = (event) => {
    start = event.isPrimary && event.button === 0 ? [event.clientX, event.clientY] : null;
  };
  const onMove = (event) => {
    if (start && Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 5) start = null;
  };
  const onCancel = () => {
    start = null;
  };
  const onUp = (event) => {
    const press = start;
    start = null;
    if (
      !press ||
      !event.isPrimary ||
      Math.hypot(event.clientX - press[0], event.clientY - press[1]) > 5
    )
      return;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    pointer.set(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster
      .intersectObjects(pickable, false)
      .find(({ object }) => object.material !== surroundingParts && visible(object));
    if (hit) onPick(partId(hit.object));
  };
  const onContextLost = () => {
    contextLost = true;
    onUnavailable();
  };

  function dispose() {
    cancelAnimationFrame(drawFrame);
    cancelAnimationFrame(liftFrame);
    observer?.disconnect();
    controls.dispose();
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onCancel);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    canvas.remove();
    if (model) {
      highlight('');
      for (const tank of Object.values(model.tanks)) {
        tank.shell.material = tank.opaque;
        tank.transparent.dispose();
      }
    }
    disposeGroup(scene);
    environment?.dispose();
    surroundingParts.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }

  try {
    const room = new RoomEnvironment();
    const environmentGenerator = new THREE.PMREMGenerator(renderer);
    try {
      environment = environmentGenerator.fromScene(room, 0.035);
      scene.environment = environment.texture;
      scene.environmentIntensity = 0.73;
    } finally {
      room.dispose();
      environmentGenerator.dispose();
    }
    model = build();
    model.root.traverse((node) => {
      if (!node.isMesh || (node.userData.omitFromPicking && !node.userData.followPartVisibility))
        return;
      const id = partId(node);
      if (!id) return;
      if (!meshByPart.has(id)) meshByPart.set(id, []);
      meshByPart.get(id).push(node);
      if (node.userData.omitFromPicking) return;
      node.castShadow = !node.material.transparent;
      node.receiveShadow = true;
      pickable.push(node);
    });
    scene.add(model.root);
    const extent = new THREE.Box3().setFromObject(model.root);
    const keyLight = lights[1];
    keyLight.castShadow = true;
    keyLight.target.position.x = (extent.min.x + extent.max.x) / 2;
    scene.add(keyLight.target);
    Object.assign(keyLight.shadow.camera, {
      left: -9,
      right: 9,
      top: 9,
      bottom: -9,
      near: 0.3,
      far: 35,
    });
    keyLight.shadow.camera.updateProjectionMatrix();
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.radius = 5;
    keyLight.shadow.bias = -0.00025;
    keyLight.shadow.normalBias = 0.012;
    renderer.shadowMap.needsUpdate = true;
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(extent.max.x - extent.min.x + 1.6, 4.4),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader:
          'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader:
          'varying vec2 vUv; void main() { vec2 p = abs(vUv - 0.5) * 2.; float a = (1. - smoothstep(0.70, 1., p.x)) * (1. - smoothstep(0.1, 1., p.y)); gl_FragColor = vec4(0.09, 0.14, 0.20, a * 0.24); }',
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set((extent.min.x + extent.max.x) / 2, -0.012, 0);
    scene.add(ground);
    contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 15),
      new THREE.ShadowMaterial({ opacity: 0.25 }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(ground.position.x, -0.009, 0);
    contactShadow.receiveShadow = true;
    scene.add(contactShadow);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onCancel);
    canvas.addEventListener('webglcontextlost', onContextLost);
    controls.addEventListener('change', render);
    host.append(canvas);
    observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
  } catch (error) {
    dispose();
    throw error;
  }

  return {
    parts: [...model.parts.values()],
    update,
    focus,
    zoom(factor) {
      const offset = camera.position.clone().sub(controls.target);
      const distance = THREE.MathUtils.clamp(
        offset.length() / factor,
        controls.minDistance,
        controls.maxDistance,
      );
      camera.position.copy(controls.target).add(offset.setLength(distance));
      controls.update();
      render();
    },
    dispose,
  };
}
