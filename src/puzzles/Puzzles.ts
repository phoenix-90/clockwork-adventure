import type { Vector3 } from 'three';
import type { Battlefield } from '../combat/Battlefield';
import { AssetError } from '../core/assets';
import type { BossFight } from '../level/BossFight';
import type { Train } from '../level/Train';
import type { RoomData } from '../world/roomData';
import { Door } from './Door';
import { DoorKey } from './DoorKey';
import { Button, Lever, Plate, type Switch } from './Switch';

/** All switches, keys and doors of a room. Has no graphics, so tests can run it directly. */
export class Puzzles {
  readonly switches: readonly Switch[];
  readonly keys: readonly DoorKey[];
  readonly doors: readonly Door[];

  constructor(room: Pick<RoomData, 'switches' | 'keys' | 'doors'>, battlefield: Battlefield, fight: BossFight | null = null, train: Train | null = null) {
    const { physics, events } = battlefield;
    this.switches = room.switches.map((data) => {
      if (data.kind === 'plate') return new Plate(data, events);
      return data.kind === 'lever' ? new Lever(data, battlefield) : new Button(data, battlefield);
    });
    this.keys = room.keys.map((data) => new DoorKey(data, events));

    const findSwitch = finder('switch', this.switches);
    const findKey = finder('key', this.keys);
    this.doors = room.doors.map((data) => {
      const switches = (data.switches ?? []).map(findSwitch);
      const key = data.key === undefined ? null : findKey(data.key);
      const { arena } = data;
      const gatekeeper = arena && fight ? () => fight.isOpen(arena) : data.train && train ? () => !train.left : undefined;
      if (!key && switches.length === 0 && !gatekeeper) {
        throw new AssetError(`The door at ${data.at.join(', ')} in the room file needs switches or a key, or must be a gate of an arena or the door of a train`);
      }
      return new Door(data, switches, key, physics, events, gatekeeper);
    });
    physics.step();
  }

  get heldKeys(): DoorKey[] {
    return this.keys.filter(({ taken }) => taken);
  }

  /** Call before the step of `Combat`, which makes the new places of doors solid. */
  step(dt: number, playerFeet: Vector3): void {
    for (const key of this.keys) key.step(playerFeet);
    for (const each of this.switches) each.step(dt, playerFeet);
    for (const door of this.doors) door.step(dt, playerFeet);
  }

  reset(): void {
    for (const thing of [...this.keys, ...this.switches, ...this.doors]) thing.reset();
  }
}

/** Returns a function that finds things by name, and complains about mistakes in the room file. */
function finder<T extends { name: string }>(kind: string, things: readonly T[]): (name: string) => T {
  const byName = new Map<string, T>();
  for (const thing of things) {
    if (byName.has(thing.name)) {
      throw new AssetError(`The room file has more than one ${kind} called "${thing.name}"`);
    }
    byName.set(thing.name, thing);
  }
  return (name) => {
    const found = byName.get(name);
    if (!found) throw new AssetError(`A door in the room file needs the ${kind} "${name}", but there is none`);
    return found;
  };
}
