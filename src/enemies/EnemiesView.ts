import type { Quaternion, Scene } from 'three';
import { makeGlow } from '../render/glow';
import type { ModelLibrary } from '../render/ModelLibrary';
import { HOT_CLOUD, Sparks, STEAM } from '../render/Sparks';
import { DroneView } from './DroneView';
import type { Enemies } from './Enemies';
import type { FireColors } from './FireBlob';
import { FireBlobView } from './FireBlobView';
import { LavaBitsView } from './LavaBitsView';
import { SpiderView } from './SpiderView';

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

/** Draws all enemies, and the steam and pieces that come out of them. */
export class EnemiesView {
  private readonly sparks = new Sparks();
  private readonly steam = new Sparks(STEAM);
  private readonly hotCloud = new Sparks(HOT_CLOUD);
  private readonly views: (SpiderView | DroneView)[];
  private readonly fireBlobs: FireBlobView[];
  private readonly lavaBits: LavaBitsView;

  constructor(enemies: Enemies, library: ModelLibrary, fire: FireColors, scene: Scene) {
    this.views = [
      ...enemies.spiders.map((spider) => new SpiderView(spider, library)),
      ...enemies.drones.map((drone) => new DroneView(drone, library)),
    ];
    const pieces = [this.sparks, this.steam, this.hotCloud].map(({ mesh }) => mesh);
    this.fireBlobs = enemies.fireBlobs.map((blob) => new FireBlobView(blob, fire));
    this.lavaBits = new LavaBitsView(enemies.lavaBits, fire);
    scene.add(makeGlow(this.lavaBits.mesh), ...this.fireBlobs.map(({ group }) => makeGlow(group)));
    scene.add(...pieces, ...this.views.flatMap(({ parts }) => parts));
  }

  update(blend: number, seconds: number, cameraRotation: Quaternion): void {
    const { sparks, steam, hotCloud } = this;
    const picture = { blend, seconds, cameraRotation, sparks, steam, hotCloud };
    for (const view of this.views) view.update(picture);
    for (const blob of this.fireBlobs) blob.update(blend, seconds);
    this.lavaBits.update(blend);
    for (const pieces of [sparks, steam, hotCloud]) pieces.update(seconds);
  }
}
