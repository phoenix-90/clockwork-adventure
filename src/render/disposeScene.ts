import { CanvasTexture, InstancedMesh, Light, Mesh, type Material, type Scene } from 'three';

/**
 * Gives back the graphics memory of everything in a scene. Shapes and materials that other
 * scenes use as well are simply sent to the graphics card again when they are drawn next.
 */
export function disposeScene(scene: Scene): void {
  scene.traverse((part) => {
    if (part instanceof Light) part.dispose();
    if (part instanceof InstancedMesh) part.dispose();
    if (!(part instanceof Mesh)) return;
    part.geometry.dispose();
    for (const material of [part.material].flat() as (Material & { map?: unknown })[]) {
      // Texts on signs are drawn for one scene only. Other textures belong to a library.
      if (material.map instanceof CanvasTexture) material.map.dispose();
      material.dispose();
    }
  });
  scene.clear();
}
