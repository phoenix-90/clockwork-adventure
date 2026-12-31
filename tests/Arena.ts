import { readFileSync } from 'node:fs';
import { Quaternion, Vector3 } from 'three';
import type { ArsenalTuning } from '../src/combat/Arsenal';
import { Combat } from '../src/combat/Combat';
import { NO_BUTTONS, type Mover, type WeaponButtons } from '../src/combat/Weapon';
import { STEP_SECONDS } from '../src/core/GameLoop';
import { Enemies, type EnemiesTuning } from '../src/enemies/Enemies';
import { Dial } from '../src/obstacles/Dial';
import { PhysicsWorld, type CharacterBody } from '../src/physics/PhysicsWorld';
import type { DialData, EnemyPlacement, LavaData, SafeZoneData } from '../src/world/roomData';
import { SafeZones } from '../src/world/SafeZones';

const readAsset = <T>(path: string) => JSON.parse(readFileSync(`assets/${path}`, 'utf8')) as T;
export const arsenal = readAsset<ArsenalTuning>('data/weapons.json');
export const enemiesTuning = readAsset<EnemiesTuning>('data/enemies.json');
export const DANGER_HEIGHT = -6;
export const PLAYER_WIDTH = 0.7;
/** The middle of a player who stands at the origin. */
export const CHEST = new Vector3(0, 1.17, 0);

/** A room for tests, with enemies and a player who only stands around. */
/** Stands on the floor and notes how a weapon wants to move them. */
export class StandingMover implements Mover {
  readonly velocity = new Vector3();
  grounded = true;

  launch(velocity: Vector3): void {
    this.velocity.copy(velocity);
    this.grounded = velocity.y <= 0;
  }
}

export class Arena {
  combat!: Combat;
  enemies!: Enemies;
  dials: Dial[] = [];
  damageTaken = 0;
  mover = new StandingMover();
  /** What the player looks at. Straight ahead if this is null. */
  lookAt: (() => Vector3) | null = null;

  private constructor(
    readonly physics: PhysicsWorld,
    private readonly body: CharacterBody,
  ) {}

  static async create(): Promise<Arena> {
    const physics = await PhysicsWorld.create();
    const shape = { height: 1.8, radius: PLAYER_WIDTH / 2, stepHeight: 0.4, maxSlopeDegrees: 50 };
    return new Arena(physics, physics.addCharacter(shape));
  }

  addBox(x: number, bottom: number, z: number, size: [number, number, number]): void {
    const center = new Vector3(x, bottom + size[1] / 2, z);
    this.physics.addBox(center, new Vector3(...size), new Quaternion());
  }

  /** Call after adding all boxes. */
  setUp(
    placements: EnemyPlacement[],
    changes: Partial<EnemiesTuning> = {},
    lava: LavaData[] = [],
    safeZones: SafeZoneData[] = [],
    dials: DialData[] = [],
  ): void {
    this.physics.step();
    this.combat = new Combat(this.physics, arsenal, {}, [], new SafeZones(safeZones));
    const tuning = { ...enemiesTuning, ...changes };
    const room = { enemies: placements, enemiesReturn: true, lava, killHeight: DANGER_HEIGHT };
    for (const dial of this.dials) {
      dial.drop([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
      dial.hurry();
    }
    this.dials = dials.map((dial) => new Dial(dial, this.combat.battlefield));
    if (dials.length > 0) this.physics.step();
    this.enemies = new Enemies(this.combat, tuning, room, PLAYER_WIDTH, undefined, this.dials);
    this.damageTaken = 0;
    this.mover = new StandingMover();
    this.combat.battlefield.player = {
      position: this.body.position,
      takeHit: (damage) => (this.damageTaken += damage),
    };
  }

  /** Lets time pass with the player standing at a point, until `watch` returns true. */
  wait(
    seconds: number,
    player = new Vector3(),
    watch?: () => boolean | void,
    buttons: WeaponButtons = NO_BUTTONS,
  ): void {
    this.body.teleport(player);
    const chest = player.clone().add(CHEST);
    const aim = { origin: chest.clone(), direction: new Vector3(0, 0, -1) };
    for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
      if (this.lookAt) aim.direction = this.lookAt().sub(chest).normalize();
      for (const dial of this.dials) dial.step(STEP_SECONDS);
      this.enemies.step(STEP_SECONDS, { chest, velocity: new Vector3(), ahead: aim.direction });
      const you = { body: this.body, eyes: chest.clone(), aim, mover: this.mover };
      this.combat.step(STEP_SECONDS, buttons, you, player);
      if (watch?.()) return;
    }
  }
}
