import { CircleGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3, type Object3D } from 'three';
import type { PersonLook } from '../people/peopleData';
import { PERSON_MODEL, PersonModel, type Reach } from '../people/PersonModel';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import { SEAT, type CrownEngine } from './CrownEngine';
import { WAIST } from './crownPose';
import { since } from './bossScenes';
import { DYING, IGNITING, WAKING } from './crownScenes';

const LOOK: PersonLook = {
  gender: 'male',
  skin: '#d9b08f',
  hair: '#3a3436',
  hairStyle: 'swept',
  beard: 'full',
  top: '#5a1420',
  legs: '#2a2426',
  boots: '#1c1819',
  cloth: '#701a28',
  wear: ['coat', 'cape', 'ironarm', 'monocle'],
  size: 1.15,
};
/** Where the feet are in the cockpit, seen from the waist of the mech. */
const AT_WHEEL = SEAT.clone().setY(SEAT.y - WAIST);
/** The hat, seen from the head and from the hand that holds it. */
const ON_HEAD = new Vector3(0, 0.33, 0.01);
const IN_HAND = new Vector3(0, -0.16, -0.12);

const HANGING: Reach = { hand: [0.36, 0.86, -0.06], elbow: [0.4, 0, 1] };
const ON_HIP: Reach = { hand: [0.25, 0.95, -0.02], elbow: [1, 0, 0.5] };
const AT_HAT: Reach = { hand: [0.24, 1.78, -0.16], elbow: [1, -0.3, 0] };
const SWEPT: Reach = { hand: [0.82, 1.3, -0.3], elbow: [0.4, -1, 0.4] };
/** The blade comes through right below: hands off the levers. Then both fists, high above the stands. */
const STARTLED: Reach = { hand: [0.5, 1.62, -0.3], elbow: [1, -0.8, 0.2] };
const FIST: Reach = { hand: [0.36, 1.86, -0.34], elbow: [1, -0.5, 0.2] };
const DRIVING: Reach = { hand: [0.24, 1.04, -0.38], elbow: [0.7, -1, 0.3] };
/** The hatch in the sand, and how fast the baron goes down in it. */
const HATCH = 17;
const HATCH_HEIGHT = 0.16;
const DEPTH = 5;
/** At the end the baron flies for this many seconds, and turns over this often until the fists come out. */
const FLIGHT = { seconds: 7, turns: 3 };
/** Whoever turns over in the air turns around this point, above the feet. */
const BELT = 1.15;
const HAT_FROM = 62;
/** The hat lands here, seen from the boss, on the way to the mech. */
const HAT_PLACE = new Vector3(5, 0.05, -19);

/** Baron Ferrum: in front of the crowd, in the cockpit, and out of it. Also draws the hatch in the sand. */
export class BaronView {
  readonly parts: Object3D[];
  private readonly person: PersonModel;
  private readonly hat: Object3D;
  private readonly head: Object3D;
  private readonly hand: Object3D;
  private readonly hatch = new Group();
  private readonly hole: Mesh;
  private readonly doors: Mesh[];
  private readonly outside = new Group();
  private time = 0;

  constructor(private readonly boss: CrownEngine, library: ModelLibrary, private readonly torso: Object3D) {
    this.person = new PersonModel(library, new Map(), LOOK, 3);
    this.head = findPart(this.person.group, 'head', PERSON_MODEL);
    this.hand = findPart(this.person.group, 'right_hand', PERSON_MODEL);
    this.hat = library.create(boss.tuning.hatModel);
    // The model file has it at the height of a head. Here its brim is at zero.
    for (const part of this.hat.children) part.position.set(0, 0, 0);
    const disc = (start: number, length: number) => new CircleGeometry(HATCH, 40, start, length).rotateX(-Math.PI / 2);
    this.hole = new Mesh(disc(0, 2 * Math.PI), new MeshBasicMaterial({ color: '#050304', fog: false }));
    this.doors = [0, 1].map((side) => new Mesh(disc(side * Math.PI - Math.PI / 2, Math.PI), createDoorMaterial(boss.home)));
    this.hole.position.y = HATCH_HEIGHT;
    for (const door of this.doors) door.position.y = HATCH_HEIGHT * 1.5;
    this.hatch.add(this.hole, ...this.doors);
    this.parts = [this.outside, this.hatch];
  }

