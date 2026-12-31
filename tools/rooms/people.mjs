// The people around the open field, and the things of their quests. Who they are and what they say is in
// assets/data/people.json. See src/people.

/** Where they stand, most of them around the landing place, and out of its way: [x, height of the ground, z]. */
const PEOPLE = {
  field: {
    mechanic: [-80, 0, 85], evaFan: [-87, 0, 95], farmer: [-64, 0, 58], kiteKid: [-98, 0, 105], picnicker: [-68, 0, 99],
  },
  city: {
    archivist: [-188, -0.3, -315], watchman: [-222, -0.3, -316], bricklayer: [-187, -0.3, -340], soupCook: [-215.6, -0.3, -341], pigeonKeeper: [-178, -0.3, -326],
    scrapSeller: [-214, -0.3, -306], tourist: [-197, -0.3, -304],
  },
  snow: {
    signalKeeper: [-187, -0.3, 501], guide: [-180.6, -0.3, 517], iceFisher: [-197, -0.18, 555], hermit: [-229, -0.3, 521], sledMaker: [-165, -0.3, 530], explorer: [-222, -0.3, 498],
  },
  volcano: {
    glassBlower: [-530, -0.6, 87], blacksmith: [-527, -0.6, 62], scientist: [-557, -0.3, 97], ashSweeper: [-521, -0.6, 77], firePriest: [-559, -0.3, 52], griller: [-543, -0.3, 102],
  },
  // Three of them live on islands of their own, and wait for a letter.
  islands: {
    postmaster: [-512, 95, -291], gardener: [-505.6, 95, -313], monk: [-545, 95, -291], cloudPainter: [-534, 95, -276], afraid: [-520, 95, -282],
    miller: [-459, 111, -322], kiteMaker: [-490, 103, -234], birdWatcher: [-524, 139, -384],
  },
  graveyard: {
    boneDigger: [-750, -0.3, -321], trader: [-717.3, -0.3, -334.3], graveGuard: [-749, -0.3, -346], sandSailor: [-712, -0.3, -340], storyteller: [-734.9, -0.3, -313.5],
    treasureHunter: [-760, -0.3, -308],
  },
  harbor: {
    dockMaster: [-1142, -0.3, 31], lighthouseKeeper: [-1118, -0.3, 16], oldCaptain: [-1148, -0.3, 45], netMender: [-1143, -0.3, 57], fishwife: [-1106, -0.3, 54],
    stowaway: [-1132, -0.3, 67], diver: [-1158, -0.3, 54], umbrellaSeller: [-1105, -0.3, 30],
  },
  forest: {
    mushroomWitch: [-525, -0.3, 417], fireflyCatcher: [-518, -0.3, 429], herbalist: [-489.4, -0.3, 418], sleepwalker: [-530, -0.3, 398], lanternMaker: [-491, -0.3, 396],
    mossCollector: [-504, -0.3, 434],
  },
  colosseum: {
    arenaMaster: [-894, -0.3, 546], champion: [-890, -0.3, 558], announcer: [-894, -0.3, 533], betTaker: [-858, -0.3, 552], snackSeller: [-856, -0.3, 530],
    armorPolisher: [-873, -0.3, 563], rookie: [-885, -0.3, 519], superfan: [-865, -0.3, 520],
  },
};
const LETTERS = { miller: 'islands', kiteMaker: 'islands', birdWatcher: 'islands' };

const THINGS = {
  // On flat roofs, high above the streets.
  city: { kind: 'page', at: [[-213, 57.2, -473], [-303, 41.2, -383], [-120, 44.2, -428]] },
  // On the flat tops of three peaks.
  snow: { kind: 'fire', at: [[-317, 78.5, 604], [-199, 98.5, 682], [-91, 60.5, 596]] },
  // In two of the lava rivers, and in the lake of the crater.
  volcano: { kind: 'stone', at: [[-615.7, 1.3, 189.3], [-794.3, 1.3, -39.3], [-697, 22.5, 45]] },
  // At the end of the canyon, in front of the helmet of the last giant.
  graveyard: { kind: 'heart', at: [[-855.1, 2.4, -552]] },
  // At the bottom of the sea.
  harbor: { kind: 'crate', at: [[-1290, -10.7, -70], [-1275, -10.7, 120], [-1270, -10.7, 40]] },
  // So high above the giant mushrooms that you only get there by jumping on them, or by flying.
  forest: { kind: 'seed', at: [[-596, 82, 402], [-546, 84, 528], [-634, 78, 584], [-626, 90, 454], [-720, 89, 478]] },
};

/** Call when the places are built. */
export function addPeople(room) {
  const { landing, places } = room.basics.field;
  const landings = [landing, ...places.map((place) => place.landing)];
  Object.entries(PEOPLE).forEach(([place, people], i) => {
    const [x, , z] = landings[i];
    Object.entries(people).forEach(([who, at], n) => {
      // They look at where you land.
      const turn = Math.round((Math.atan2(x - at[0], z - at[2]) * 180) / Math.PI);
      room.add('people', { ...(n === 0 ? { note: `people: ${place}` } : {}), who, place, at, turn, letterOf: LETTERS[who] });
    });
  });
  for (const [quest, { kind, at }] of Object.entries(THINGS)) for (const each of at) room.add('questThings', { quest, kind, at: each });
}
