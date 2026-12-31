import { Vector3 } from 'three';
import type { CombatEvents } from '../combat/events';
import type { PracticeTarget } from '../combat/PracticeTarget';
import type { Mech } from '../mech/Mech';
import type { Trial } from '../mech/Trial';
import type { PlayerController } from '../player/PlayerController';
import { toVector, type QuestThingData, type RoomData } from '../world/roomData';
import { Person, type Danger } from './Person';
import type { Quests } from './Quests';
import { Talk } from './Talk';

/** You take something that you touch, from this far, in metres. */
const REACH = 1.7;
/** The mech takes what its body touches: this far around its middle, and from below its feet to its head. */
const MECH_REACH = { around: 7.5, below: 3, above: 26 };
/** The mech scares people from this speed on, in m/s. */
const SCARY_SPEED = 3;

/** What a quest needs besides its texts. */
interface Work {
  /** Things to touch. */
  things: QuestThingData[];
  /** People to bring something to. */
  receivers: string[];
  /** Targets to walk over with the mech. */
  targets: PracticeTarget[];
  /** Win the trial. */
  trial: boolean;
}

/** Everything that belongs to a room and that the people in it can watch. */
export interface Surroundings {
  player: PlayerController;
  mech: Mech | null;
  trial: Trial | null;
  targets: readonly PracticeTarget[];
  events: CombatEvents;
}

export interface QuestStatus {
  id: string;
  name: string;
  /** What to do next. */
  task: string;
  done: number;
  parts: number;
  ready: boolean;
}

/** The people around the open field, what they say, and their quests. No graphics, so tests can run it. */
export class People {
  readonly everyone: Person[];
  /** What goes on now, or null. */
  talk: Talk | null = null;
  private readonly work = new Map<string, Work>();
  private readonly stood = new Map<PracticeTarget, boolean>();
  private hadWon = false;

  constructor(
    room: Pick<RoomData, 'people' | 'questThings'>,
    readonly quests: Quests,
    private readonly around: Surroundings,
  ) {
    const { people } = quests.data;
    this.everyone = room.people.map((placement) => new Person(placement, people[placement.who]));
    for (const id of quests.ids) {
      this.work.set(id, {
        things: room.questThings.filter(({ quest }) => quest === id),
        receivers: room.people.filter(({ letterOf }) => letterOf === id).map(({ who }) => who),
        targets: around.targets.filter(({ placement }) => placement.quest === id),
        trial: around.trial?.data.quest === id,
      });
    }
  }

  /** How many parts a quest has. */
  partsOf(id: string): number {
    const work = this.work.get(id);
    return work ? work.things.length + work.receivers.length + work.targets.length + Number(work.trial) : 0;
  }

  /** Whoever you can talk to from here. */
  near(feet: Vector3): Person | null {
    const { reach } = this.quests.data;
    const [nearest] = this.everyone.map((person) => ({ person, far: person.distanceTo(feet) })).sort((a, b) => a.far - b.far);
    return nearest && nearest.far < reach ? nearest.person : null;
  }

  /** The quest that somebody gives, or null. */
  questFrom(who: string): string | null {
    return this.quests.ids.find((id) => this.quests.questOf(id).giver === who) ?? null;
  }

  /** What you are at now. Those of the place where you are come first. */
  get active(): QuestStatus[] {
    const { quests, around, everyone } = this;
    const here = around.mech?.occupied ? around.mech.position : around.player.position;
    const distance = (id: string) => everyone.find((person) => person.id === quests.questOf(id).giver)?.position.distanceTo(here) ?? Infinity;
    return quests.ids
      .filter((id) => ['active', 'ready'].includes(quests.stateOf(id)))
      .sort((a, b) => distance(a) - distance(b))
      .map((id) => {
        const { name, task, giver, where } = quests.questOf(id);
        const ready = quests.stateOf(id) === 'ready';
        return { id, name, task: ready ? `Go back to ${quests.data.people[giver].name} ${where}` : task, done: quests.countOf(id), parts: this.partsOf(id), ready };
      });
  }

  /** True while something is there to be taken. A `fire` is always there, and only burns later. */
  isThere({ quest }: QuestThingData, part: number): boolean {
    return this.quests.stateOf(quest) === 'active' && !this.quests.hasPart(quest, part);
  }

  /** The number of something among those of its quest. */
  partOf(thing: QuestThingData): number {
    return this.work.get(thing.quest)?.things.indexOf(thing) ?? -1;
  }

  /** Begins to talk to whoever is near. */
  start(): void {
    const { player, events } = this.around;
    const person = this.near(player.position);
    if (!person || this.talk) return;
    person.talks = true;
    this.talk = this.talkOf(person);
    events.emit({ type: 'personTalks', point: person.face, pitch: person.data.voice ?? 1 });
  }

