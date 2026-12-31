import type { Vector3 } from 'three';

/** Things that happen in a fight and that can be seen or heard. */
export type CombatEvent =
  | { type: 'swing' | 'empty' | 'reloaded' | 'weaponDrawn' | 'levelUp' | 'drinks' | 'healed' | 'splashes' | 'trainDeparts' | 'trainBrakes' }
  /** You say yes to a quest, or get the thing for it. */
  | { type: 'questStarts' | 'questDone' }
  /** A part of a quest is done. `ready` is true for the last one. */
  | { type: 'questStep'; text: string; ready: boolean }
  /** Somebody begins to say something. `pitch` is 1 for a normal voice. */
  | { type: 'personTalks'; point: Vector3; pitch: number }
  /** The gauntlet strikes. `points` go from the hand to each victim, or to where the lightning ends. */
  | { type: 'lightning'; points: Vector3[]; shock: boolean }
  | { type: 'hammerSwings' | 'rocketStarts' | 'cannonOpens' | 'cannonCloses' }
  /** A saw leaves the launcher, all of them turn around, and one is back. */
  | { type: 'sawFlies' | 'sawsCalled' | 'sawCaught' }
  /** The chain sweeps, is thrown, and catches an enemy. */
  | { type: 'chainSwings' | 'chainThrown' | 'chainPulls' }
  | { type: 'revolverOpens' | 'revolverCloses' | 'coinThrown' }
  /** A bullet flies from your eyes to the last point. In between it bounces off this many coins. */
  | { type: 'bulletFlies'; points: Vector3[]; coins: number }
  /** A bullet hits a coin. `count` is 1 for the first one of the same bullet. */
  | { type: 'coinHit'; point: Vector3; count: number }
  /** The furnace thrower blasts steam ahead. */
  | { type: 'steamBlasts'; direction: Vector3 }
  /** A bomb leaves the launcher, and you give the sign for all of them. */
  | { type: 'bombFlies' | 'bombsLit' }
  | { type: 'bombSticks'; point: Vector3 }
  | { type: 'bombExplodes'; point: Vector3; radius: number }
  | { type: 'wrenchSwings' }
  /** A turret is built, wound up again, and stops because its spring is unwound. */
  | { type: 'turretBuilt' | 'turretWound' | 'turretStops'; point: Vector3 }
  | { type: 'turretShoots'; point: Vector3; to: Vector3 }
  /** The string of the bow goes back, and an arrow leaves it. `strength` goes from 0 to 1. */
  | { type: 'bowDraws' }
  | { type: 'arrowFlies'; strength: number; wire: boolean }
  /** The wire ties enemies together, and breaks. */
  | { type: 'wireTies'; point: Vector3 }
  | { type: 'wireBreaks' }
  | { type: 'umbrellaStabs' | 'umbrellaOpens' | 'umbrellaCloses' }
  /** It gives back what it stored. `strength` goes from 0 to 1, for as much as it can store. */
  | { type: 'umbrellaBlasts'; direction: Vector3; strength: number }
  /** The drill starts to turn. You rush ahead with it, and hit a wall or somebody big. */
  | { type: 'drillStarts' }
  | { type: 'lanceRushes' | 'lanceSlams'; point: Vector3 }
  /** The magnet takes an enemy, throws it, and it hits something. The last one pulls many into a heap. */
  | { type: 'magnetGrabs' | 'magnetThrows' | 'magnetCrashes' | 'magnetHeaps'; point: Vector3 }
  | { type: 'scrapFlies' }
  | { type: 'punches'; strong: boolean }
  | { type: 'uppercut' }
  | { type: 'uppercutLands'; point: Vector3 }
  | { type: 'waveFlies' }
  /** `listener` is where the enemy is that cannot resist it, if there is one. */
  | { type: 'tunePlays'; listener: Vector3 | null }
  /** A coin falls on the floor, and is gone. */
  | { type: 'coinLands'; point: Vector3 }
  /** The cannon fires one barrel or both. `ends` is where the pellets stop. */
  | { type: 'blast'; ends: Vector3[]; barrels: number }
  /** Your armor at work. The point is at your feet. */
  | { type: 'doubleJumps' | 'dashes' | 'wingsOpen'; point: Vector3 }
  /** The belt strikes from `point` at everyone near you, and is charged again. */
  | { type: 'beltZaps'; point: Vector3; ends: Vector3[] }
  | { type: 'beltReady' }
  /** Your ram shoulders hit somebody, and the spare heart starts to beat. */
  | { type: 'ramHits' | 'heartBeats'; point: Vector3 }
  /** The shadow cloak hides you, shows you again, and can be used again. */
  | { type: 'cloakCloses' | 'cloakOpens'; point: Vector3 }
  | { type: 'cloakReady' }
  /** The slow watch slows everyone, lets go of them, and can be used again. */
  | { type: 'watchStarts' | 'watchEnds'; point: Vector3 }
  | { type: 'watchReady' }
  /** The mirror plates send a shot back, and can do so again. */
  | { type: 'mirrorsFlash'; point: Vector3 }
  | { type: 'mirrorsReady' }
  /** The clockwork owl leaves your shoulder, pecks an enemy, and is back. */
  | { type: 'owlFlies' | 'owlPecks' | 'owlLands'; point: Vector3 }
  /** A ground slam with the anvil boots. `strength` goes from 0 to 1 with the height that you fell from. */
  | { type: 'anvilLands'; point: Vector3; strength: number }
  /** Your combo gets a higher rank, and the pressure engine with it. */
  | { type: 'pressureRises'; point: Vector3; height: number }
  /** You hit the floor, alone or with the hammer. It hurts everyone within the radius. */
  | { type: 'groundSlam' | 'rocketLands'; point: Vector3; radius: number }
  /** `strength` goes from 0 (quick shot) to 1 (full power). */
  | { type: 'shot'; strength: number }
  | {
      type:
        | 'playerHurt'
        | 'blocked'
        | 'spiderSteps'
        | 'spiderRears'
        | 'spiderBites'
        | 'spiderLeaps'
        | 'spiderLands'
        | 'spiderVents'
        | 'droneAims'
        | 'droneShoots'
        | 'mineTicks'
        | 'signalRings'
        | 'mineExplodes'
        | 'harpoonerAims'
        | 'harpoonerThrows'
        | 'harpoonCatches'
        | 'harpoonerStrikes'
        | 'samuraiRaises'
        | 'samuraiSlashes'
        | 'samuraiBlocks'
        | 'samuraiStunned'
        | 'ninjaDraws'
        | 'ninjaThrows'
        | 'ninjaLeaps'
        | 'ninjaVanishes'
        | 'diverBubbles'
        | 'diverClimbs'
        | 'diverHisses'
        | 'diverBlasts'
        | 'diverStrikes'
        | 'gullScreeches'
        | 'gullDives'
        | 'gullSticks'
        | 'tallClockWakes'
        | 'tallClockSwings'
        | 'tallClockChimes'
        | 'tallClockTolls'
        | 'tallClockHeart'
        | 'mouseSqueaks'
        | 'mouseBites'
        | 'mouseRunsDown'
        | 'inspectorSnaps'
        | 'inspectorPulls'
        | 'inspectorWhistles'
        | 'inspectorStunned'
        | 'suitcaseWakes'
        | 'suitcaseCreaks'
        | 'suitcaseBites'
        | 'suitcaseOpens'
        | 'suitcaseHurts'
        | 'colossusSteps'
        | 'colossusRaises'
        | 'colossusRoars'
        | 'colossusSmashes'
        | 'colossusPounds'
        | 'colossusBreathes'
        | 'colossusCrashes'
        | 'colossusThrows'
        | 'colossusFalls'
        | 'colossusLights'
        | 'colossusCracks'
        | 'colossusLeaps'
        | 'colossusLands'
        | 'colossusLastRoar'
        | 'colossusExplodes'
        | 'lavaBursts'
        | 'geyserBlows'
        | 'coalLands'
        | 'hourkeeperSteps'
        | 'hourkeeperTicks'
        | 'hourkeeperDraws'
        | 'hourkeeperCuts'
        | 'hourkeeperThrusts'
        | 'hourkeeperSticks'
        | 'hourkeeperSweeps'
        | 'hourkeeperWinds'
        | 'hourkeeperChimes'
        | 'hourkeeperOpens'
        | 'hourkeeperCalls'
        | 'hourStrikes'
        | 'hourkeeperVanishes'
        | 'hourkeeperAppears'
        | 'hourkeeperThrows'
        | 'hourkeeperCatches'
        | 'hourkeeperTurnsHands'
        | 'hourkeeperLights'
        | 'hourkeeperShouts'
        | 'hourkeeperStaggers'
        | 'hourkeeperStops'
        | 'hourkeeperFalls'
        | 'midnightTolls'
        | 'dialBreaks'
        | 'switchOn'
        | 'switchOff'
        | 'keyTaken'
        | 'doorOpens'
        | 'doorCloses'
        | 'hammerSlams'
        | 'pendulumPasses'
        | 'clockTicks'
        | 'steamBlows'
        | 'laserFires'
        | 'floorCracks'
        | 'floorBreaks'
        | 'mechFalls'
        | 'mechLands'
        | 'mechSteps'
        | 'mechWakes'
        | 'mechOpens'
        | 'mechJumps'
        | 'mechIgnites'
        | 'mechDashes'
        | 'mechBounces'
        | 'mechHurt'
        | 'mechBreaks'
        | 'mechRepairs'
        | 'trialStarts'
        | 'trialWave'
        | 'trialWon'
        | 'trialEnds'
        | 'pilotClanks'
        | 'mechSwitches'
        | 'missileFlies'
        | 'missileExplodes'
        | 'mechSwings'
        | 'mechCuts'
        | 'mechSlices'
        | 'realityHushes'
        | 'realityCuts'
        | 'realitySnaps'
        | 'railCharges'
        | 'railFires'
        | 'cogTaken'
        | 'expTaken'
        | LastBossEvent;
      point: Vector3;
    }
  /** The mech steps into water. The point is on its surface, and `size` is 1 for a step. */
  | { type: 'mechSplashes'; point: Vector3; size: number }
  | BrokenEvent
  | BlobEvent
  | ImpactEvent;

