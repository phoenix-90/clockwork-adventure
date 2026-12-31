import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { realityCutAt } from '../src/render/realityCut';

const camera = new PerspectiveCamera(70, 16 / 9, 0.1, 1000);
camera.position.set(0, 20, 0);
camera.updateMatrixWorld();
const lineAt = (age: number) => ({ point: new Vector3(0, 20, -80), across: new Vector3(Math.cos(0.35), -Math.sin(0.35), 0), age });

describe('the cut through reality on the screen', () => {
  it('shows nothing before and after it', () => {
    expect(realityCutAt(0, null, 0.5, camera)).toBeNull();
    expect(realityCutAt(0, lineAt(5), 0.5, camera)).toBeNull();
  });

  it('first goes quiet, without a line', () => {
    const cut = realityCutAt(0.5, null, 0.5, camera)!;
    expect(cut.hush).toBeGreaterThan(0.3);
    expect(cut.line).toBeNull();
  });

  it('goes through the crosshair, down to the right', () => {
    const { center, way } = realityCutAt(0, lineAt(0.1), 0.5, camera)!.line!;
    expect(center.x).toBeCloseTo(0.5);
    expect(center.y).toBeCloseTo(0.5);
    expect(way.x).toBeCloseTo(Math.cos(0.35));
    expect(way.y).toBeCloseTo(-Math.sin(0.35));
  });

  it('moves both halves apart, and snaps them back with a light', () => {
    const at = (age: number) => realityCutAt(0, lineAt(age), 0.5, camera)!;
    expect(at(0.02).line!.slide).toBe(0);
    expect(at(0.45).line!.slide).toBeGreaterThan(0.05);
    expect(at(0.6).line!.slide).toBe(0);
    expect(at(0.51).line!.burst).toBeGreaterThan(at(0.45).line!.burst + 0.4);
    expect(at(0.9).hush).toBe(0);
  });
});