  /** The next page. */
  goOn(): void {
    const { talk } = this;
    if (!talk) return;
    const { page } = talk;
    talk.goOn();
    if (talk.over) this.end();
    else if (talk.page !== page && !talk.gift) this.around.events.emit({ type: 'personTalks', point: talk.person.face, pitch: talk.person.data.voice ?? 1 });
  }

  refuse(): void {
    this.talk?.refuse();
    if (this.talk?.over) this.end();
  }

  /** Stops talking without an answer, for example when the level starts again. */
  end(): void {
    if (this.talk) this.talk.person.talks = false;
    this.talk = null;
  }

  reset(): void {
    this.end();
    this.stood.clear();
  }

  step(dt: number): void {
    const { player, mech } = this.around;
    this.talk?.step(dt);
    const riding = mech?.occupied ?? false;
    const danger: Danger | null = mech && mech.phase !== 'away' ? { position: mech.position, moves: mech.phase === 'falling' || mech.phase === 'landing' || mech.velocity.length() > SCARY_SPEED } : null;
    for (const person of this.everyone) person.step(dt, riding ? null : player.eyes, danger);
    this.takeThings();
    this.watchTargets();
    this.watchTrial();
  }

  private talkOf(person: Person): Talk {
    const { quests } = this;
    const { letterOf } = person.placement;
    if (letterOf && person.data.receives) {
      const part = this.receiverPart(letterOf, person.id);
      if (quests.stateOf(letterOf) === 'active' && !quests.hasPart(letterOf, part)) {
        return new Talk(person, person.data.receives, { ends: () => this.finishPart(letterOf, part) });
      }
    }
    const id = this.questFrom(person.id);
    if (!id) return new Talk(person, person.nextTalk(quests.stateOf(person.placement.place) === 'done'));
    const quest = quests.questOf(id);
    const state = quests.stateOf(id);
    if (state === 'new') return new Talk(person, quest.offer, { asks: () => this.accept(id) });
    if (state === 'active') return new Talk(person, quest.waiting);
    if (state === 'done') return new Talk(person, quest.later);
    return new Talk(person, quest.thanks, { gives: quest.keepsake, ends: () => this.reward(id) });
  }

  private accept(id: string): void {
    this.quests.start(id);
    this.around.events.emit({ type: 'questStarts' });
  }

  private reward(id: string): void {
    if (this.quests.finish(id)) this.around.events.emit({ type: 'questDone' });
  }

  /** Things come first in the numbers, and then people. */
  private receiverPart(id: string, who: string): number {
    const work = this.work.get(id);
    return work ? work.things.length + work.receivers.indexOf(who) : -1;
  }

  private finishPart(id: string, part: number): void {
    const { quests, around } = this;
    const parts = this.partsOf(id);
    if (!quests.finishPart(id, part, parts)) return;
    const { thing, giver } = quests.questOf(id);
    const ready = quests.stateOf(id) === 'ready';
    const text = ready ? `Done! Go back to ${quests.data.people[giver].name}` : `${thing} ${quests.countOf(id)} of ${parts}`;
    around.events.emit({ type: 'questStep', text, ready });
  }

  private takeThings(): void {
    for (const [id, { things }] of this.work) {
      if (this.quests.stateOf(id) !== 'active') continue;
      things.forEach((thing, part) => {
        if (this.isThere(thing, part) && this.touches(toVector(thing.at))) this.finishPart(id, part);
      });
    }
  }

  private touches(point: Vector3): boolean {
    const { player, mech } = this.around;
    if (!mech?.occupied) return player.chest.distanceTo(point) < REACH;
    if (mech.phase !== 'piloted') return false;
    const { position } = mech;
    const up = point.y - position.y;
    return Math.hypot(point.x - position.x, point.z - position.z) < MECH_REACH.around && up > -MECH_REACH.below && up < MECH_REACH.above;
  }

  /** Those that break while you drive the mech count, each of them once. */
  private watchTargets(): void {
    const driven = this.around.mech?.phase === 'piloted';
    for (const [id, work] of this.work) {
      const first = work.things.length + work.receivers.length;
      work.targets.forEach((target, i) => {
        const breaks = this.stood.get(target) === true && !target.alive;
        this.stood.set(target, target.alive);
        if (breaks && driven) this.finishPart(id, first + i);
      });
    }
  }

  private watchTrial(): void {
    const { trial } = this.around;
    const won = trial !== null && trial.result !== null;
    if (won && !this.hadWon) {
      for (const [id, work] of this.work) if (work.trial) this.finishPart(id, this.partsOf(id) - 1);
    }
    this.hadWon = won;
  }
}
