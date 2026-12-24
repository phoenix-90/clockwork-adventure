import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';
import { Enemy, type EnemyTuning, type Prey } from './Enemy';
import { SurfaceCrawler } from './SurfaceCrawler';

export interface SpiderTuning extends EnemyTuning {
  speed: number;
  /** Speed and distance of its walks around its home when nobody is near. */
  wanderSpeed: number;
  wanderRadius: number;
  biteDamage: number;
  /** From the middle of its body to the middle of yours. */
  biteReach: number;
  /** It rears up for this long before biting. This is your chance to dodge. */
  biteWindup: number;
  /** Seconds after a bite before it moves again. */
  biteRecovery: number;
  /** Speed at which a bite throws you back. */
  bitePush: number;
}

export type SpiderMood = 'walking' | 'rearing' | 'recovering';

const BODY_HEIGHT = 0.6;
/** Starts a bite a bit before you are at the very end of its reach. */
const BITE_START_SHARE = 0.85;
/** How quickly the body follows its feet around corners. Higher is quicker. */
const BODY_FOLLOW_SPEED = 12;
const METRES_PER_CLANK = 1.1;
const WANDER_SECONDS = 4;

/** A heavy spider of brass and steam. It climbs over anything to come and bite you. */
export class Spider extends Enemy {
  mood: SpiderMood = 'walking';
  /** Metres walked, for moving the legs. */
  walked = 0;

  private readonly crawler: SurfaceCrawler;
  private readonly wanderTarget = new Vector3();
  private moodAge = 0;
  private wanderAge = 0;

  constructor(
    home: Vector3,
    override readonly tuning: SpiderTuning,
    battlefield: Battlefield,
    dangerHeight: number,
  ) {
    super(home, tuning, battlefield);
    this.crawler = new SurfaceCrawler(battlefield.physics, dangerHeight);
    this.reset();
  }

  get middle(): Vector3 {
    return this.position.clone().addScaledVector(this.up, BODY_HEIGHT);
  }

  /** Points away from the floor or wall it is on. */
  get up(): Vector3 {
    return new Vector3(0, 1, 0).applyQuaternion(this.rotation);
  }

  /** From 0 to 1 while it rears up to bite. */
  get rearing(): number {
    return this.mood === 'rearing' ? Math.min(1, this.moodAge / this.tuning.biteWindup) : 0;
  }

  protected act(dt: number, prey: Prey): void {
    this.moodAge += dt;
    if (this.mood === 'rearing') this.rearUp(prey);
    else if (this.mood === 'recovering') this.recover();
    else if (this.hunting) this.hunt(dt, prey);
    else this.wander(dt);
    this.followFeet(1 - Math.exp(-BODY_FOLLOW_SPEED * dt));
  }

  protected goHome(): void {
    this.crawler.place(this.home);
    this.wanderTarget.copy(this.crawler.position);
    this.setMood('walking');
    this.followFeet(1);
  }

  /** Far too heavy to be pushed around. */
  protected knockBack(): void {}

  private hunt(dt: number, { chest }: Prey): void {
    const inReach = this.middle.distanceTo(chest) < this.tuning.biteReach * BITE_START_SHARE;
    if (inReach && this.canSee(chest)) {
      this.setMood('rearing');
      this.battlefield.events.emit({ type: 'spiderRears', point: this.middle });
      return;
    }
    this.walk(chest, this.tuning.speed * dt);
  }

  private rearUp({ chest }: Prey): void {
    this.crawler.face(chest);
    if (this.moodAge < this.tuning.biteWindup) return;
    this.setMood('recovering');
    this.battlefield.events.emit({ type: 'spiderBites', point: this.middle });

    const toPrey = chest.clone().sub(this.middle);
    if (toPrey.length() > this.tuning.biteReach || !this.canSee(chest)) return;
    const push = toPrey.setY(0).normalize().setY(0.35).multiplyScalar(this.tuning.bitePush);
    this.battlefield.hurtPlayer(this.tuning.biteDamage, push, chest);
  }

  private recover(): void {
    if (this.moodAge >= this.tuning.biteRecovery) this.setMood('walking');
  }

  private wander(dt: number): void {
    this.wanderAge += dt;
    if (this.wanderAge > WANDER_SECONDS) {
      this.wanderAge = 0;
      const offset = new Vector3().randomDirection().setY(0);
      this.wanderTarget.copy(this.home).addScaledVector(offset, this.tuning.wanderRadius);
    }
    const flatDistance = this.wanderTarget.clone().sub(this.crawler.position).setY(0).length();
    const onGround = this.crawler.up.y > 0.9;
    if (flatDistance > 0.5 || !onGround) this.walk(this.wanderTarget, this.tuning.wanderSpeed * dt);
  }

  private walk(target: Vector3, distance: number): void {
    if (!this.crawler.moveTowards(target, distance)) return;
    const clanksBefore = Math.floor(this.walked / METRES_PER_CLANK);
    this.walked += distance;
    if (Math.floor(this.walked / METRES_PER_CLANK) > clanksBefore) {
      this.battlefield.events.emit({ type: 'spiderSteps', point: this.middle });
    }
  }

  private setMood(mood: SpiderMood): void {
    this.mood = mood;
    this.moodAge = 0;
  }

  /** The feet jump from floor to wall in one step. The body follows smoothly. */
  private followFeet(share: number): void {
    const { position, up, heading } = this.crawler;
    const back = heading.clone().negate();
    const right = new Vector3().crossVectors(up, back);
    const wanted = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, up, back));
    this.position.lerp(position, share);
    this.rotation.slerp(wanted, share);
  }
}
