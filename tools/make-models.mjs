// Creates the first version of the models in assets/models. For every model:
//   .bbmodel  the Blockbench project, for editing
//   .glb      what the game loads, exported from the project
// Existing models are kept, so your own work is never overwritten.
// Run with: node tools/make-models.mjs
// Add "--replace name" to make one model from scratch again.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { models } from './model-shapes.mjs';
import { encodePng, noise, shade } from './png.mjs';

const UNITS_PER_METRE = 16;
const TEXTURE_SIZE = 64;
const CELL = 8;
const CELLS_PER_ROW = TEXTURE_SIZE / CELL;
const outputDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'models');

/** The four corners of each face, as [x, y, z] choices of 0 (from) or 1 (to). */
const FACES = {
  north: { normal: [0, 0, -1], corners: [[1, 1, 0], [0, 1, 0], [0, 0, 0], [1, 0, 0]] },
  east: { normal: [1, 0, 0], corners: [[1, 1, 1], [1, 1, 0], [1, 0, 0], [1, 0, 1]] },
  south: { normal: [0, 0, 1], corners: [[0, 1, 1], [1, 1, 1], [1, 0, 1], [0, 0, 1]] },
  west: { normal: [-1, 0, 0], corners: [[0, 1, 0], [0, 1, 1], [0, 0, 1], [0, 0, 0]] },
  up: { normal: [0, 1, 0], corners: [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]] },
  down: { normal: [0, -1, 0], corners: [[0, 0, 1], [1, 0, 1], [1, 0, 0], [0, 0, 0]] },
};

/** All boxes of a part. A group can contain boxes and other groups. */
function boxesOf(part) {
  return part.boxes ? part.boxes.flatMap(boxesOf) : [part];
}

/** A shape with `faces` is a mesh, everything else is a box. */
const isMesh = (shape) => shape.faces !== undefined;

/** Faces that meet at a flatter angle than this look like one round surface. */
const SMOOTH_ANGLE = Math.cos((50 * Math.PI) / 180);

const minus = (a, b) => a.map((value, i) => value - b[i]);
const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalize = (a) => a.map((value) => value / (Math.hypot(...a) || 1));

/** For every corner of every face, the direction in which the surface looks there. */
function smoothNormals({ points, faces, hard }) {
  const facing = faces.map((face) => {
    const [a, b, c, d = a] = face.map((i) => points[i]);
    return normalize(cross(minus(c, a), minus(d === a ? b : d, d === a ? a : b)).map((v) => (d === a ? -v : v)));
  });
  // Plates with hard edges: every face looks one way.
  if (hard) return faces.map((face, i) => face.map(() => facing[i]));
  const around = points.map(() => []);
  faces.forEach((face, i) => face.forEach((point) => around[point].push(facing[i])));
  return faces.map((face, i) =>
    face.map((point) => {
      const alike = around[point].filter((other) => dot(other, facing[i]) > SMOOTH_ANGLE);
      return normalize([0, 1, 2].map((axis) => alike.reduce((sum, normal) => sum + normal[axis], 0)));
    }),
  );
}

/** One texture cell per colour. Paint a cell to recolour everything that uses it. */
function createPalette(parts) {
  const boxes = parts.flatMap(boxesOf);
  const colors = [...new Map(boxes.map((box) => [String(box.color), box.color])).values()];
  const cellOf = (x, y) => Math.floor(y / CELL) * CELLS_PER_ROW + Math.floor(x / CELL);
  const png = encodePng(TEXTURE_SIZE, (x, y) => {
    const color = colors[cellOf(x, y)];
    if (!color) return [40, 40, 40];
    const onEdge = x % CELL === CELL - 1 || y % CELL === CELL - 1;
    return shade(color, (onEdge ? 0.82 : 0.94) + noise(x, y, 3) * 0.1);
  });
  const uvOf = (box) => {
    const cell = colors.indexOf(colors.find((color) => String(color) === String(box.color)));
    const left = (cell % CELLS_PER_ROW) * CELL;
    const top = Math.floor(cell / CELLS_PER_ROW) * CELL;
    return [left, top, left + CELL, top + CELL];
  };
  return { png, uvOf };
}