  update(seconds: number): void {
    const { boss, person, hat } = this;
    this.time += seconds;
    const { mood, moodAge: age } = boss;
    const greets = mood === 'waking' && age < WAKING.gone;
    const flies = boss.exploded;
    const hidden = mood === 'sleeping' || (mood === 'waking' && age >= WAKING.gone && age < WAKING.gone + 0.1);
    person.group.visible = !hidden && (!flies || age - DYING.explodes < FLIGHT.seconds);
    this.drawHatch();
    const dies = mood === 'dying' && !flies;
    const shocked = dies ? since(age, DYING.pierced, 0.12) : 0;
    const looksDown = dies ? since(age, DYING.looksDown, 0.3) - since(age, DYING.looksUp, 0.25) : 0;
    const { position, facing } = flies ? boss.driver : { position: this.placeOutside(), facing: boss.facing };
    const body = {
      position: greets || flies ? position : AT_WHEEL.clone(),
      yaw: greets || flies ? Math.atan2(-facing.x, -facing.z) : 0,
      duck: 0,
      talks: false,
      // Straight ahead while it matters, or down at the blade.
      looksAt: shocked > 0 ? new Vector3(0, -1.2 * looksDown, -1) : null,
      face: new Vector3(),
    };
    const holder = greets || flies ? this.outside : this.torso;
    if (person.group.parent !== holder) holder.add(person.group);
    const kick = mood === 'igniting' ? Math.max(...IGNITING.kicks.map((at) => since(age, at - 0.18, 0.12) - since(age, at + 0.04, 0.25))) : 0;
    const takes = mood === 'waking' ? since(age, WAKING.greets, 0.5) - since(age, WAKING.covers, 0.5) : 0;
    const bows = mood === 'waking' ? since(age, WAKING.greets + 0.4, 0.5) - since(age, WAKING.covers - 0.5, 0.5) : 0;
    if (greets) person.hands = { left: ON_HIP, right: takes > 0 ? mix(mix(HANGING, AT_HAT, Math.min(1, takes * 2)), SWEPT, bows) : HANGING };
    else if (flies) {
      const angry = since(age, DYING.shakesFist, 0.3);
      person.hands = { left: mix(wave(this.time), ON_HIP, angry), right: mix(wave(this.time + 0.4), shaken(this.time), angry) };
    } else {
      const startled = (time: number) => mix(driving(time), { ...STARTLED, hand: [STARTLED.hand[0], STARTLED.hand[1] + 0.03 * Math.sin(time * 23), STARTLED.hand[2]] }, shocked);
      person.hands = { left: startled(this.time), right: startled(this.time + 1.3) };
    }
    person.bow = 0.75 * bows - 0.35 * kick - 0.25 * shocked * (1 - looksDown) + 0.45 * looksDown;
    person.update(body, seconds);
    if (flies) this.turnOver(person.group);
    else person.group.rotation.x = 0;
    this.placeHat(takes > 0.45, flies, hat);
  }

  /** Head over heels at first, and upright in time to be angry. */
  private turnOver(group: Object3D): void {
    const share = MathUtils.clamp((this.boss.moodAge - DYING.explodes) / (DYING.shakesFist - DYING.explodes), 0, 1);
    group.rotation.order = 'YXZ';
    group.rotation.x = 2 * Math.PI * FLIGHT.turns * (1 - (1 - share) ** 1.5) + 0.12 * Math.sin(this.time * 3);
    group.position.add(new Vector3(0, BELT, 0)).sub(new Vector3(0, BELT, 0).applyEuler(group.rotation));
  }

  private placeOutside(): Vector3 {
    const { boss } = this;
    const sinks = MathUtils.clamp((boss.moodAge - WAKING.drops) / (WAKING.gone - WAKING.drops), 0, 1);
    return boss.position.clone().setY(boss.position.y + 0.15 - DEPTH * sinks * sinks);
  }

