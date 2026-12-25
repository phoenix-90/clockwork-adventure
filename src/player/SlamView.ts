import { AdditiveBlending, DoubleSide, Group, Mesh, MeshBasicMaterial, RingGeometry, Vector3 } from 'three';
import type { CombatEvent } from '../combat/events';
import { Sparks, type SparkStyle } from '../render/Sparks';

const RING_COLOR = '#ffc987';
const RING_SECONDS = 0.35;
/** Keeps the ring out of the floor. */
const RING_HEIGHT = 0.06;
const DUST: SparkStyle = { size: 0.16, lifetime: 0.55, gravity: 3 };
const DUST_COLORS = ['#cdb999', '#a8957a'];
const DUST_PUFFS = 18;
const DUST_DISTANCE = 0.9;

/** A ring that races over the floor and a circle of dust, where you slam into the floor. */
export class SlamView {
  readonly group = new Group();
  private readonly ring = new Mesh(
    new RingGeometry(0.78, 1, 40).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({
      color: RING_COLOR,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  private readonly dust = new Sparks(DUST, 120);
  private age = Infinity;
  /** How far the latest slam reaches. */
  private radius = 1;

  constructor() {
    this.group.add(this.ring, this.dust.mesh);
    this.ring.visible = false;
  }

  update(seconds: number, events: readonly CombatEvent[]): void {
    this.age += seconds;
    for (const event of events) {
      if (event.type === 'groundSlam' || event.type === 'rocketLands') this.start(event.point, event.radius);
    }
    this.dust.update(seconds);
    const share = this.age / RING_SECONDS;
    this.ring.visible = share < 1;
    if (!this.ring.visible) return;
    // Fast at first, like a real shock.
    this.ring.scale.setScalar(this.radius * (0.15 + 0.85 * (1 - (1 - share) ** 2)));
    this.ring.material.opacity = 0.8 * (1 - share);
  }

  private start(feet: Vector3, radius: number): void {
    this.age = 0;
    this.radius = radius;
    this.ring.position.copy(feet).y += RING_HEIGHT;
    for (let i = 0; i < DUST_PUFFS; i++) {
      const angle = (i / DUST_PUFFS) * Math.PI * 2;
      const place = new Vector3(Math.cos(angle), 0.1, Math.sin(angle)).multiplyScalar(DUST_DISTANCE);
      this.dust.burst(place.add(feet), DUST_COLORS[i % DUST_COLORS.length], 3, 3.2);
    }
  }
}
