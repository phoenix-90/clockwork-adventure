import { Mesh, MeshBasicMaterial, Vector3, type Object3D } from 'three';

/** Pictures of a model from the side, for use as CSS masks. */
export interface Silhouette {
  /** The whole model. */
  body: string;
  /** Only the parts that glow. */
  light: string;
  /** Width divided by height. */
  aspect: number;
}

/** Where a point of the model is in the picture: to the right, and down. */
export type SideView = (point: Vector3) => [number, number];

const WIDTH = 520;
const MARGIN = 4;

/** Draws every triangle flat, seen from one side. */
export function drawSilhouette(model: Object3D, view: SideView): Silhouette {
  const body: [number, number][][] = [];
  const light: [number, number][][] = [];
  model.updateMatrixWorld(true);
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const { index, attributes } = part.geometry;
    const count = index ? index.count : attributes.position.count;
    for (let i = 0; i < count; i += 3) {
      const triangle = [i, i + 1, i + 2].map((corner) => {
        const point = new Vector3().fromBufferAttribute(attributes.position, index ? index.getX(corner) : corner);
        return view(point.applyMatrix4(part.matrixWorld));
      });
      body.push(triangle);
      if (part.material instanceof MeshBasicMaterial) light.push(triangle);
    }
  });

  const [left, right, top, bottom] = findEdges(body.flat());
  const scale = (WIDTH - 2 * MARGIN) / (right - left);
  const height = Math.ceil((bottom - top) * scale) + 2 * MARGIN;
  const draw = (triangles: [number, number][][]): string => {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = height;
    const pen = canvas.getContext('2d')!;
    // The thin outline closes the gaps between neighbours.
    pen.lineWidth = 1;
    pen.beginPath();
    for (const triangle of triangles) {
      triangle.forEach(([x, y], i) => {
        const place = [MARGIN + (x - left) * scale, MARGIN + (y - top) * scale] as const;
        if (i === 0) pen.moveTo(...place);
        else pen.lineTo(...place);
      });
      pen.closePath();
      pen.fill();
      pen.stroke();
      pen.beginPath();
    }
    return canvas.toDataURL();
  };
  return { body: draw(body), light: draw(light), aspect: WIDTH / height };
}

function findEdges(points: [number, number][]): [number, number, number, number] {
  const edges: [number, number, number, number] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [x, y] of points) {
    edges[0] = Math.min(edges[0], x);
    edges[1] = Math.max(edges[1], x);
    edges[2] = Math.min(edges[2], y);
    edges[3] = Math.max(edges[3], y);
  }
  return edges;
}
