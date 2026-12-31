import { Box3, Group, MathUtils, Mesh, type BufferAttribute } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { SettingsData, ShapeDetail } from '../core/Settings';
import { makeGlow } from '../render/glow';
import type { MaterialLibrary } from '../world/MaterialLibrary';
import type { PassingData } from '../world/roomData';
import { collectStillShapes } from '../world/RoomView';
import type { Train } from './Train';

/** You see what goes past from this far ahead, and until it is this far behind. */
const REACH = 210;

/** One stretch of scenery, drawn a few times after each other. */
interface Stretch {
  data: PassingData;
  copies: Group[];
  /** Where its parts begin and end, along the rails. */
  reach: { from: number; to: number };
}

/** Draws the world that rushes past a train. */
export class TrainView {
  readonly group = new Group();
  private readonly stretches: Stretch[];
  private shapeDetail: ShapeDetail | null = null;

  constructor(
    private readonly train: Train,
    private readonly materials: MaterialLibrary,
  ) {
    this.stretches = train.data.scenery.map((data) => {
      const copies = Array.from({ length: Math.ceil((2 * REACH) / data.every) + 1 }, () => new Group());
      this.group.add(...copies);
      return { data, copies, reach: { from: 0, to: 0 } };
    });
  }

  applySettings({ shapeDetail }: Readonly<SettingsData>): void {
    if (shapeDetail === this.shapeDetail) return;
    this.shapeDetail = shapeDetail;
    for (const { data, copies, reach } of this.stretches) {
      const bounds = new Box3();
      for (const { geometry } of (copies[0]?.children ?? []) as Mesh[]) geometry.dispose();
      for (const copy of copies) copy.clear();
      for (const [material, shapes] of collectStillShapes(data, shapeDetail)) {
        const shape = mergeGeometries(shapes);
        for (const each of shapes) each.dispose();
        bounds.union(new Box3().setFromBufferAttribute(shape.getAttribute('position') as BufferAttribute));
        for (const copy of copies) {
          const mesh = new Mesh(shape, this.materials.get(material));
          if (this.materials.hasHalo(material)) makeGlow(mesh);
          copy.add(mesh);
        }
      }
      [reach.from, reach.to] = [bounds.min.z, bounds.max.z];
    }
  }

  /** `eyes` is the z of the camera. */
  update(blend: number, eyes: number): void {
    const { train } = this;
    const travelled = train.drawTravelled(blend);
    const platformEnds = train.data.platform + travelled;
    for (const { data: { every, track }, copies, reach } of this.stretches) {
      const gone = MathUtils.euclideanModulo(travelled, every);
      const first = Math.floor((eyes - REACH - gone) / every);
      copies.forEach((copy, i) => {
        const z = gone + (first + i + 1) * every;
        copy.position.z = z;
        copy.visible = !track || (z + reach.from >= train.trackEnd && z + reach.to <= platformEnds + 0.1);
      });
    }
  }
}
