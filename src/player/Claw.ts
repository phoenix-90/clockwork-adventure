import { CylinderGeometry, ExtrudeGeometry, Group, Mesh, Shape, TorusGeometry, Vector2, type MeshStandardMaterial } from 'three';
import { createMetal } from '../render/metal';

const FINGER_COUNT = 4;
const FINGER_WIDTH = 0.055;
/** How far a finger turns outwards to open, in radians. */
const OPEN_ANGLE = 0.95;
/** Where the fingers are fixed: this far from the middle, and from the end of the rope. */
const HINGE_RADIUS = 0.06;
const HINGE_HEIGHT = 0.16;
/**
 * The outline of a closed finger, seen from the side and from its hinge: x is outwards and y is
 * forwards. Up along its back to the tip, and down again along the inside.
 */
const FINGER_OUTLINE = [
  [0.02, -0.03],
  [0.13, 0.1],
  [0.15, 0.24],
  [0.08, 0.36],
  [-0.055, 0.44],
  [0.03, 0.32],
  [0.075, 0.22],
  [0.06, 0.12],
  [-0.03, 0.02],
] as const;

/** From the end of the rope to the tips of the closed claw, in metres. */
export const CLAW_LENGTH = HINGE_HEIGHT + 0.44;

/** The claw at the end of the grappling rope. It starts at the rope and points along +Y. */
export class Claw {
  readonly group = new Group();
  private readonly fingers: Group[] = [];

  constructor() {
    const steel = colored('#6d7078');
    const brass = colored('#e0a94a');
    const socket = new Mesh(new CylinderGeometry(0.085, 0.04, HINGE_HEIGHT, 8), steel);
    socket.position.y = HINGE_HEIGHT / 2;
    const ring = new Mesh(new TorusGeometry(0.085, 0.022, 5, 10), brass);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = HINGE_HEIGHT;
    this.group.add(socket, ring);

    const outline = new Shape(FINGER_OUTLINE.map(([x, y]) => new Vector2(x, y)));
    const shape = new ExtrudeGeometry(outline, { depth: FINGER_WIDTH, bevelEnabled: false });
    shape.translate(0, 0, -FINGER_WIDTH / 2);
    for (let i = 0; i < FINGER_COUNT; i++) {
      const finger = new Group().add(new Mesh(shape, brass));
      finger.position.set(HINGE_RADIUS, HINGE_HEIGHT, 0);
      const side = new Group().add(finger);
      side.rotation.y = (i / FINGER_COUNT) * Math.PI * 2;
      this.group.add(side);
      this.fingers.push(finger);
    }
  }

  /** 0 is closed, 1 is open. */
  open(share: number): void {
    for (const finger of this.fingers) finger.rotation.z = -OPEN_ANGLE * share;
  }
}

function colored(color: string): MeshStandardMaterial {
  const metal = createMetal(null);
  metal.color.set(color);
  return metal;
}
