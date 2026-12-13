import { Group, InstancedMesh, Vector3 } from './vendor/three/build/three.module.js';

// The atlas and full fir are both rooted at ground level (14.08 m / 9.53 m).
const firScale = new Vector3().setScalar(9.53 / 14.08);

export function createForest(scene, root, lite = false) {
  const forest = new Group();
  forest.name = 'SnowGrove';
  const batches = new Map();
  let atlas;
  root.updateWorldMatrix(true, true);
  if (lite) root.traverse(node => {
    if (node.isMesh && node.material.name === 'distant_pine') atlas = node;
  });

  function collect(source, matrix, cell, casts, receives) {
    const { geometry, material } = source;
    const key = `${geometry.id}:${material.id}:${cell}:${+casts}:${+receives}`;
    let batch = batches.get(key);
    if (!batch) {
      batch = { geometry, material, cell, casts, receives, transforms: [] };
      batches.set(key, batch);
    }
    batch.transforms.push(matrix);
  }

  root.traverse(node => {
    if (!node.isMesh) return;
    const matrix = node.matrixWorld;
    const x = matrix.elements[12], z = matrix.elements[14];
    const name = node.material.name;
    const tile = size => `${Math.floor(x/size)}_${Math.floor(z/size)}`;
    if (name === 'distant_pine') {
      // Preserve the valley silhouettes. Only thin the outer mountain forest,
      // with a deterministic spatial hash to avoid rows or changing on reload.
      if (lite && (Math.abs(x)>51 || z < -48 || z > 71)) {
        const seed = Math.imul(Math.round(x*100),73856093) ^ Math.imul(Math.round(z*100),19349663);
        if ((seed >>> 0) % 5 < 3) return;
      }
      collect(node, matrix, tile(lite ? 80 : 64), false, false);
    } else if (name === 'fir_wood' || name === 'fir_needles') {
      const near = Math.abs(x)<31 && z >= -16 && z <= 66;
      if (lite && atlas && !near) {
        // One impostor per tree, not one each for its bark and foliage.
        if (name === 'fir_wood') collect(atlas, matrix.clone().scale(firScale), tile(80), false, false);
      } else {
        collect(node, matrix, tile(lite ? 52 : 40), near && !lite, near);
      }
    } else {
      // Both ancient pines, crimson leaves and every separate cap of powder
      // retain their source geometry and alpha-cutout materials on both tiers.
      collect(node, matrix, z < 22 ? 'hall' : 'path', true, true);
    }
  });
  for (const {geometry, material, cell, casts, receives, transforms} of batches.values()) {
    const mesh = new InstancedMesh(geometry, material, transforms.length);
    mesh.name = `${material.name}_${cell}`;
    transforms.forEach((matrix,i) => mesh.setMatrixAt(i,matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = casts;
    mesh.receiveShadow = receives;
    mesh.matrixAutoUpdate = false;
    mesh.computeBoundingSphere();
    forest.add(mesh);
  }
  scene.add(forest);
  return forest;
}
