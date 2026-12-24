import { AssetError } from './assets';

/** One entry of assets/data/sounds.json. */
export interface SoundTuning {
  /** File name in assets/sounds. */
  file: string;
  volume: number;
  /** Plays every time a little higher or lower, by at most this share. */
  pitchSpread?: number;
}

export interface SoundVariation {
  volume?: number;
  pitch?: number;
}

interface Voice {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

/** How quickly loops change and stop, in seconds. Avoids clicks. */
const LOOP_SMOOTHING = 0.03;

/** Plays sounds by name. */
export class SoundPlayer<Id extends string> {
  private readonly output: GainNode;
  private readonly loops = new Map<Id, Voice>();

  private constructor(
    private readonly context: AudioContext,
    private readonly tuning: Record<Id, SoundTuning>,
    private readonly buffers: Map<Id, AudioBuffer>,
  ) {
    this.output = context.createGain();
    this.output.connect(context.destination);
  }

  static async load<Id extends string>(
    ids: readonly Id[],
    tuning: Record<Id, SoundTuning>,
  ): Promise<SoundPlayer<Id>> {
    const context = new AudioContext();
    const entries = ids.map(async (id) => {
      if (!tuning[id]) throw new AssetError(`assets/data/sounds.json needs a sound called "${id}"`);
      const path = `sounds/${tuning[id].file}`;
      const response = await fetch(path);
      const buffer = await context.decodeAudioData(await response.arrayBuffer()).catch(() => {
        throw new AssetError(`Could not load assets/${path}`);
      });
      return [id, buffer] as const;
    });
    return new SoundPlayer(context, tuning, new Map(await Promise.all(entries)));
  }

  /** Browsers only allow sound after a click. Call this from one. */
  wake(): void {
    void this.context.resume();
  }

  setVolume(percent: number): void {
    // Squared, because that is closer to how loud people hear it.
    this.output.gain.value = (percent / 100) ** 2;
  }

  play(id: Id, variation: SoundVariation = {}): void {
    const spread = this.tuning[id].pitchSpread ?? 0;
    const pitch = (variation.pitch ?? 1) * (1 + (Math.random() * 2 - 1) * spread);
    this.startVoice(id, this.volumeOf(id, variation), pitch, false);
  }

  /** Keeps a sound repeating until it is called with null. */
  loop(id: Id, variation: SoundVariation | null): void {
    const playing = this.loops.get(id);
    const now = this.context.currentTime;
    if (!variation) {
      playing?.gain.gain.setTargetAtTime(0, now, LOOP_SMOOTHING);
      playing?.source.stop(now + LOOP_SMOOTHING * 6);
      this.loops.delete(id);
      return;
    }
    const pitch = variation.pitch ?? 1;
    const voice = playing ?? this.startVoice(id, 0, pitch, true);
    voice.gain.gain.setTargetAtTime(this.volumeOf(id, variation), now, LOOP_SMOOTHING);
    voice.source.playbackRate.setTargetAtTime(pitch, now, LOOP_SMOOTHING);
    this.loops.set(id, voice);
  }

  private volumeOf(id: Id, { volume = 1 }: SoundVariation): number {
    return this.tuning[id].volume * volume;
  }

  private startVoice(id: Id, volume: number, pitch: number, loop: boolean): Voice {
    const source = this.context.createBufferSource();
    source.buffer = this.buffers.get(id) ?? null;
    source.playbackRate.value = pitch;
    source.loop = loop;
    const gain = this.context.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(this.output);
    source.start();
    return { source, gain };
  }
}
