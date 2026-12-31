import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import type { Boss } from '../enemies/Boss';
import type { BossScene, SceneName, TwoStageScene } from '../enemies/bossScenes';
import { FINISH } from '../mech/finish';
import { BREAKING, DYING, WAKING } from '../enemies/colossusScenes';
import * as crown from '../enemies/crownScenes';
import * as keeper from '../enemies/hourkeeperScenes';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { Triple } from '../world/roomData';

/** Where a camera is, and what it looks like through it. */
export interface CameraPlace {
  position: Vector3;
  rotation: Quaternion;
  fieldOfView: number;
  /** From 0 (this place) to 1: how far it is back on the way to the eyes of the player. */
  back: number;
}

/** The camera goes along a line and looks at a point. All places are in metres. */
interface Shot {
  /** When the next shot begins, in seconds from the start of the scene. */
  until: number;
  /**
   * The boss looks towards -Z. Around the player, the boss is towards -Z. For `exit` it is around the boss as
   * well, but the way out of the arena is towards -Z. Around the driver of the boss, -Z is where they look.
   */
  around: 'boss' | 'player' | 'exit' | 'driver';
  from: Triple;
  to: Triple;
  look: [Triple, Triple];
  fieldOfView: number;
}

const COLOSSUS_SHOTS: Record<TwoStageScene, Shot[]> = {
  waking: [
    // The gate shuts behind you.
    { until: 1.5, around: 'player', from: [1.9, 1.2, -5.4], to: [1.3, 1.5, -4.6], look: [[0, 1.9, 2], [0, 1.6, 2]], fieldOfView: 62 },
    // Something big kneels in the dark.
    { until: WAKING.eye - 0.3, around: 'boss', from: [7, 2.4, -19], to: [4.6, 2.2, -14.5], look: [[0, 3.4, 0], [0, 3.2, -1]], fieldOfView: 52 },
    { until: WAKING.rises, around: 'boss', from: [3, 1.1, -11.5], to: [2.2, 1.3, -10.5], look: [[0, 2.1, -4], [0, 2.7, -3]], fieldOfView: 50 },
    { until: Infinity, around: 'boss', from: [-6.4, 1, -12.5], to: [-5.4, 1.5, -17], look: [[0, 4, -1], [0, 5.4, -1]], fieldOfView: 58 },
  ],
  breaking: [
    { until: 1.5, around: 'boss', from: [8.5, 4.4, -12.5], to: [6.6, 3.4, -10.5], look: [[0, 3.6, -1], [0, 3.4, -1]], fieldOfView: 56 },
    { until: BREAKING.bursts - 0.2, around: 'boss', from: [-6.6, 3.6, -8.4], to: [-5.4, 4.2, -7.4], look: [[-0.6, 3.6, -0.6], [0, 4, -0.6]], fieldOfView: 50 },
    { until: Infinity, around: 'boss', from: [5, 1.2, -13], to: [6.2, 1.8, -17], look: [[0, 4.6, -1], [0, 5.4, -1]], fieldOfView: 58 },
  ],
  dying: [
    { until: DYING.reaches, around: 'boss', from: [9.5, 3.4, -8], to: [8.4, 3.2, -7.4], look: [[0, 4.8, -1], [0, 4.4, -1]], fieldOfView: 54 },
    // Its claw comes towards you.
    { until: DYING.glows, around: 'boss', from: [2.6, 1.1, -13.4], to: [2, 1.2, -14.2], look: [[0, 4.4, -2], [0, 2.8, -2]], fieldOfView: 58 },
    { until: DYING.explodes, around: 'boss', from: [-5, 2.4, -11.5], to: [-2.6, 2.6, -9], look: [[0, 3.4, -3], [0, 3.6, -3.4]], fieldOfView: 50 },
    { until: DYING.gates, around: 'boss', from: [11, 4.4, -18], to: [12.4, 5.6, -20.5], look: [[0, 3.4, 0], [0, 2.6, 0]], fieldOfView: 56 },
    // Past the wreck to the open gate.
    { until: Infinity, around: 'exit', from: [5, 7.4, 17], to: [3.6, 7.8, 15], look: [[0, 1.6, 0], [0, 2.6, -5]], fieldOfView: 52 },
  ],
};
const HOURKEEPER_SHOTS: Record<TwoStageScene, Shot[]> = {
  waking: [
    { until: 1.5, around: 'player', from: [1.9, 1.2, -5.4], to: [1.3, 1.5, -4.6], look: [[0, 1.9, 2], [0, 1.6, 2]], fieldOfView: 62 },
    // Somebody kneels in the middle of a clock.
    { until: keeper.WAKING.eyes - 0.15, around: 'boss', from: [3, 17, -25], to: [1, 6.5, -10], look: [[0, 0.6, 0], [0, 0.6, 0]], fieldOfView: 56 },
    { until: keeper.WAKING.rises + 0.1, around: 'boss', from: [-0.86, 0.86, -2.38], to: [-0.65, 0.97, -1.94], look: [[0, 1.37, -0.47], [0, 1.44, -0.47]], fieldOfView: 44 },
    { until: Infinity, around: 'boss', from: [-1.94, 0.36, -3.78], to: [-1.66, 0.5, -5.04], look: [[0, 1.22, -0.36], [0, 1.51, -0.36]], fieldOfView: 56 },
  ],
  breaking: [
    { until: keeper.BREAKING.back - 0.05, around: 'boss', from: [2.16, 1.44, -3.96], to: [1.94, 1.3, -3.6], look: [[0, 1.3, -0.36], [0, 1.3, -0.36]], fieldOfView: 54 },
    { until: keeper.BREAKING.tolls[2], around: 'boss', from: [0.5, 0.58, -4.32], to: [0.29, 0.86, -3.24], look: [[0, 1.51, -0.36], [0, 1.8, -0.36]], fieldOfView: 52 },
    // Four numbers fall into the clouds.
    { until: keeper.BREAKING.burns - 0.1, around: 'boss', from: [9, 21, -29], to: [6, 18, -25], look: [[0, 1, 0], [0, 0.6, 0]], fieldOfView: 60 },
    { until: Infinity, around: 'boss', from: [-1.58, 0.36, -3.42], to: [-1.94, 0.5, -4.68], look: [[0, 1.66, -0.36], [0, 1.8, -0.36]], fieldOfView: 58 },
  ],
  dying: [
    { until: keeper.DYING.kneels + 0.5, around: 'boss', from: [2.66, 1.22, -3.02], to: [2.38, 1.08, -2.74], look: [[0, 1.44, -0.36], [0, 1.08, -0.36]], fieldOfView: 52 },
    { until: keeper.DYING.falls - 0.1, around: 'boss', from: [-1.22, 0.79, -2.74], to: [-0.79, 0.94, -2.09], look: [[0, 1.3, -0.43], [0, 1.3, -0.43]], fieldOfView: 46 },
    { until: keeper.DYING.gates, around: 'boss', from: [2.3, 1.22, -3.6], to: [2.74, 1.66, -4.5], look: [[0, 0.94, 0], [0, 0.43, 0]], fieldOfView: 54 },
    // Past what is left of it to the open gate.
    { until: Infinity, around: 'exit', from: [2.6, 3.6, 9], to: [2, 4, 8], look: [[0, 1.4, 0], [0, 2.6, -5]], fieldOfView: 52 },
  ],
};
const CROWN_SHOTS: Record<SceneName, Shot[]> = {
  waking: [
    // The baron takes off the hat to the crowd.
    { until: crown.WAKING.drops - 0.1, around: 'boss', from: [2.5, 1.5, -5.6], to: [1.6, 1.7, -4], look: [[0, 1.2, 0], [0, 1.35, 0]], fieldOfView: 44 },
    { until: crown.WAKING.rises, around: 'boss', from: [17, 9, -31], to: [15, 8, -29], look: [[0, 1, 0], [0, 0, 0]], fieldOfView: 54 },
    { until: crown.WAKING.lights - 0.25, around: 'boss', from: [-26, 3, -44], to: [-22, 5, -40], look: [[0, 3, 0], [0, 22, 0]], fieldOfView: 60 },
    { until: Infinity, around: 'boss', from: [13, 6, -34], to: [19, 8, -50], look: [[0, 23, 0], [0, 19, 0]], fieldOfView: 60 },
  ],
  breaking: [
    { until: 1.4, around: 'boss', from: [34, 14, -40], to: [28, 12, -36], look: [[0, 14, 0], [0, 12, 0]], fieldOfView: 54 },
    { until: crown.BREAKING.bursts + 0.7, around: 'boss', from: [-18, 15, -30], to: [-22, 17, -38], look: [[0, 16, 0], [0, 17, 0]], fieldOfView: 56 },
    { until: crown.BREAKING.pistons - 0.2, around: 'boss', from: [20, 31, -28], to: [23, 33, -33], look: [[0, 23, 0], [0, 25, 0]], fieldOfView: 54 },
    { until: Infinity, around: 'boss', from: [-28, 4, -50], to: [-34, 8, -58], look: [[0, 14, 0], [0, 17, 0]], fieldOfView: 60 },
  ],
  igniting: [
    { until: crown.IGNITING.kicks[0] - 0.25, around: 'boss', from: [28, 12, -36], to: [23, 12, -32], look: [[0, 17, 0], [0, 16, 0]], fieldOfView: 56 },
    // Two kicks against the hatch from inside.
    { until: crown.IGNITING.opens - 0.1, around: 'boss', from: [6, 21, -19], to: [4.6, 21, -16.5], look: [[0, 20, -3], [0, 20, -3]], fieldOfView: 46 },
    { until: crown.IGNITING.floods - 0.1, around: 'boss', from: [-10, 15, -26], to: [-16, 13, -36], look: [[0, 18, 0], [0, 18, 0]], fieldOfView: 56 },
    { until: crown.IGNITING.roars - 0.3, around: 'boss', from: [48, 40, -86], to: [42, 36, -78], look: [[0, 3, 10], [0, 5, 10]], fieldOfView: 66 },
    { until: Infinity, around: 'boss', from: [12, 5, -34], to: [17, 7, -46], look: [[0, 21, 0], [0, 18, 0]], fieldOfView: 60 },
  ],
  dying: [
    // It falls on one knee.
    { until: FINISH.draws, around: 'boss', from: [-19, 7, -44], to: [-15, 6, -37], look: [[0, 17, 0], [0, 12, 0]], fieldOfView: 56 },
    // The light in the eyes of the Eva comes on, and its katana goes up.
    { until: FINISH.dashes - 0.02, around: 'player', from: [-9, 14, -27], to: [-5, 18, -17], look: [[1, 21, 0], [0.4, 21.5, 0]], fieldOfView: 50 },
    // Beside it in its dash.
    { until: FINISH.pierces - 0.02, around: 'player', from: [25, 7, 6], to: [23, 8, -6], look: [[0, 13, -7], [0, 14, -9]], fieldOfView: 64 },
    // The blade comes out of the back.
    { until: crown.DYING.looksDown - 0.15, around: 'boss', from: [17, 19, 21], to: [14, 18, 18], look: [[0, 16, 0], [0, 16, 0]], fieldOfView: 54 },
    { until: FINISH.pulls - 0.05, around: 'driver', from: [2.4, 1.1, -5.6], to: [1, 1.1, -3.1], look: [[0, 0.9, 0], [0, 1.45, 0]], fieldOfView: 46 },
    { until: crown.DYING.chimneys[0] - 0.1, around: 'boss', from: [42, 12, -34], to: [44, 13, -46], look: [[0, 14, -16], [0, 14, -30]], fieldOfView: 62 },
    // The Eva does not look back.
    { until: crown.DYING.explodes + 2.5, around: 'boss', from: [24, 6, -76], to: [28, 7, -84], look: [[1, 16, -22], [1, 19, -16]], fieldOfView: 58 },
    // The baron, high above the stands.
    { until: crown.DYING.hatFalls + 0.4, around: 'driver', from: [1.8, 2, -5], to: [0.9, 1.5, -3.2], look: [[0, 1.1, 0], [0, 1.3, 0]], fieldOfView: 50 },
    // The top hat comes down.
    { until: FINISH.raises - 0.05, around: 'boss', from: [8.2, 1.7, -12.5], to: [7.4, 1.3, -14], look: [[4, 6, -24], [4.6, 2.4, -21]], fieldOfView: 56 },
    { until: crown.DYING.gates - 0.05, around: 'player', from: [-15, 3, -22], to: [-12, 5, -27], look: [[0, 17, 0], [0, 21, 0]], fieldOfView: 66 },
    // Over its shoulder to the open gate.
    { until: Infinity, around: 'player', from: [11, 25, 21], to: [8, 25, 16], look: [[0, 14, -30], [0, 10, -60]], fieldOfView: 60 },
  ],
};
const SHOTS: Record<Boss['kind'], Partial<Record<SceneName, Shot[]>>> = { colossus: COLOSSUS_SHOTS, hourkeeper: HOURKEEPER_SHOTS, crownEngine: CROWN_SHOTS };
/** At the end it flies back to the player. */
const WAY_BACK_SECONDS = 0.7;
/** If something is in the way, the camera tries it from another side. In degrees. */
const SIDES = [0, 25, -25, 50, -50, 80, -80, 120, -120, 180].map(MathUtils.degToRad);
const WALL_GAP = 0.4;
const UP = new Vector3(0, 1, 0);

