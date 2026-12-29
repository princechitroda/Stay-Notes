import * as THREE from 'three';

// A photographic studio built from planes, baked once to a PMREM environment.
// [x, y, z, width, height, intensity, colour]
const PANELS = [
  [-6, 3.5, 3, 1.8, 9, 7, '#FFF6EA'], // tall key softbox
  [6, 4, 1.5, 1, 10, 4.5, '#FFF6EA'], // strip fill
  [0, 9, 1, 8, 3, 3.5, '#FFFAF2'], // overhead bank
  [-4.2, 2.5, -7, 0.7, 9, 5, '#FFF3E2'], // rim reflectors
  [4.2, 2.5, -7, 0.7, 9, 5, '#FFF3E2'],
  [2.6, 2, 8, 0.35, 7, 3, '#FFFFFF'], // thin front catch light
];

export function createStudioEnvironment(renderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color('#B9B0A6');
  const plane = new THREE.PlaneGeometry(1, 1);
  const materials = PANELS.map(([x, y, z, w, h, power, color]) => {
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(power),
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const panel = new THREE.Mesh(plane, material);
    panel.position.set(x, y, z);
    panel.scale.set(w, h, 1);
    panel.lookAt(0, 2, 0);
    room.add(panel);
    return material;
  });

  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.015);
  pmrem.dispose();
  plane.dispose();
  materials.forEach((m) => m.dispose());
  return target;
}

/** Soft daylight from the left, and a little from behind to edge the glass. */
export function createLightRig(full) {
  const group = new THREE.Group();
  const key = new THREE.DirectionalLight('#FFF3E4', 2);
  key.position.set(-4, 7, 5);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(full ? 1536 : 1024);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 6, bottom: -5, near: 1, far: 20 });
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 9;
  group.add(key);
  for (const x of [-5, 5]) {
    const back = new THREE.DirectionalLight('#FFF8EE', 1.2);
    back.position.set(x, 3, -6);
    group.add(back);
  }
  return group;
}