  private placeHat(taken: boolean, flies: boolean, hat: Object3D): void {
    const { boss } = this;
    const age = boss.moodAge;
    hat.visible = !flies || age >= DYING.hatFalls;
    const holder = flies ? this.outside : taken ? this.hand : this.head;
    if (hat.parent !== holder) holder.add(hat);
    if (!flies) {
      hat.position.copy(taken ? IN_HAND : ON_HEAD);
      hat.rotation.set(taken ? 0.6 : 0, 0, 0);
      hat.scale.setScalar(1);
      return;
    }
    // It sails down from side to side, a little bigger than it was, so that you see it.
    const share = boss.alive ? MathUtils.clamp((age - DYING.hatFalls) / (DYING.hatLands - DYING.hatFalls), 0, 1) : 1;
    const place = HAT_PLACE.clone().applyQuaternion(boss.rotation).add(boss.position);
    const swings = (1 - share) * Math.sin(age * 4.2);
    hat.position.set(place.x + 3 * swings, place.y + (HAT_FROM * (1 - share)) / 2.4, place.z);
    hat.rotation.set(0.12 + 0.3 * swings, age * (1 - share) * 1.5, 0.5 * swings);
    hat.scale.setScalar(2);
  }

  private drawHatch(): void {
    const { boss, hatch, doors } = this;
    const { mood, moodAge: age } = boss;
    const open = mood === 'waking' ? since(age, WAKING.drops - 0.15, 0.8) - since(age, WAKING.stands + 0.1, 0.9) : 0;
    hatch.visible = open > 0;
    hatch.position.copy(boss.home);
    // The baron and the boss come through the dark. It only has to look deep.
    doors.forEach((door, i) => (door.position.x = (i ? -1 : 1) * HATCH * 1.02 * open));
  }
}

/** An iron grate with rays of brass, like the floor there. The doors slide away under the sand, so nothing is drawn outside of the hatch. */
function createDoorMaterial(middle: Vector3): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.65, metalness: 0.3 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.hatchMiddle = { value: middle };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 hatchMiddle;\nvarying vec2 onDoor;\nvarying vec2 inHatch;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nonDoor = position.xz;\ninHatch = (modelMatrix * vec4(position, 1.0)).xz - hatchMiddle.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 onDoor;\nvarying vec2 inHatch;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (length(inHatch) > ${HATCH.toFixed(1)}) discard;
        float across = length(onDoor);
        float ray = abs(fract(atan(onDoor.y, onDoor.x) * 12.0 / 6.2832 + 0.5) - 0.5) * across * 6.2832 / 12.0;
        vec2 grid = step(vec2(0.5), fract(floor(onDoor * 4.0) / 4.0));
        vec3 iron = mix(vec3(0.075, 0.07, 0.065), vec3(0.17, 0.155, 0.14), abs(grid.x - grid.y));
        bool brass = ray < 0.35 || across < 3.0 || across > ${(HATCH - 0.8).toFixed(1)};
        diffuseColor.rgb = brass ? vec3(0.42, 0.22, 0.045) : iron;`,
      );
  };
  return material;
}

function mix(a: Reach, b: Reach, share: number): Reach {
  const between = (from: readonly number[], to: readonly number[]) => from.map((value, i) => value + (to[i] - value) * share) as unknown as Reach['hand'];
  return { hand: between(a.hand, b.hand), elbow: between(a.elbow, b.elbow) };
}

const driving = (time: number): Reach => ({ ...DRIVING, hand: [DRIVING.hand[0], DRIVING.hand[1] + 0.05 * Math.sin(time * 5), DRIVING.hand[2] - 0.05 * Math.sin(time * 3.1)] });
const shaken = (time: number): Reach => ({ ...FIST, hand: [FIST.hand[0], FIST.hand[1] + 0.13 * Math.sin(time * 17), FIST.hand[2] - 0.05 * Math.sin(time * 17)] });
const wave = (time: number): Reach => ({ hand: [0.6, 1.5 + 0.25 * Math.sin(time * 13), -0.1], elbow: [1, 0, 0] });
