import { SLOTS, WEAPON_IDS, type ArsenalTuning, type Slot, type WeaponId } from '../combat/Arsenal';
import type { KeyBinds } from '../core/KeyBinds';
import { ARMOR_IDS, ARMOR_SLOTS, type ArmorId, type ArmorSlot, type ArmorTuning } from '../player/armor';
import type { Quests } from '../people/Quests';
import type { Inventory } from '../rewards/Inventory';
import type { ShopTuning } from '../rewards/Shops';
import type { Wardrobe } from '../rewards/Wardrobe';
import { ARMOR_ICONS } from './armorIcons';
import { element } from './dom';
import { createKeepsakes } from './keepsakesPanel';
import { keyName } from './keyName';
import { createSilhouette } from './ShopScreen';
import type { Silhouette } from './silhouette';

export interface InventoryLook {
  arsenal: ArsenalTuning;
  armor: ArmorTuning;
  shop: ShopTuning;
  silhouettes: Record<WeaponId, Silhouette>;
  /** A picture of the character with both weapons and the armor. */
  character: HTMLElement;
}

/** Your weapons on both sides of your character, the armor below, and everything that can go in the slots. */
export function createInventoryPanel(inventory: Inventory, wardrobe: Wardrobe, quests: Quests, keyBinds: KeyBinds, look: InventoryLook): HTMLElement {
  const weapons = createWeapons(inventory, keyBinds, look);
  const armor = createArmor(wardrobe, look);
  const keepsakes = createKeepsakes(quests);
  const [firstWeapon, secondWeapon] = weapons.slots;
  return element(
    'div',
    'inventory',
    '',
    element('div', 'inventory-character', '', firstWeapon, look.character, secondWeapon, ...armor.slots),
    element('h2', '', 'Your weapons'),
    weapons.help,
    weapons.cards,
    element('h2', '', 'Your armor'),
    armor.help,
    armor.cards,
    element('h2', '', 'Your keepsakes'),
    keepsakes.help,
    keepsakes.cards,
  );
}

interface Section {
  slots: HTMLElement[];
  help: HTMLElement;
  cards: HTMLElement;
}

function createSlot(label: string, onClick: () => void) {
  const picture = element('div', 'slot-picture');
  const name = element('strong');
  const key = element('span', 'slot-key');
  const button = element('button', 'slot', '', element('span', 'slot-label', label), picture, name, key);
  button.type = 'button';
  button.addEventListener('click', onClick);
  return { button, picture, name, key };
}

function createCard(picture: Silhouette, name: string, onClick: () => void) {
  const state = element('span', 'weapon-state');
  const button = element('button', 'weapon-card', '', createSilhouette(picture), element('strong', '', name), state);
  button.type = 'button';
  button.addEventListener('click', onClick);
  return { button, state };
}

