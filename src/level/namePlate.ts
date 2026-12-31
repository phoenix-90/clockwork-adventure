import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { makeGlow } from '../render/glow';
import type { MaterialLibrary } from '../world/MaterialLibrary';
import { boxShape } from '../world/shapes';

export const PLATE_HEIGHT = 1.1;
const EDGE = 0.09;
const DEPTH = 0.16;
const PIXELS_PER_METRE = 220;
/** Parts of the height of the plate: how large each line is, and how far down its middle is. */
const LAYOUTS = {
  one: [{ size: 0.66, middle: 0.53 }],
  two: [
    { size: 0.29, middle: 0.24 },
    { size: 0.48, middle: 0.66 },
  ],
};

/** A dark plate with a brass edge and golden letters. Its back is at 0, and it faces +Z. */
export function createNamePlate(lines: string[], width: number, materials: MaterialLibrary): Group {
  const edge = new Mesh(boxShape([width, PLATE_HEIGHT, DEPTH]), materials.get('brass'));
  edge.position.z = DEPTH / 2;
  edge.castShadow = true;
  const [innerWidth, innerHeight] = [width - 2 * EDGE, PLATE_HEIGHT - 2 * EDGE];
  const text = new Mesh(
    new PlaneGeometry(innerWidth, innerHeight),
    new MeshBasicMaterial({ map: drawLines(lines, innerWidth, innerHeight), fog: false }),
  );
  text.position.z = DEPTH + 0.01;
  return new Group().add(edge, makeGlow(text));
}

function drawLines(lines: string[], width: number, height: number): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * PIXELS_PER_METRE);
  canvas.height = Math.round(height * PIXELS_PER_METRE);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw text for name plates');

  context.fillStyle = '#160e0a';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#ffcf70';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const layout = lines.length > 1 ? LAYOUTS.two : LAYOUTS.one;
  layout.forEach(({ size, middle }, i) => {
    context.font = `bold ${Math.round(size * canvas.height)}px Georgia, serif`;
    // The last number makes long names narrower, so that they always fit.
    context.fillText(lines[i], canvas.width / 2, middle * canvas.height, canvas.width * 0.92);
  });

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