/** Films the cut scenes of a boss, from wherever nothing is in the way. */
export class SceneCamera {
  private shot: Shot | null = null;
  private turn = 0;

  constructor(private readonly physics: PhysicsWorld) {}

  /** `exit` is the way out of the arena, if there is one. */
  film(scene: BossScene, boss: Pick<Boss, 'kind' | 'facing' | 'driver'>, bossAt: Vector3, playerFeet: Vector3, exit: Vector3 | null): CameraPlace {
    const shots = SHOTS[boss.kind][scene.name] ?? [];
    const index = shots.findIndex(({ until }) => scene.age < until);
    const shot = shots[index];
    const began = index > 0 ? shots[index - 1].until : 0;
    const share = MathUtils.clamp((scene.age - began) / (Math.min(shot.until, scene.length) - began), 0, 1);

    const origin = shot.around === 'player' ? playerFeet : shot.around === 'driver' ? (boss.driver?.position ?? bossAt) : bossAt;
    const ahead = {
      boss: () => boss.facing,
      player: () => bossAt.clone().sub(playerFeet),
      driver: () => boss.driver?.facing ?? boss.facing,
      exit: () => exit?.clone().sub(bossAt) ?? boss.facing,
    }[shot.around]();
    const heading = Math.atan2(-ahead.x, -ahead.z);
    const place = (from: Triple, to: Triple, at: number, turn: number) =>
      new Vector3(...from).lerp(new Vector3(...to), at).applyAxisAngle(UP, heading + turn).add(origin);
    const look = (at: number, turn: number) => place(...shot.look, at, turn);
    if (this.shot !== shot) {
      this.shot = shot;
      const freedom = (turn: number) => Math.min(...[0, 1].map((at) => this.freeShare(look(at, turn), place(shot.from, shot.to, at, turn))));
      // The first of the freest ones.
      this.turn = SIDES.reduce((best, turn) => (freedom(turn) > freedom(best) + 0.01 ? turn : best));
    }

    const target = look(share, this.turn);
    const wanted = place(shot.from, shot.to, share, this.turn);
    const position = target.clone().lerp(wanted, this.freeShare(target, wanted));
    return {
      position,
      rotation: new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(position, target, UP)),
      fieldOfView: shot.fieldOfView,
      back: MathUtils.smootherstep(scene.age, scene.length - WAY_BACK_SECONDS, scene.length),
    };
  }

  /** Call when no scene goes on. */
  rest(): void {
    this.shot = null;
  }

  /** How much of the way from a point to the camera is free, from 0 to 1. */
  private freeShare(from: Vector3, to: Vector3): number {
    const way = to.clone().sub(from);
    const distance = way.length();
    const hit = this.physics.raycast(from, way.normalize(), distance + WALL_GAP);
    return hit ? MathUtils.clamp((hit.distance - WALL_GAP) / distance, 0.1, 1) : 1;
  }
}
