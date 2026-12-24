import type { Quaternion, Scene } from 'three';
import type { ModelLibrary } from '../render/ModelLibrary';
import { Sparks, STEAM } from '../render/Sparks';
import { DroneView } from './DroneView';
import type { Enemies } from './Enemies';
import { SpiderView } from './SpiderView';

export interface EnemyPicture {
  blend: number;
  /** Seconds since the last picture. 0 while nothing moves. */
  seconds: number;
  cameraRotation: Quaternion;
  sparks: Sparks;
  steam: Sparks;
}

/** Draws all enemies, and the steam and pieces that come out of them. */
export class EnemiesView {
  private readonly sparks = new Sparks();
  private readonly steam = new Sparks(STEAM);
  private readonly views: (SpiderView | DroneView)[];

  constructor(enemies: Enemies, library: ModelLibrary, scene: Scene) {
    this.views = [
      ...enemies.spiders.map((spider) => new SpiderView(spider, library)),
      ...enemies.drones.map((drone) => new DroneView(drone, library)),
    ];
    scene.add(this.sparks.mesh, this.steam.mesh, ...this.views.flatMap(({ parts }) => parts));
  }

  update(blend: number, seconds: number, cameraRotation: Quaternion): void {
    const { sparks, steam } = this;
    for (const view of this.views) view.update({ blend, seconds, cameraRotation, sparks, steam });
    sparks.update(seconds);
    steam.update(seconds);
  }
}
