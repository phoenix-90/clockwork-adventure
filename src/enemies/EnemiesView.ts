import { Group, MathUtils, Vector3, type PerspectiveCamera, type Quaternion, type Scene } from 'three';
import { makeGlow } from '../render/glow';
import { Lightning } from '../render/Lightning';
import type { ModelLibrary } from '../render/ModelLibrary';
import { HOT_CLOUD, Sparks, STEAM } from '../render/Sparks';
import { BalloonMineView } from './BalloonMineView';
import { ColossusView } from './ColossusView';
import { CrownEngineView } from './CrownEngineView';
import { DiverView } from './DiverView';
import { DroneView } from './DroneView';
import type { Enemies } from './Enemies';
import type { FireColors } from './FireBlob';
import { FireBlobView } from './FireBlobView';
import { GullView } from './GullView';
import { HarpoonerView } from './HarpoonerView';
import { HourkeeperView } from './HourkeeperView';
import { InspectorView } from './InspectorView';
import { LavaBitsView } from './LavaBitsView';
import { MouseView } from './MouseView';
import { NinjaView } from './NinjaView';
import { NotesView } from './NotesView';
import { SamuraiView } from './SamuraiView';
import { SpiderView } from './SpiderView';
import { SuitcaseView } from './SuitcaseView';
import { TallClockView } from './TallClockView';

export interface EnemyPicture {
  blend: number;
  /** Seconds since the last picture. 0 while nothing moves. */
  seconds: number;
  cameraRotation: Quaternion;
  sparks: Sparks;
  steam: Sparks;
  /** Steam that hurts. */
  hotCloud: Sparks;
}

/** Hot steam puffs out of those who hurry, this many times a second. */
const HURRY_COLORS = ['#ff5a36', '#f4e6d0'];
const HURRY_PUFFS = 26;

/** Lightning that runs over an enemy while a shock holds it. */
const SHOCK_COLOR = '#7fd8ff';
const SHOCK_ARCS = 4;
const SHOCK_ARC = { pieces: 5, jag: 0.16, thickness: 0.03 };

/** An enemy is drawn until all of it is this many metres deep in the fog. */
const DEEP_IN_FOG = 10;

/** Draws all enemies, and the steam and pieces that come out of them. */
export class EnemiesView {
  private readonly sparks = new Sparks();
  private readonly steam = new Sparks(STEAM);
  private readonly hotCloud = new Sparks(HOT_CLOUD);
  private readonly views: (SpiderView | DroneView | BalloonMineView | HarpoonerView | SamuraiView | NinjaView | DiverView | GullView | TallClockView | MouseView | InspectorView | SuitcaseView | ColossusView | HourkeeperView | CrownEngineView)[];
  /** One for each of the views, in the same order. Hiding it hides the whole enemy, no matter what the view shows. */
  private readonly groups: Group[];
  private readonly fireBlobs: FireBlobView[];
  private readonly lavaBits: LavaBitsView;
  private readonly shocks = new Lightning(SHOCK_COLOR, 200);
  private time = 0;

  private readonly notes = new NotesView();

