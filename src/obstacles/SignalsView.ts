import { BoxGeometry, CylinderGeometry, Group, Mesh, SphereGeometry, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeGlow } from '../render/glow';
import type { MaterialLibrary } from '../world/MaterialLibrary';
import { createBeam } from './beams';
import type { Signals } from './Signals';

/** The masts reach from here to there, seen from the roof. */
const MAST = { from: -9, to: 3.9 };
const BOTH_SIDES = [-1, 1];
/** An arm points up at a high beam, and lies level at a low one. In radians. */
const ARM_UP = 0.75;

/** A pair of masts with a bar across the train, and the beam between them. */
interface Gate {
  group: Group;
  beam: Mesh;
  arms: Group[];
}

/** Draws the signals that a train goes past. */
export class SignalsView {
  readonly group = new Group();
  private readonly gates: Gate[] = [];

  constructor(
    private readonly signals: Signals,
    private readonly materials: MaterialLibrary,
  ) {
    this.group.position.x = signals.data.at[0];
  }

  update(blend: number): void {
    const roof = this.signals.data.at[1];
    const near = this.signals.drawAt(blend);
    while (this.gates.length < near.length) this.gates.push(this.createGate());
    this.gates.forEach(({ group, beam, arms }, i) => {
      group.visible = i < near.length;
      if (!group.visible) return;
      const { y, z, high } = near[i];
      group.position.set(0, roof, z);
      beam.position.y = y - roof;
      for (const arm of arms) arm.rotation.z = high ? ARM_UP : 0;
    });
  }

  private createGate(): Gate {
    const { width } = this.signals.data;
    const half = width / 2;
    const group = new Group();
    const add = (shapes: BufferGeometry[], material: string, to = group) => {
      const mesh = new Mesh(mergeGeometries(shapes.map((shape) => shape.toNonIndexed())), this.materials.get(material));
      if (this.materials.hasHalo(material)) makeGlow(mesh);
      to.add(mesh);
    };
    const height = MAST.to - MAST.from;
    add([
      ...BOTH_SIDES.map((side) => new CylinderGeometry(0.13, 0.2, height, 8).translate(side * half, MAST.from + height / 2, 0)),
      new BoxGeometry(width + 0.8, 0.22, 0.3).translate(0, MAST.to - 0.1, 0),
      new BoxGeometry(width, 0.1, 0.12).translate(0, MAST.to - 0.6, 0),
      ...BOTH_SIDES.map((side) => new BoxGeometry(0.4, 1.4, 0.4).translate(side * half, 0.95, 0)),
    ], 'dark bronze');
    add(BOTH_SIDES.map((side) => new SphereGeometry(0.24, 10, 8).translate(side * half, MAST.to + 0.25, 0)), 'lantern');
    const arms = BOTH_SIDES.map((side) => {
      const arm = new Group();
      add([new BoxGeometry(1.5, 0.34, 0.08).translate(0.85, 0, 0.24)], 'red paint', arm);
      add([new BoxGeometry(0.2, 0.36, 0.1).translate(1.3, 0, 0.24)], 'clock cream', arm);
      const holder = new Group().add(arm);
      holder.position.set(side * half, MAST.to - 1.3, 0);
      // Both point outwards.
      holder.scale.x = side;
      group.add(holder);
      return arm;
    });
    const beam = createBeam(width, 0.16);
    beam.position.x = -half;
    group.add(beam);
    this.group.add(group);
    return { group, beam, arms };
  }
}
