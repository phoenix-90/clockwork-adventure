import { Group } from 'three';
import { OwlParts } from '../player/MachineParts';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import { Sparks } from '../render/Sparks';
import type { ClockworkOwl } from './ClockworkOwl';
import type { CombatEvent } from './events';

const SPARK = '#ffd27a';

/** Draws the clockwork owl while it flies. On your shoulder it is a part of the armor. */
export class OwlView {
  readonly group = new Group();
  private readonly bird = new Group();
  private readonly parts: OwlParts;
  private readonly sparks = new Sparks({ size: 0.05, lifetime: 0.4, gravity: 7 }, 90);

  constructor(
    private readonly owl: ClockworkOwl,
    library: ModelLibrary,
    model: string,
  ) {
    const bird = findPart(library.create(model), 'owl_bird', model);
    bird.position.set(0, 0, 0);
    this.bird.add(bird);
    this.parts = new OwlParts(bird);
    this.group.add(this.bird, this.sparks.mesh);
  }

  update(events: readonly CombatEvent[], blend: number, seconds: number): void {
    const { owl, bird } = this;
    for (const event of events) if (event.type === 'owlPecks') this.sparks.burst(event.point, SPARK, 10, 4);
    this.sparks.update(seconds);
    bird.visible = owl.away;
    if (!owl.away) return;
    const place = owl.drawPosition(blend);
    // It leans into the way that it flies.
    const speed = seconds > 0 ? Math.min(1, place.distanceTo(bird.position) / seconds / 12) : 0;
    bird.position.copy(place);
    bird.rotation.set(-0.7 * speed, owl.yaw, 0, 'YXZ');
    this.parts.fly(seconds, owl.peckAge);
  }

}