  constructor(private readonly enemies: Enemies, library: ModelLibrary, fire: FireColors, scene: Scene) {
    this.views = [
      ...enemies.spiders.map((spider) => new SpiderView(spider, library)),
      ...enemies.drones.map((drone) => new DroneView(drone, library)),
      ...enemies.balloonMines.map((mine) => new BalloonMineView(mine, library)),
      ...enemies.harpooners.map((harpooner) => new HarpoonerView(harpooner, library)),
      ...enemies.samurai.map((samurai) => new SamuraiView(samurai, library)),
      ...enemies.ninjas.map((ninja) => new NinjaView(ninja, library)),
      ...enemies.divers.map((diver) => new DiverView(diver, library)),
      ...enemies.gulls.map((gull) => new GullView(gull, library)),
      ...enemies.tallClocks.map((clock) => new TallClockView(clock, library)),
      ...enemies.mice.map((mouse) => new MouseView(mouse, library)),
      ...enemies.inspectors.map((inspector) => new InspectorView(inspector, library)),
      ...enemies.suitcases.map((suitcase) => new SuitcaseView(suitcase, library)),
      ...enemies.colossi.map((colossus) => new ColossusView(colossus, library)),
      ...enemies.hourkeepers.map((hourkeeper) => new HourkeeperView(hourkeeper, library)),
      ...enemies.crownEngines.map((boss) => new CrownEngineView(boss, library)),
    ];
    this.groups = this.views.map(({ parts }) => new Group().add(...parts));
    const pieces = [this.sparks, this.steam, this.hotCloud].map(({ mesh }) => mesh);
    this.fireBlobs = enemies.fireBlobs.map((blob) => new FireBlobView(blob, fire));
    this.lavaBits = new LavaBitsView(enemies.lavaBits, fire);
    scene.add(makeGlow(this.lavaBits.mesh), ...this.fireBlobs.map(({ group }) => makeGlow(group)));
    scene.add(this.shocks.mesh, this.notes.mesh, ...pieces, ...this.groups);
  }

  /** `sight` is where the fog hides everything. */
  update(blend: number, seconds: number, { position: eyes, quaternion: cameraRotation }: PerspectiveCamera, sight: number): void {
    const { sparks, steam, hotCloud } = this;
    const picture = { blend, seconds, cameraRotation, sparks, steam, hotCloud };
    const { pace, bosses, machines } = this.enemies;
    // The bosses are the last ones.
    const others = this.views.length - bosses.length;
    this.views.forEach((view, i) => view.update({ ...picture, seconds: seconds * (i < others ? pace.others : pace.bosses) }));
    // Those who are out of sight would cost as much time as the ones near you. The machines are in the order of the views.
    this.groups.forEach((group, i) => {
      group.visible = i >= others || machines[i].position.distanceTo(eyes) < sight + DEEP_IN_FOG;
    });
    for (const blob of this.fireBlobs) blob.update(blend, seconds);
    this.lavaBits.update(blend);
    this.drawShocks(blend, seconds);
    this.drawHurry(blend, seconds);
    for (const pieces of [sparks, steam, hotCloud]) pieces.update(seconds);
    this.notes.update(this.enemies.machines, blend, seconds, cameraRotation);
  }

  private drawHurry(blend: number, seconds: number): void {
    for (const enemy of this.enemies.machines) {
      if (!enemy.hurried || Math.random() > HURRY_PUFFS * seconds) continue;
      const [width, height, depth] = enemy.tuning.hitBox;
      const place = new Vector3((Math.random() - 0.5) * width, (Math.random() * 0.6 - 0.1) * height, (Math.random() - 0.5) * depth);
      const color = HURRY_COLORS[Math.floor(Math.random() * HURRY_COLORS.length)];
      this.steam.burst(place.add(enemy.middle).add(enemy.drawPosition(blend)).sub(enemy.position), color, 1, 1);
    }
  }

  private drawShocks(blend: number, seconds: number): void {
    const { shocks } = this;
    this.time += seconds;
    shocks.begin(this.time);
    for (const enemy of this.enemies.machines) {
      if (!enemy.shocked) continue;
      const middle = enemy.middle.add(enemy.drawPosition(blend)).sub(enemy.position);
      const [width, height, depth] = enemy.tuning.hitBox;
      for (let i = 0; i < SHOCK_ARCS; i++) {
        // Each arc climbs around the body.
        const place = (share: number) => {
          const angle = this.time * 5 + (i / SHOCK_ARCS + share * 0.4) * 2 * Math.PI;
          const up = MathUtils.euclideanModulo(this.time * 1.4 + i * 0.37, 1) - 0.5 + (share - 0.5) * 0.5;
          return new Vector3(Math.cos(angle) * width * 0.55, up * height, Math.sin(angle) * depth * 0.55).add(middle);
        };
        shocks.add(place(0), place(1), SHOCK_ARC);
      }
    }
    shocks.end();
  }
}