/** Click a slot, then a weapon. */
function createWeapons(inventory: Inventory, keyBinds: KeyBinds, { arsenal, shop, silhouettes }: InventoryLook): Section {
  let chosen: Slot = 0;

  const slots = SLOTS.map((slot) => {
    const { button, picture, name, key } = createSlot(`Weapon ${slot + 1}`, () => {
      chosen = slot;
      refresh();
    });
    keyBinds.watch(({ weapon1, weapon2 }) => {
      const [first] = slot === 0 ? weapon1 : weapon2;
      key.textContent = first ? `Key: ${keyName(first)}` : 'No key';
    });
    return { button, picture, name };
  });

  const weapons = WEAPON_IDS.map((id) => {
    const { name, color } = { color: 'var(--steam)', ...arsenal[id] };
    const { button, state } = createCard(silhouettes[id], name, () => inventory.equip(chosen, id));
    button.style.setProperty('--power', color);
    return { id, button, state };
  });

  const help = element('p', 'key-help');
  const refresh = () => {
    const { equipped, locked } = inventory;
    slots.forEach(({ button, picture, name }, slot) => {
      const id = equipped[slot];
      button.setAttribute('aria-pressed', String(slot === chosen));
      button.style.setProperty('--power', { color: 'var(--steam)', ...arsenal[id] }.color);
      picture.replaceChildren(createSilhouette(silhouettes[id]));
      name.textContent = arsenal[id].name;
    });
    for (const { id, button, state } of weapons) {
      const slot = equipped.indexOf(id);
      const yours = inventory.weapons.includes(id);
      const price = shop.weapons.find(({ weapon }) => weapon === id)?.price;
      button.disabled = !yours || locked;
      button.dataset.locked = String(yours && locked);
      button.dataset.equipped = String(slot >= 0);
      const lent = inventory.isLent(id) ? 'To try in the sandbox' : 'In your inventory';
      state.textContent = slot >= 0 ? `Equipped as weapon ${slot + 1}` : yours ? lent : `${price} cogs in the shops`;
    }
    help.dataset.locked = String(locked);
    help.textContent = locked ? 'Go to a safe zone to change weapons.' : `Click a slot, then the weapon that you want as weapon ${chosen + 1}. Weapons you buy stay here forever.`;
  };
  inventory.watch(refresh);
  const cards = element('div', 'weapon-cards', '', ...weapons.map(({ button }) => button));
  return { slots: slots.map(({ button }) => button), help, cards };
}

/** Click armor to put it on, and again to take it off. */
function createArmor(wardrobe: Wardrobe, { armor, shop }: InventoryLook): Section {
  let chosen: ArmorSlot = wardrobe.freeSlot ?? 0;

  const slots = ARMOR_SLOTS.map((slot) => ({
    ...createSlot(`Armor ${slot + 1}`, () => {
      chosen = slot;
      refresh();
    }),
    slot,
  }));

  const toggle = (id: ArmorId) => {
    if (wardrobe.pieces.includes(id)) {
      wardrobe.takeOff(id);
      return;
    }
    const slot = chosen;
    // The next piece goes in another slot, if one is empty.
    chosen = ARMOR_SLOTS.find((other) => other !== slot && wardrobe.worn[other] === null) ?? slot;
    wardrobe.wear(slot, id);
  };
  const pieces = ARMOR_IDS.map((id) => ({ id, ...createCard(ARMOR_ICONS[id], armor[id].name, () => toggle(id)) }));
  for (const { button } of slots) button.classList.add('armor-slot');
  for (const { button } of [...slots, ...pieces]) button.style.setProperty('--power', '#ffb27a');

  const help = element('p', 'key-help');
  const refresh = () => {
    const { worn, locked } = wardrobe;
    for (const { slot, button, picture, name } of slots) {
      const id = worn[slot];
      button.setAttribute('aria-pressed', String(slot === chosen));
      button.dataset.empty = String(id === null);
      picture.replaceChildren(...(id ? [createSilhouette(ARMOR_ICONS[id])] : []));
      name.textContent = id ? armor[id].name : 'Empty';
    }
    for (const { id, button, state } of pieces) {
      const slot = worn.indexOf(id);
      const yours = wardrobe.has(id);
      const price = shop.armor.find((each) => each.armor === id)?.price;
      button.disabled = !yours || locked;
      button.dataset.locked = String(yours && locked);
      button.dataset.equipped = String(slot >= 0);
      const lent = wardrobe.isLent(id) ? 'To try in the sandbox' : 'In your inventory';
      state.textContent = slot >= 0 ? `Worn in armor slot ${slot + 1}` : yours ? lent : `${price} cogs in the shops`;
    }
    help.dataset.locked = String(locked);
    help.textContent = locked
      ? 'Go to a safe zone to change armor.'
      : `Click armor to put it in slot ${chosen + 1}, or click a slot first. Click what you wear to take it off. Armor you buy stays here forever.`;
  };
  wardrobe.watch(refresh);
  const cards = element('div', 'weapon-cards', '', ...pieces.map(({ button }) => button));
  return { slots: slots.map(({ button }) => button), help, cards };
}
