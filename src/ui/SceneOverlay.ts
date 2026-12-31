import { element } from './dom';

export interface SceneStatus {
  /** The name of the boss, while it is shown. */
  title: string | null;
}

/** Longer titles than this are smaller, so that they fit on one line. */
const LONG_TITLE = 20;

/** Black bars for a cut scene, the name of the boss, and how to skip it. */
export class SceneOverlay {
  private readonly title = element('div', 'scene-title');
  private readonly skip = element('div', 'scene-skip');
  readonly root = element('div', 'scene', '', element('div', 'scene-bar'), this.title, element('div', 'scene-bar', '', this.skip));

  nameKey(key: string | null): void {
    this.skip.textContent = key ? `${key}: skip` : '';
  }

  /** Null opens the bars again. */
  update(scene: SceneStatus | null): void {
    this.root.dataset.open = String(scene !== null);
    this.title.dataset.shown = String(Boolean(scene?.title));
    if (!scene?.title) return;
    this.title.textContent = scene.title;
    this.title.dataset.long = String(scene.title.length > LONG_TITLE);
  }
}