/** What you hear of the Crown Engine, and of everyone who watches. */
export type LastBossEvent =
  | 'crownSteps'
  | 'crownWinds'
  | 'crownCharges'
  | 'crownCrashes'
  | 'crownSmashes'
  | 'crownSwings'
  | 'crownFires'
  | 'crownShellLands'
  | 'crownThrows'
  | 'crownClangs'
  | 'crownLeaps'
  | 'crownLands'
  | 'crownSlashes'
  | 'crownBeams'
  | 'crownOpens'
  | 'crownRises'
  | 'crownLights'
  | 'crownRoars'
  | 'crownSteams'
  | 'crownBursts'
  | 'crownIgnites'
  | 'crownPierced'
  | 'crownChokes'
  | 'crownExplodes'
  | 'pistonsRise'
  | 'crowdCheers';

/** A machine falls apart. */
export interface BrokenEvent extends MaybeFollowUp {
  type: 'broken';
  point: Vector3;
}

interface MaybeFollowUp {
  /** True if the same shot went through somebody else before, so this is not its first hit. */
  followUp?: boolean;
}

/** A fire blob leaves the lava, falls back into it, or bursts. */
export interface BlobEvent {
  type: 'blobJumps' | 'blobLands' | 'blobBursts';
  point: Vector3;
  radius: number;
}

export type ImpactKind = 'hammer' | 'pellet' | 'saw' | 'chain' | 'bullet' | 'mech' | 'fire' | 'steam' | 'bomb' | 'wrench' | 'ram' | 'arrow' | 'wire' | 'stab' | 'drill' | 'scrap' | 'punch' | 'heavyPunch' | 'wave';

export interface ImpactEvent extends MaybeFollowUp {
  type: 'impact';
  point: Vector3;
  color: string;
  /** False for walls and floors. Hits on the player are `playerHurt` instead. */
  hurt: boolean;
  /** Only for rifle shots: from 0 (quick shot) to 1 (full power). */
  shotStrength?: number;
  /** Left out for everything else. */
  kind?: ImpactKind;
}

/** Collects events until the next picture is drawn. */
export class CombatEvents {
  private events: CombatEvent[] = [];

  emit(event: CombatEvent): void {
    this.events.push(event);
  }

  /** Returns what happened since the last call. */
  take(): CombatEvent[] {
    const events = this.events;
    this.events = [];
    return events;
  }
}
