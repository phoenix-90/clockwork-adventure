import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { makeGlow } from '../render/glow';
import { HOT_METAL, Sparks, type SparkStyle } from '../render/Sparks';
import { Claw, CLAW_LENGTH } from './Claw';
import type { HookPhase } from './GrapplingHook';
import { HookMotion } from './HookMotion';

export interface RopePicture {
  phase: HookPhase;
  /** The mouth of the launcher. */
  from: Vector3;
  /** The tip of the hook. */
  to: Vector3;
  /** Where the hook flies. */
  velocity: Vector3;
}

const UP = new Vector3(0, 1, 0);
const ROPE_COLOR = '#08080a';
const PIECES = 120;
const SIDES = 5;
const THICKNESS = 0.024;
/** The rope gets this much thicker with every metre, or its far end would be too thin to see. */
const THICKER_PER_METRE = 0.0012;
/** The claw grows too, so that you can see from afar if it is open. */
const CLAW_GROWTH_PER_METRE = 0.07;

/** Metres of rope for one turn of the coil, and how far that is from the middle. */
const COIL_LENGTH = 2.6;
const COIL_RADIUS = 0.3;
/** Near the launcher and the claw the coil gets narrow, over this many metres. */
const COIL_TAPER = 3;
const TREMBLE_WIDTH = 0.16;

/** Small puffs, because they are right in front of your eyes. */
const LAUNCH_STEAM: SparkStyle = { size: 0.05, lifetime: 0.4, gravity: -1.5 };
/** From the mouth of the launcher, or its rim would hide the steam. */
const LAUNCH_STEAM_DISTANCE = 0.25;
/** So deep are the tips of the claw in the wall. */
const BITE_DEPTH = 0.05;

/** Draws the rope and claw of the grappling hook. */
export class RopeView {
  readonly group = new Group();
  private readonly motion = new HookMotion();
  private readonly claw = new Claw();
  private readonly places = new BufferAttribute(new Float32Array((PIECES + 1) * SIDES * 3), 3);
  private readonly rope: Mesh;
  private readonly steam = new Sparks(LAUNCH_STEAM, 40);
  private readonly sparks = new Sparks(HOT_METAL, 60);
  private readonly direction = new Vector3(0, 0, -1);

  constructor() {
    this.places.setUsage(DynamicDrawUsage);
    const shape = new BufferGeometry().setAttribute('position', this.places).setIndex(tubeCorners());
    this.rope = new Mesh(shape, new MeshBasicMaterial({ color: ROPE_COLOR }));
    // Its shape changes all the time, so three.js cannot know where it is.
    this.rope.frustumCulled = false;
    this.group.add(this.rope, this.claw.group, this.steam.mesh, makeGlow(this.sparks.mesh));
    this.update(0, null);
  }

  /** `picture` is null while the hook is put away. `seconds` since the last picture. */
  update(seconds: number, picture: RopePicture | null): void {
    const { motion, claw, rope, steam, sparks } = this;
    const happened = motion.update(seconds, picture?.phase ?? 'stowed');
    steam.update(seconds);
    sparks.update(seconds);
    rope.visible = claw.group.visible = picture !== null;
    if (!picture) return;

    const { from, to } = picture;
    const length = this.aim(picture);
    const turn = new Quaternion().setFromUnitVectors(UP, this.direction);
    const depth = picture.phase === 'attached' ? BITE_DEPTH : 0;
    const clawSize = 1 + CLAW_GROWTH_PER_METRE * length;
    const ropeLength = Math.max(0, length + depth - CLAW_LENGTH * clawSize);
    claw.open(motion.opening);
    claw.group.scale.setScalar(clawSize);
    claw.group.position.copy(from).addScaledVector(this.direction, ropeLength);
    claw.group.quaternion.copy(turn).multiply(new Quaternion().setFromAxisAngle(UP, motion.spin));
    this.layRope(from, ropeLength, turn);

    if (happened === 'shot') {
      const mouth = from.clone().addScaledVector(this.direction, LAUNCH_STEAM_DISTANCE);
      steam.burst(mouth, '#e8e2d8', 14, 1.6);
    }
    if (happened === 'bite') sparks.burst(to, '#ffb347', 14, 4.5);
  }

  /** Finds the direction of the rope, and returns the distance from the launcher to the tip. */
  private aim({ phase, from, to, velocity }: RopePicture): number {
    const along = to.clone().sub(from);
    // The hook starts in your chest. Until it passes the launcher, it looks as if it is in there.
    if (phase === 'flying' && along.dot(velocity) <= 0) {
      this.direction.copy(velocity).normalize();
      return 0;
    }
    const length = along.length();
    // It ends in your chest, too. The claw must not turn around to your eyes on its last bit.
    if (phase === 'returning' && (length < CLAW_LENGTH || along.dot(this.direction) <= 0)) return 0;
    if (length > 0.001) this.direction.copy(along).divideScalar(length);
    return length;
  }

  /** Bends the rope into a coil that the claw pulls straight, and lets it tremble. */
  private layRope(from: Vector3, length: number, turn: Quaternion): void {
    const { places, motion, direction } = this;
    const right = new Vector3(1, 0, 0).applyQuaternion(turn);
    const ahead = new Vector3(0, 0, 1).applyQuaternion(turn);
    const middle = new Vector3();
    const corner = new Vector3();
    for (let i = 0; i <= PIECES; i++) {
      const share = i / PIECES;
      const metres = share * length;
      const taper = Math.min(1, metres / COIL_TAPER) * Math.min(1, (length - metres) / COIL_TAPER);
      const radius = COIL_RADIUS * motion.coil * taper;
      // Counted from the claw, so the coil flies along with it.
      const angle = ((length - metres) / COIL_LENGTH) * Math.PI * 2 + motion.spin;
      const sideways = Math.sin(share * Math.PI) * motion.tremble * TREMBLE_WIDTH;
      middle.copy(from).addScaledVector(direction, metres);
      middle.addScaledVector(right, Math.cos(angle) * radius);
      middle.addScaledVector(ahead, Math.sin(angle) * radius + sideways);
      const thickness = THICKNESS + metres * THICKER_PER_METRE;
      for (let side = 0; side < SIDES; side++) {
        const around = (side / SIDES) * Math.PI * 2;
        corner.copy(middle).addScaledVector(right, Math.cos(around) * thickness);
        corner.addScaledVector(ahead, Math.sin(around) * thickness);
        places.setXYZ(i * SIDES + side, corner.x, corner.y, corner.z);
      }
    }
    places.needsUpdate = true;
  }
}

/** The triangles of a tube, with their fronts outwards. */
function tubeCorners(): number[] {
  const corners: number[] = [];
  for (let i = 0; i < PIECES; i++) {
    for (let side = 0; side < SIDES; side++) {
      const here = i * SIDES + side;
      const beside = i * SIDES + ((side + 1) % SIDES);
      corners.push(here, here + SIDES, beside, beside, here + SIDES, beside + SIDES);
    }
  }
  return corners;
}
