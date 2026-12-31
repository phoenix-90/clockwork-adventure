import { MathUtils, Mesh, type Material, type Object3D } from 'three';

/** How much of you is still to be seen, and how fast you vanish and come back. */
const LEFT = 0.22;
const SPEED = 9;

/** Makes a model see-through while the shadow cloak hides you. */
export class Ghost {
  private hidden = 0;
  private readonly before = new Map<Material, { transparent: boolean; opacity: number }>();

  constructor(private readonly roots: readonly Object3D[]) {}

  update(seconds: number, hides: boolean): void {
    const goal = Number(hides);
    if (this.hidden === goal && goal === 0) return;
    this.hidden = MathUtils.damp(this.hidden, goal, SPEED, seconds);
    if (Math.abs(this.hidden - goal) < 0.01) this.hidden = goal;
    if (this.hidden === 0) this.restore();
    else this.fade();
  }

  private fade(): void {
    const share = MathUtils.lerp(1, LEFT, this.hidden);
    for (const root of this.roots) {
      root.traverse((part) => {
        if (!(part instanceof Mesh)) return;
        for (const material of [part.material].flat() as Material[]) {
          let old = this.before.get(material);
          if (!old) {
            old = { transparent: material.transparent, opacity: material.opacity };
            this.before.set(material, old);
            material.transparent = true;
            material.needsUpdate = true;
          }
          material.opacity = old.opacity * share;
        }
      });
    }
  }

  private restore(): void {
    for (const [material, { transparent, opacity }] of this.before) {
      material.transparent = transparent;
      material.opacity = opacity;
      material.needsUpdate = true;
    }
    this.before.clear();
  }
}
