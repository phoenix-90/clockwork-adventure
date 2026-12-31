import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface Gltf {
  meshes: { name: string; primitives: { attributes: Record<string, number> }[] }[];
  accessors: { bufferView: number }[];
  bufferViews: { byteOffset: number; byteLength: number }[];
}

describe('the models', () => {
  // A mistake in a shape, such as a missing size, ends up as "not a number", and the part is not drawn.
  it.each(readdirSync('assets/models').filter((file) => file.endsWith('.glb')))('has a real place for every corner in %s', (name) => {
    const file = readFileSync(`assets/models/${name}`);
    const length = file.readUInt32LE(12);
    const { meshes, accessors, bufferViews } = JSON.parse(file.toString('utf8', 20, 20 + length)) as Gltf;
    const broken = meshes.filter(({ primitives }) =>
      primitives.some(({ attributes }) => {
        const { byteOffset = 0, byteLength } = bufferViews[accessors[attributes.POSITION].bufferView];
        const start = 28 + length + byteOffset;
        const corners = new Float32Array(new Uint8Array(file.subarray(start, start + byteLength)).buffer);
        return !corners.every(Number.isFinite);
      }),
    );
    expect(broken.map((mesh) => mesh.name)).toEqual([]);
  });
});