/** A fixed id per element, so running this tool again gives the same file. */
function stableId(text) {
  const hex = createHash('sha256').update(text).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function toBlockbench(name, parts, palette) {
  const elements = [];
  const tidy = (value) => Number(value.toFixed(3));
  const addMesh = (mesh) => {
    const uuid = stableId(`${name}/mesh/${elements.length}`);
    const [left, top, right, bottom] = palette.uvOf(mesh);
    const key = (i) => `v${i}`;
    const uvAt = ([u, v]) => [left + u * (right - left), top + v * (bottom - top)].map(tidy);
    elements.push({
      name: mesh.name,
      type: 'mesh',
      uuid,
      export: true,
      visibility: true,
      locked: false,
      color: 0,
      shading: mesh.hard ? 'flat' : 'smooth',
      origin: mesh.origin.map(tidy),
      rotation: mesh.rotation ?? [0, 0, 0],
      vertices: Object.fromEntries(mesh.points.map((point, i) => [key(i), minus(point, mesh.origin).map(tidy)])),
      faces: Object.fromEntries(
        mesh.faces.map((face, i) => [
          `f${i}`,
          { vertices: face.map(key), uv: Object.fromEntries(face.map((point) => [key(point), uvAt(mesh.uvs[point])])), texture: 0 },
        ]),
      ),
    });
    return uuid;
  };
  const addBox = (box) => {
    if (isMesh(box)) return addMesh(box);
    const uuid = stableId(`${name}/box/${elements.length}`);
    const uv = palette.uvOf(box);
    elements.push({
      name: box.name,
      type: 'cube',
      uuid,
      box_uv: false,
      rescale: false,
      locked: false,
      autouv: 0,
      color: 0,
      from: box.from,
      to: box.to,
      origin: box.origin ?? [0, 0, 0],
      rotation: box.rotation ?? [0, 0, 0],
      faces: Object.fromEntries(Object.keys(FACES).map((face) => [face, { uv, texture: 0 }])),
    });
    return uuid;
  };
  const addPart = (part, parentPath) => {
    if (!part.boxes) return addBox(part);
    const path = `${parentPath}/${part.name}`;
    return {
      name: part.name,
      origin: part.pivot,
      rotation: [0, 0, 0],
      color: 0,
      uuid: stableId(path),
      export: true,
      isOpen: true,
      locked: false,
      visibility: true,
      autouv: 0,
      children: part.boxes.map((child) => addPart(child, path)),
    };
  };
  const outliner = parts.map((part) => addPart(part, `${name}/group`));
  return {
    meta: { format_version: '4.10', model_format: 'free', box_uv: false },
    name,
    resolution: { width: TEXTURE_SIZE, height: TEXTURE_SIZE },
    elements,
    outliner,
    textures: [
      {
        name: `${name}.png`,
        id: '0',
        uuid: stableId(`${name}/texture`),
        width: TEXTURE_SIZE,
        height: TEXTURE_SIZE,
        uv_width: TEXTURE_SIZE,
        uv_height: TEXTURE_SIZE,
        visible: true,
        internal: true,
        saved: false,
        source: `data:image/png;base64,${palette.png.toString('base64')}`,
      },
    ],
  };
}

function toGlb(name, parts, palette) {
  const chunks = [];
  const gltf = {
    asset: { version: '2.0', generator: 'make-models.mjs' },
    scene: 0,
    scenes: [{ name, nodes: [] }],
    nodes: [],
    meshes: [],
    accessors: [],
    bufferViews: [],
    buffers: [],
    images: [],
    textures: [{ source: 0, sampler: 0 }],
    samplers: [{ magFilter: 9728, minFilter: 9728 }],
    materials: [
      {
        name,
        pbrMetallicRoughness: {
          baseColorTexture: { index: 0 },
          metallicFactor: 0,
          roughnessFactor: 1,
        },
      },
    ],
  };

  const addBytes = (bytes) => {
    const byteOffset = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const padding = Buffer.alloc((4 - (bytes.length % 4)) % 4);
    chunks.push(bytes, padding);
    return gltf.bufferViews.push({ buffer: 0, byteOffset, byteLength: bytes.length }) - 1;
  };
  const addNumbers = (rows, type, extra = {}) => {
    const bufferView = addBytes(Buffer.from(new Float32Array(rows.flat()).buffer));
    const accessor = { bufferView, componentType: 5126, count: rows.length, type, ...extra };
    return gltf.accessors.push(accessor) - 1;
  };
  const metres = (point, relativeTo) =>
    point.map((value, i) => (value - relativeTo[i]) / UNITS_PER_METRE);

  /** `indices` counts the triangles through `positions`. */
  const addShape = (shape, { positions, normals, uvs, indices }, parentPivot) => {
    const indexView = addBytes(Buffer.from(new Uint16Array(indices).buffer));
    const indexAccessor =
      gltf.accessors.push({
        bufferView: indexView,
        componentType: 5123,
        count: indices.length,
        type: 'SCALAR',
      }) - 1;
    const attributes = {
      POSITION: addNumbers(positions, 'VEC3', {
        min: positions.reduce((a, b) => a.map((v, i) => Math.min(v, b[i]))).map(Math.fround),
        max: positions.reduce((a, b) => a.map((v, i) => Math.max(v, b[i]))).map(Math.fround),
      }),
      NORMAL: addNumbers(normals, 'VEC3'),
      TEXCOORD_0: addNumbers(uvs, 'VEC2'),
    };
    const mesh =
      gltf.meshes.push({
        name: shape.name,
        primitives: [{ material: 0, indices: indexAccessor, attributes }],
      }) - 1;
    return (
      gltf.nodes.push({
        name: shape.name,
        mesh,
        translation: metres(shape.origin ?? [0, 0, 0], parentPivot),
        ...(shape.rotation && { rotation: toQuaternion(shape.rotation) }),
      }) - 1
    );
  };

  const addMesh = (mesh, parentPivot) => {
    const [left, top, right, bottom] = palette.uvOf(mesh).map((value) => value / TEXTURE_SIZE);
    const corners = mesh.faces.flat();
    let first = 0;
    const indices = mesh.faces.flatMap((face) => {
      const triangles = face.slice(2).flatMap((_, i) => [first, first + i + 1, first + i + 2]);
      first += face.length;
      return triangles;
    });
    const shape = {
      positions: corners.map((i) => metres(mesh.points[i], mesh.origin)),
      normals: smoothNormals(mesh).flat(),
      uvs: corners.map((i) => [left + mesh.uvs[i][0] * (right - left), top + mesh.uvs[i][1] * (bottom - top)]),
      indices,
    };
    return addShape(mesh, shareCorners(shape), parentPivot);
  };

  const addBox = (box, parentPivot) => {
    if (isMesh(box)) return addMesh(box, parentPivot);
    const origin = box.origin ?? [0, 0, 0];
    const corners = [metres(box.from, origin), metres(box.to, origin)];
    const [left, top, right, bottom] = palette.uvOf(box).map((value) => value / TEXTURE_SIZE);
    const faces = Object.values(FACES);
    const positions = faces.flatMap((face) =>
      face.corners.map((corner) => corner.map((pick, axis) => corners[pick][axis])),
    );
    // Corners are listed clockwise from outside, but glTF wants counter-clockwise.
    const indices = faces.flatMap((_, i) => [0, 2, 1, 0, 3, 2].map((corner) => i * 4 + corner));
    const normals = faces.flatMap((face) => Array(4).fill(face.normal));
    const uvs = faces.flatMap(() => [[left, top], [right, top], [right, bottom], [left, bottom]]);
    return addShape(box, { positions, normals, uvs, indices }, parentPivot);
  };

  const addPart = (part, parentPivot) => {
    if (!part.boxes) return addBox(part, parentPivot);
    return (
      gltf.nodes.push({
        name: part.name,
        translation: metres(part.pivot, parentPivot),
        children: part.boxes.map((child) => addPart(child, part.pivot)),
      }) - 1
    );
  };
  gltf.scenes[0].nodes = parts.map((part) => addPart(part, [0, 0, 0]));
  gltf.images.push({ name, mimeType: 'image/png', bufferView: addBytes(palette.png) });

  const binary = Buffer.concat(chunks);
  gltf.buffers.push({ byteLength: binary.length });
  return packGlb(gltf, binary);
}

/** The game takes a shape with this many corners for a box. */
const BOX_CORNERS = 24;

/** Corners that are the same in every way are stored once, which makes the file much smaller. */
function shareCorners({ positions, normals, uvs, indices }) {
  const places = new Map();
  const kept = [];
  const placeOf = positions.map((_, i) => {
    const key = [positions[i], normals[i], uvs[i]].flat().map(Math.fround).join();
    if (!places.has(key)) places.set(key, kept.push(i) - 1);
    return places.get(key);
  });
  if (kept.length === BOX_CORNERS) kept.push(kept[0]);
  const pick = (values) => kept.map((i) => values[i]);
  return { positions: pick(positions), normals: pick(normals), uvs: pick(uvs), indices: indices.map((i) => placeOf[i]) };
}

/** Quaternion for a rotation in degrees: around X first, then Y, then Z, like Blockbench. */
function toQuaternion(degrees) {
  const halves = degrees.map((value) => (value * Math.PI) / 360);
  const [sx, sy, sz] = halves.map(Math.sin);
  const [cx, cy, cz] = halves.map(Math.cos);
  return [
    sx * cy * cz - cx * sy * sz,
    cx * sy * cz + sx * cy * sz,
    cx * cy * sz - sx * sy * cz,
    cx * cy * cz + sx * sy * sz,
  ];
}

function packGlb(gltf, binary) {
  const text = Buffer.from(JSON.stringify(gltf));
  const json = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, ' ')]);
  const header = Buffer.alloc(12);
  header.write('glTF', 0, 'ascii');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + json.length + 8 + binary.length, 8);
  const chunkHeader = (length, type) => {
    const result = Buffer.alloc(8);
    result.writeUInt32LE(length, 0);
    result.write(type, 4, 'ascii');
    return result;
  };
  return Buffer.concat([
    header,
    chunkHeader(json.length, 'JSON'),
    json,
    chunkHeader(binary.length, 'BIN\0'),
    binary,
  ]);
}

const replaceAt = process.argv.indexOf('--replace');
const replaced = replaceAt < 0 ? null : process.argv[replaceAt + 1];
mkdirSync(outputDir, { recursive: true });
for (const [name, parts] of Object.entries(models)) {
  const project = join(outputDir, `${name}.bbmodel`);
  const exported = join(outputDir, `${name}.glb`);
  if (name !== replaced && (existsSync(project) || existsSync(exported))) {
    console.log(`kept    ${name}`);
    continue;
  }
  const palette = createPalette(parts);
  writeFileSync(project, `${JSON.stringify(toBlockbench(name, parts, palette))}\n`);
  writeFileSync(exported, toGlb(name, parts, palette));
  console.log(`created ${name}`);
}
