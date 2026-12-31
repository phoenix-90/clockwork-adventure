import { Group, type Object3D, type Vector3 } from 'three';
import { findRotors, type ModelLibrary } from '../render/ModelLibrary';
import type { MaterialLibrary } from '../world/MaterialLibrary';
import type { QuestThingData } from '../world/roomData';
import type { People } from './People';
import type { Person } from './Person';
import { PersonModel, type PersonMaterials } from './PersonModel';
import { QuestThingsView } from './QuestThingsView';

export const QUEST_COG_MODEL = 'quest-cog';

/** Further away than this you do not see them, in metres, and they do not move from half of it on. */
const SEEN_FROM = 190;
/** The cog of a quest is this high above the ground, and looks as large from afar as from this distance. */
const COG = { height: 2.85, size: 1.2, near: 16, largest: 9 };
const COG_SPIN = 1.6;

/** Draws the people around the open field, the cogs above those with a quest, and the things of the quests. */
export class PeopleView {
  readonly group = new Group();
  private readonly models = new Map<Person, PersonModel>();
  private readonly cogs = new Map<Person, { cog: Object3D; quest: string }>();
  private readonly shared: PersonMaterials = new Map();
  private readonly things: QuestThingsView;
  private time = 0;

  constructor(
    private readonly people: People,
    things: readonly QuestThingData[],
    private readonly library: ModelLibrary,
    materials: MaterialLibrary,
  ) {
    this.things = new QuestThingsView(people, things, materials);
    this.group.add(this.things.group);
    for (const person of people.everyone) {
      const quest = people.questFrom(person.id);
      if (!quest) continue;
      const cog = library.createStill(QUEST_COG_MODEL);
      this.cogs.set(person, { cog, quest });
      this.group.add(cog);
    }
  }

  update(seconds: number, camera: Vector3): void {
    this.time += seconds;
    this.things.update(seconds);
    // Making one takes a moment, so there is never more than one in a picture.
    let made = false;
    for (const person of this.people.everyone) {
      const distance = person.position.distanceTo(camera);
      const seen = distance < SEEN_FROM;
      let model = this.models.get(person);
      if (seen && !model && !made) {
        made = true;
        model = new PersonModel(this.library, this.shared, person.data.look, this.models.size + 1);
        this.models.set(person, model);
        this.group.add(model.group);
        model.update(person, 0);
      }
      if (!model) continue;
      model.group.visible = seen;
      if (distance < SEEN_FROM / 2) model.update(person, seconds);
    }
    for (const [person, shown] of this.cogs) this.turnCog(person, shown, camera);
  }

  private turnCog(person: Person, { cog, quest }: { cog: Object3D; quest: string }, camera: Vector3): void {
    const state = this.people.quests.stateOf(quest);
    const distance = person.position.distanceTo(camera);
    cog.visible = (state === 'new' || state === 'ready') && !person.talks;
    const size = Math.min(COG.largest, Math.max(1, distance / COG.near));
    cog.scale.setScalar(COG.size * size);
    cog.position.copy(person.position);
    cog.position.y += COG.height + 0.4 * (size - 1) + 0.08 * Math.sin(this.time * 2) * size;
    cog.rotation.y = this.time * COG_SPIN;
    // Ready for your thanks, it also turns like a cog.
    for (const rotor of findRotors(cog)) rotor.rotation.z = state === 'ready' ? this.time * 3 : 0;
  }
}
