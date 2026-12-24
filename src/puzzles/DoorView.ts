import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  SphereGeometry,
} from 'three';
import { makeGlow } from '../render/glow';
import type { MaterialLibrary } from '../world/MaterialLibrary';
import { boxShape } from '../world/shapes';
import type { Door } from './Door';
import { isLit, LAMP_ON, tint } from './lamps';
import type { Switch } from './Switch';

const LAMP_OFF = '#7a2a14';
const LAMP_RADIUS = 0.13;
const LAMP_SPACING = 0.42;
/** Heights above the floor in metres. On a low door they are at most this share of its height. */
const LAMP_HEIGHT = { metres: 2, share: 0.78 };
const KEYHOLE_HEIGHT = { metres: 1.25, share: 0.45 };

/** Draws a door. Both sides show the switches that are on and the key that is needed. */
export class DoorView {
  readonly group = new Group();
  private readonly lamps: { mesh: Mesh; source: Switch }[] = [];

  constructor(
    private readonly door: Door,
    materials: MaterialLibrary,
  ) {
    const { size, material } = door.data;
    const slab = new Mesh(boxShape(size), materials.get(material));
    slab.castShadow = true;
    slab.receiveShadow = true;
    this.group.add(slab);

    const [width, , depth] = size;
    const facing = width >= depth ? 0 : Math.PI / 2;
    for (const angle of [facing, facing + Math.PI]) {
      const side = this.createSide();
      side.rotation.y = angle;
      side.translateZ(Math.min(width, depth) / 2);
      this.group.add(side);
    }
  }

  update(blend: number, time: number): void {
    this.group.position.copy(this.door.drawPosition(blend));
    for (const { mesh, source } of this.lamps) tint(mesh, isLit(source, time) ? LAMP_ON : LAMP_OFF);
  }

  /** What is on one side of the door. Faces +Z, with the middle of the door at 0. */
  private createSide(): Group {
    const { switches, key, data } = this.door;
    const doorHeight = data.size[1];
    const placeAt = ({ metres, share }: typeof LAMP_HEIGHT) =>
      Math.min(metres, doorHeight * share) - doorHeight / 2;

    const side = new Group();
    if (switches.length > 0) {
      const row = this.createLamps();
      row.position.y = placeAt(LAMP_HEIGHT);
      side.add(row);
    }
    if (key) {
      const keyhole = createKeyhole(key.data.color);
      keyhole.position.y = placeAt(KEYHOLE_HEIGHT);
      side.add(keyhole);
    }
    return side;
  }

  private createLamps(): Group {
    const { switches } = this.door;
    const holder = new Mesh(
      new BoxGeometry(switches.length * LAMP_SPACING, LAMP_SPACING, 0.08),
      new MeshLambertMaterial({ color: '#2b2420' }),
    );
    const row = new Group().add(holder);
    switches.forEach((source, i) => {
      const mesh = new Mesh(new SphereGeometry(LAMP_RADIUS, 8, 6), new MeshBasicMaterial());
      // Flat, so that it stays hidden in the wall while the door is up.
      mesh.scale.z = 0.5;
      mesh.position.set((i - (switches.length - 1) / 2) * LAMP_SPACING, 0, 0.04);
      this.lamps.push({ mesh, source });
      row.add(makeGlow(mesh));
    });
    return row;
  }
}

/** A plate in the colour of the key, with a dark hole. */
function createKeyhole(color: string): Group {
  const plate = new Mesh(
    new BoxGeometry(0.5, 0.7, 0.1),
    // Shines a little by itself, so the colour is clear in dark corners too.
    new MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.35 }),
  );
  const dark = new MeshBasicMaterial({ color: '#120b08' });
  const hole = new Mesh(new CylinderGeometry(0.1, 0.1, 0.12, 10).rotateX(Math.PI / 2), dark);
  hole.position.y = 0.1;
  const slot = new Mesh(new BoxGeometry(0.09, 0.3, 0.12), dark);
  slot.position.y = -0.08;
  return new Group().add(plate, hole, slot);
}
