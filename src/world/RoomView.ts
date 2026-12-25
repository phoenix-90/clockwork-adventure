import {
  BackSide,
  Box3,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  Fog,
  Group,
  HemisphereLight,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  PointLight,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
  type Scene,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { SettingsData, ShapeDetail } from '../core/Settings';
import { makeGlow } from '../render/glow';
import { balloonRibShapes, balloonShape, hullShape, hullTrimShapes, ringShape } from './airshipShapes';
import type { MaterialLibrary } from './MaterialLibrary';
import { centreOf, toRotation, toVector, type RoomData, type Triple } from './roomData';
import { createSafeZoneCurtain } from './safeZoneCurtain';
import { ballShape, boxShape, cogShape, cylinderShape, propellerShapes, taperShape } from './shapes';
import { SignView } from './signs';
import { SmokeView } from './SmokeView';

/** Pixels along each side of the picture that holds the shadows. More is sharper but slower. */
const SHADOW_RESOLUTION = 4096;
/** Lets room files use small, easy numbers for lamp brightness. */
const LAMP_POWER = 100;
/** Inside of what the cameras can see, and it moves along with them. */
const SKY_RADIUS = 50;

/** The parts of a room that `RoomView` draws. */
export type RoomLook = Pick<
  RoomData,
  | 'sky'
  | 'sun'
  | 'boxes'
  | 'cylinders'
  | 'tapers'
  | 'balls'
  | 'hulls'
  | 'balloons'
  | 'rings'
  | 'smoke'
  | 'cogs'
  | 'propellers'
  | 'lamps'
  | 'signs'
  | 'safeZones'
>;

/** Everything you can see of a room. Collision is in roomColliders.ts. */
export class RoomView {
  private readonly solids = new Group();
  private readonly spinning: { mesh: Mesh; spin: number }[] = [];
  private readonly sun: DirectionalLight;
  private readonly fog: Fog;
  private readonly smoke: SmokeView | null;
  private readonly signs: SignView[];
  private shapeDetail: ShapeDetail | null = null;

  constructor(
    private readonly room: RoomLook,
    private readonly materials: MaterialLibrary,
    scene: Scene,
  ) {
    const { sky } = room;
    this.fog = new Fog(sky.color, 1, 100);
    scene.background = new Color(sky.color);
    scene.fog = this.fog;
    if (sky.top) scene.add(createSkyDome(sky.color, sky.top));

    this.smoke = room.smoke.length > 0 ? new SmokeView(room.smoke) : null;
    if (this.smoke) scene.add(this.smoke.mesh);
    this.signs = room.signs.map((sign) => new SignView(sign));
    this.sun = this.createSun();
    scene.add(
      this.solids,
      this.sun,
      this.sun.target,
      new HemisphereLight(sky.light, sky.ground, sky.brightness),
      ...room.lamps.map(createLamp),
      ...this.signs.map(({ group }) => group),
      ...room.safeZones.map(createSafeZoneCurtain),
    );
  }

  applySettings(settings: Readonly<SettingsData>): void {
    this.sun.castShadow = settings.shadows;
    this.fog.near = settings.viewDistance * 0.35;
    this.fog.far = settings.viewDistance;
    if (settings.shapeDetail !== this.shapeDetail) this.rebuild(settings.shapeDetail);
  }

  /** Writes the keys of the player on the signs. */
  nameKeys(nameOf: (action: string) => string): void {
    for (const sign of this.signs) sign.nameKeys(nameOf);
  }

  animate(seconds: number): void {
    this.smoke?.update(seconds);
    for (const { mesh, spin } of this.spinning) {
      mesh.rotateZ(MathUtils.degToRad(spin) * seconds);
    }
  }

  private rebuild(detail: ShapeDetail): void {
    this.shapeDetail = detail;
    for (const child of this.solids.children) (child as Mesh).geometry.dispose();
    this.solids.clear();
    this.spinning.length = 0;

    const { room } = this;
    for (const [material, shapes] of collectStillShapes(room, detail)) {
      this.addMesh(mergeGeometries(shapes), material);
      for (const shape of shapes) shape.dispose();
    }
    for (const cog of room.cogs) this.addSpinning(cogShape(cog, detail), cog);
    for (const propeller of room.propellers) {
      this.addSpinning(mergeGeometries(propellerShapes(propeller)), propeller);
    }
  }

  private addSpinning(shape: BufferGeometry, { at, turn, spin, material }: Spinning): void {
    const mesh = this.addMesh(shape, material);
    mesh.position.copy(toVector(at));
    mesh.quaternion.copy(toRotation(turn));
    this.spinning.push({ mesh, spin });
  }

  private addMesh(geometry: BufferGeometry, material: string): Mesh {
    const mesh = new Mesh(geometry, this.materials.get(material));
    mesh.castShadow = this.materials.castsShadow(material);
    mesh.receiveShadow = true;
    if (this.materials.hasHalo(material)) makeGlow(mesh);
    this.solids.add(mesh);
    return mesh;
  }

  private createSun(): DirectionalLight {
    const { from, color, brightness } = this.room.sun;
    const sun = new DirectionalLight(color, brightness);
    sun.shadow.mapSize.setScalar(SHADOW_RESOLUTION);
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.05;

    // Shadows only exist inside the view of the sun, so fit that view around the whole room.
    const bounds = boundsOf(this.room);
    const middle = bounds.getCenter(new Vector3());
    const towardsSun = toVector(from).normalize();
    const seenFromSun = new Matrix4().lookAt(towardsSun, new Vector3(), new Vector3(0, 1, 0)).invert();
    bounds.translate(middle.clone().negate()).applyMatrix4(seenFromSun);
    const { x: halfWidth, y: halfHeight, z: halfDepth } = bounds.max;
    sun.target.position.copy(middle);
    sun.position.copy(middle).addScaledVector(towardsSun, halfDepth + 1);
    const { camera } = sun.shadow;
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.near = 0;
    camera.far = 2 * halfDepth + 2;
    return sun;
  }
}

type Spinning = Pick<RoomData['cogs'][number], 'at' | 'turn' | 'spin' | 'material'>;

/**
 * Everything that stands still, already in its place and sorted by material. Drawing one big
 * shape for each material is much faster than drawing hundreds of small ones.
 */
function collectStillShapes(room: RoomLook, detail: ShapeDetail): Map<string, BufferGeometry[]> {
  const byMaterial = new Map<string, BufferGeometry[]>();
  const add = (shape: BufferGeometry, material: string, middle: Vector3, turn?: Triple) => {
    shape.applyMatrix4(new Matrix4().compose(middle, toRotation(turn), new Vector3(1, 1, 1)));
    const shapes = byMaterial.get(material) ?? [];
    byMaterial.set(material, shapes);
    shapes.push(shape);
  };
  for (const { at, size, turn, material } of room.boxes) {
    add(boxShape(size), material, centreOf(at, size[1]), turn);
  }
  for (const { at, radius, height, turn, material } of room.cylinders) {
    add(cylinderShape(radius, height, detail), material, centreOf(at, height), turn);
  }
  for (const taper of room.tapers) {
    add(taperShape(taper), taper.material, centreOf(taper.at, taper.size[1]), taper.turn);
  }
  for (const { at, size, turn, material } of room.balls) {
    add(ballShape(size, detail), material, toVector(at), turn);
  }
  for (const hull of room.hulls) {
    const middle = centreOf(hull.at, hull.size[1]);
    add(hullShape(hull, detail), hull.material, middle, hull.turn);
    for (const rod of hullTrimShapes(hull, detail)) add(rod, hull.trim, middle, hull.turn);
  }
  for (const balloon of room.balloons) {
    const middle = toVector(balloon.at);
    add(balloonShape(balloon, detail), balloon.material, middle, balloon.turn);
    for (const rod of balloonRibShapes(balloon, detail)) add(rod, balloon.ribs, middle, balloon.turn);
  }
  for (const ring of room.rings) {
    add(ringShape(ring, detail), ring.material, toVector(ring.at), ring.turn);
  }
  return byMaterial;
}

/** A ball around the camera that goes from the colour of the horizon to the one of the sky. */
function createSkyDome(horizon: string, top: string): Mesh {
  const shape = new SphereGeometry(SKY_RADIUS, 16, 24);
  const { position } = shape.attributes;
  const colors: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const height = MathUtils.smoothstep(position.getY(i) / SKY_RADIUS, 0.02, 0.75);
    colors.push(...new Color(horizon).lerp(new Color(top), height).toArray());
  }
  shape.setAttribute('color', new Float32BufferAttribute(colors, 3));
  const dome = new Mesh(
    shape,
    new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthTest: false, depthWrite: false }),
  );
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  dome.onBeforeRender = (_renderer, _scene, camera) => {
    dome.matrixWorld.setPosition(new Vector3().setFromMatrixPosition(camera.matrixWorld));
  };
  return dome;
}

/** A box around everything solid in a room. Turned boxes are small, so their turn is ignored. */
function boundsOf(room: RoomLook): Box3 {
  const bounds = new Box3();
  for (const { at, size, solid } of [...room.boxes, ...room.tapers, ...room.hulls]) {
    if (solid === false) continue;
    bounds.union(new Box3().setFromCenterAndSize(centreOf(at, size[1]), toVector(size)));
  }
  return bounds;
}

function createLamp(data: RoomData['lamps'][number]): Group {
  const bulb = new Mesh(
    new OctahedronGeometry(0.22),
    new MeshBasicMaterial({ color: data.color }),
  );
  const lamp = new Group();
  lamp.add(makeGlow(bulb), new PointLight(data.color, data.brightness * LAMP_POWER, data.range));
  lamp.position.set(...data.at);
  return lamp;
}
