import * as THREE from 'three';

// TEMPORARY: plain glass forms for judging the light rig. Phase 2 replaces this file with the real flacons.
export function createStandins() {
  const group = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({
    transmission: 0.96, ior: 1.52, thickness: 0.35, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.04,
  });
  const liquid = new THREE.MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1 });
  const black = new THREE.MeshPhysicalMaterial({ color: '#050404', roughness: 0.08, clearcoat: 1 });
  const add = (parent, geometry, material, y) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = y;
    parent.add(mesh);
  };

  const big = new THREE.Group();
  add(big, new THREE.CylinderGeometry(1, 1, 3.1, 96), glass, 1.55);
  add(big, new THREE.CylinderGeometry(0.86, 0.86, 2.4, 96), liquid, 1.55);
  add(big, new THREE.CylinderGeometry(0.68, 0.45, 0.5, 96), glass, 3.35);
  add(big, new THREE.SphereGeometry(0.65, 64, 48), black, 4.2);
  big.position.x = -0.65;

  const small = new THREE.Group();
  add(small, new THREE.BoxGeometry(0.95, 2.3, 0.6), glass, 1.15);
  add(small, new THREE.BoxGeometry(0.76, 1.75, 0.42), liquid, 1.15);
  add(small, new THREE.CylinderGeometry(0.29, 0.29, 1, 64), black, 2.85);
  small.position.set(1.15, 0, 0.5);

  group.add(big, small);
  return {
    group,
    turn(angle) {
      big.rotation.y = angle;
      small.rotation.y = angle;
    },
    setScent: (scent) => liquid.color.set(scent.liquid),
  };
}
