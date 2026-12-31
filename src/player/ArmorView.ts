import { Group, Vector3 } from 'three';
import type { CombatEvent } from '../combat/events';
import { Puffs } from '../render/Puffs';
import { Sparks, type SparkStyle } from '../render/Sparks';
import type { ArmorParts } from './ArmorParts';

const PUFF: SparkStyle = { size: 0.15, lifetime: 0.55, gravity: -1 };
const STEAM_COLORS = ['#f2ece0', '#cfd6da'];
const SHADOWS = ['#2a1740', '#4a2c70'];
const HEART = '#ff5a5a';
const BRASS = '#ffd27a';
const SILVER = '#dcefff';
const EMBER = '#ff9a4a';
const DUST = '#a8957a';
/** Cubes for each foot when you jump off the air, and for each metre of a dash. */
const JUMP_PUFFS = 16;
const TRAIL_PER_METRE = 3;

/** What your armor is doing now. */
export interface ArmorAtWork {
  dashing: boolean;
  gliding: boolean;
  beltCharged: boolean;
  heartReady: boolean;
  mirrorsReady: boolean;
  watch: 'rest' | 'running' | 'winding';
  /** The place of your combo rank, from 0 to 1. The pressure engine shows it. */
  pressure: number;
  owlAway: boolean;
  /** How fast you slide, in m/s. 0 if you do not. */
  slide: number;
  /** Over the floor, in m/s. */
  speed: number;
}

/** The steam of the boots and the legs, the wings, and the coil of the belt. */
export class ArmorView {
  readonly group = new Group();
  private readonly steam = new Sparks(PUFF, 220);
  private readonly shadows = new Puffs(60, 'smoke');
  private readonly sparks = new Sparks({ size: 0.06, lifetime: 0.6, gravity: 6 }, 120);
  /** Where the trail was at the last picture, for each leg. Null while you do not dash. */
  private trail: Vector3[] | null = null;

  constructor(private readonly armor: ArmorParts) {
    this.group.add(this.steam.mesh, this.shadows.mesh, this.sparks.mesh);
  }

  /** Shadows around you when the cloak closes or opens, and sparks from the heart and the shoulders. */
  private show(event: CombatEvent): void {
    if (event.type === 'cloakCloses' || event.type === 'cloakOpens') {
      SHADOWS.forEach((color) => this.shadows.burst(event.point, color, 9, 5, 0.32, 0.55));
    } else if (event.type === 'heartBeats') {
      this.sparks.burst(event.point, HEART, 60, 7);
    } else if (event.type === 'ramHits') {
      this.sparks.burst(event.point, BRASS, 24, 6);
    } else if (event.type === 'mirrorsFlash') {
      this.sparks.burst(event.point, SILVER, 40, 8);
    } else if (event.type === 'watchStarts') {
      this.sparks.burst(event.point, BRASS, 50, 9);
    } else if (event.type === 'anvilLands') {
      const { point, strength } = event;
      this.sparks.burst(point.clone().setY(point.y + 0.15), EMBER, Math.round(20 + 70 * strength), 5 + 8 * strength);
      this.shadows.burst(point.clone().setY(point.y + 0.3), DUST, Math.round(6 + 16 * strength), 5 + 9 * strength, 0.7 + 0.5 * strength, 0.7);
    } else if (event.type === 'pressureRises') {
      STEAM_COLORS.forEach((color) => this.steam.burst(event.point.clone().setY(event.point.y + 0.35), color, Math.round(6 + 14 * event.height), 2.5));
    }
  }

  /** Call after the player was drawn. */
  update(seconds: number, events: readonly CombatEvent[], { dashing, gliding, beltCharged, heartReady, mirrorsReady, watch, pressure, owlAway, slide, speed }: ArmorAtWork): void {
    this.armor.moveWings(seconds, gliding);
    this.armor.beltCharged = beltCharged;
    this.armor.heartReady = heartReady;
    this.armor.mirrorsReady = mirrorsReady;
    this.armor.runWatch(seconds, watch);
    this.armor.runEngine(seconds, pressure);
    this.armor.seatOwl(seconds, owlAway);
    this.armor.rollSkates(seconds, slide);
    this.armor.swingCloak(seconds, speed);
    for (const event of events) this.show(event);
    if (events.some(({ type }) => type === 'doubleJumps')) {
      this.armor.vents('boots').forEach((vent, i) => this.steam.burst(vent, STEAM_COLORS[i], JUMP_PUFFS, 3));
    }
    const vents = dashing ? this.armor.vents('legs') : null;
    if (vents && this.trail) this.drawTrail(this.trail, vents);
    this.trail = vents;
    this.steam.update(seconds);
    this.shadows.update(seconds);
    this.sparks.update(seconds);
  }

  /** Evenly spread, however far you get between two pictures. */
  private drawTrail(from: readonly Vector3[], to: readonly Vector3[]): void {
    from.forEach((start, leg) => {
      const count = Math.ceil(start.distanceTo(to[leg]) * TRAIL_PER_METRE);
      for (let i = 0; i < count; i++) {
        this.steam.burst(start.clone().lerp(to[leg], i / count), STEAM_COLORS[i % STEAM_COLORS.length], 1, 0.7);
      }
    });
  }
}
