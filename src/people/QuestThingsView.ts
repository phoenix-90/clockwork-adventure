import { AdditiveBlending, BoxGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, MathUtils, Mesh, MeshBasicMaterial, OctahedronGeometry, PlaneGeometry, type BufferGeometry, type Material } from 'three';
import { makeGlow } from '../render/glow';
import type { MaterialLibrary } from '../world/MaterialLibrary';
import { toVector, type QuestThingData, type QuestThingKind } from '../world/roomData';
import { cogShape, cylinderShape } from '../world/shapes';
import type { People } from './People';

/** The light that shows you from afar where something is. Its height in metres, and its colour. */
const BEAMS: Record<QuestThingKind, { height: number; color: string }> = {
  page: { height: 60, color: '#ffe7a8' },
  fire: { height: 45, color: '#ffb35c' },
  stone: { height: 40, color: '#ffe05c' },
  heart: { height: 60, color: '#ff9a4c' },
  crate: { height: 34, color: '#9ae8ff' },
  seed: { height: 16, color: '#a8ffd8' },
};
const BEAM_RADIUS = 0.8;
const BEAM_STRENGTH = 0.28;
/** Flames of a fire: [x, z, height, width]. */
const FLAMES = [[0, 0, 4.4, 1.3], [0.9, 0.3, 3, 0.8], [-0.8, 0.5, 2.7, 0.8], [0.1, -0.9, 3.2, 0.9], [-0.4, -0.5, 3.6, 0.8]] as const;

interface Shown {
  thing: QuestThingData;
  part: number;
  group: Group;
  /** Turns and floats. */
  middle: Group;
  beam: Mesh;
  flames: Group | null;
}

/** The things of the quests that are waiting for you, and the signal fires. */
export class QuestThingsView {
  readonly group = new Group();
  private readonly shown: Shown[];
  private time = 0;

  constructor(
    private readonly people: People,
    things: readonly QuestThingData[],
    private readonly materials: MaterialLibrary,
  ) {
    this.shown = things.map((thing) => this.create(thing));
    this.group.add(...this.shown.map(({ group }) => group));
  }

  update(seconds: number): void {
    this.time += seconds;
    const { time, people } = this;
    for (const { thing, part, group, middle, beam, flames } of this.shown) {
      const waits = people.isThere(thing, part);
      beam.visible = waits;
      if (flames) {
        flames.visible = people.quests.hasPart(thing.quest, part);
        flames.children.forEach((flame, i) => flame.scale.set(1, 0.85 + 0.22 * Math.sin(time * (7 + i) + i * 2), 1));
        continue;
      }
      group.visible = waits;
      middle.rotation.y = time * (thing.kind === 'crate' ? 0.15 : 0.9) + part;
      middle.position.y = 0.35 * Math.sin(time * 1.6 + part * 2);
    }
  }

  private create(thing: QuestThingData): Shown {
    const group = new Group();
    const middle = new Group();
    const { height, color } = BEAMS[thing.kind];
    const light = new MeshBasicMaterial({ color, transparent: true, opacity: BEAM_STRENGTH, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false });
    const beam = new Mesh(new CylinderGeometry(BEAM_RADIUS * 0.3, BEAM_RADIUS, height, 10, 1, true).translate(0, height / 2, 0), light);
    const flames = thing.kind === 'fire' ? new Group() : null;
    middle.add(...this.shapesOf(thing.kind));
    if (flames) {
      const [outside, inside] = ['#ff7a2a', '#ffd070'].map((each) => new MeshBasicMaterial({ color: each, fog: false }));
      for (const [i, [x, z, tall, wide]] of FLAMES.entries()) {
        const flame = new Mesh(new ConeGeometry(wide, tall, 7).translate(0, tall / 2, 0), i % 2 ? inside : outside);
        flame.position.set(x, 1.5, z);
        flames.add(makeGlow(flame));
      }
      group.add(flames);
    }
    group.add(middle, beam);
    group.position.copy(toVector(thing.at));
    return { thing, part: this.people.partOf(thing), group, middle, beam, flames };
  }

  private shapesOf(kind: QuestThingKind): Mesh[] {
    const solid = (shape: BufferGeometry, material: string) => {
      const mesh = new Mesh(shape, this.materials.get(material));
      mesh.castShadow = true;
      return mesh;
    };
    const glowing = (shape: BufferGeometry, color: string) => makeGlow(new Mesh(shape, new MeshBasicMaterial({ color, side: DoubleSide, fog: false }) as Material));
    switch (kind) {
      case 'page': {
        const lines = [0.55, 0.3, 0.05, -0.2, -0.45].map((y, i) => new Mesh(new BoxGeometry(i === 4 ? 0.6 : 1, 0.07, 0.06).translate(i === 4 ? -0.2 : 0, y, 0), this.materials.get('dark wood')));
        return [glowing(new PlaneGeometry(1.5, 2), '#ffedc0'), ...lines];
      }
      case 'fire':
        return [
          solid(cylinderShape(0.7, 0.5, 'low').translate(0, 0.25, 0), 'dark bronze'),
          solid(new CylinderGeometry(2.1, 1.1, 1, 12).translate(0, 0.95, 0), 'brass'),
          ...[0, 1.05, 2.1].map((turn) => solid(new BoxGeometry(3.2, 0.36, 0.36).rotateY(turn).translate(0, 1.55, 0), 'dark wood')),
        ];
      case 'stone':
        return [glowing(new OctahedronGeometry(1.2).scale(0.8, 1.3, 0.8), '#ffe04a'), glowing(new OctahedronGeometry(0.7).scale(0.8, 1.2, 0.8).translate(0.9, -0.5, 0.3), '#ffb52e'), glowing(new OctahedronGeometry(0.6).scale(0.8, 1.2, 0.8).translate(-0.8, -0.6, -0.3), '#ffb52e')];
      case 'heart':
        return [
          solid(cogShape({ radius: 1.8, teeth: 12, thickness: 0.5, spokes: 5 }, 'high'), 'gold'),
          glowing(new IcosahedronGeometry(0.75, 1), '#ff8a3c'),
        ];
      case 'crate': {
        const [size, half] = [2.6, 1.3];
        const straps = [-0.8, 0.8].flatMap((x) => [solid(new BoxGeometry(0.24, size + 0.12, size + 0.12).translate(x, 0, 0), 'dark bronze')]);
        return [solid(new BoxGeometry(size, size, size), 'planks'), ...straps, glowing(new IcosahedronGeometry(0.4, 1).translate(0, half + 0.5, 0), '#aef0ff')];
      }
      case 'seed':
        return [
          glowing(new IcosahedronGeometry(0.6, 1), '#c8ffe8'),
          ...Array.from({ length: 7 }, (_, i) => {
            const turn = (i / 7) * Math.PI * 2;
            const hair = new CylinderGeometry(0.03, 0.06, 1.7, 4).translate(0, 1.1, 0).rotateZ(MathUtils.degToRad(38)).rotateY(turn);
            return glowing(hair, '#7af0c0');
          }),
        ];
    }
  }
}
