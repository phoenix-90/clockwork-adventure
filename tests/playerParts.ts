import { readFileSync } from 'node:fs';
import { Group, Mesh, MeshLambertMaterial, type Object3D } from 'three';

interface Node {
  name: string;
  mesh?: number;
  children?: number[];
  translation?: [number, number, number];
}

/** The groups and boxes of a real model in their places, without their shapes. */
export function readModel(model = 'player'): Object3D {
  const file = readFileSync(`assets/models/${model}.glb`);
  const { nodes, scenes } = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12))) as {
    nodes: Node[];
    scenes: { nodes: number[] }[];
  };
  const build = (index: number): Object3D => {
    const { name, mesh, children = [], translation = [0, 0, 0] } = nodes[index];
    const part = mesh === undefined ? new Group() : new Mesh(undefined, new MeshLambertMaterial());
    part.name = name;
    part.position.set(...translation);
    if (children.length > 0) part.add(...children.map(build));
    return part;
  };
  return new Group().add(...scenes[0].nodes.map(build));
}

/** Whether a part and everything that it is in can be seen. */
export function isSeen(part: Object3D): boolean {
  return part.visible && (!part.parent || isSeen(part.parent));
}
