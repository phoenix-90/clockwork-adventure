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
import { createNightSky } from './NightSky';
import type { MaterialLibrary } from './MaterialLibrary';
import { centreOf, toRotation, toVector, type RoomData, type Triple } from './roomData';
import { createSafeZoneCurtain } from './safeZoneCurtain';
import { ballShape, boxShape, cogShape, cylinderShape, propellerShapes, taperShape } from './shapes';
import { SignView } from './signs';
import { SmokeView } from './SmokeView';
import { WaterView } from './WaterView';

/** Pixels along each side of the picture that holds the shadows. More is sharper but slower. */
const SHADOW_RESOLUTION = 4096;
/** Lets room files use small, easy numbers for lamp brightness. */
const LAMP_POWER = 100;
/** Inside of what the cameras can see, and it moves along with them. */
const SKY_RADIUS = 50;
/** The shadows of the open field reach this far around you, in metres. They would be blurry on all of it. */
const FIELD_SHADOWS = 78;
/** From high up they reach further: this much for each of these steps upwards, in metres. */
const HIGH_SHADOWS = { step: 40, more: 34, most: 3 };
/** The sky of a place takes over between these shares of its radius. */
const PLACE_SKY = [1, 1.35];
/** Between these heights above the ground you see further and further, up to this many times. */
const HIGH_VIEW = { from: 12, to: 90, times: 1.9 };
/** The stands around an open arena, which throw their shadows on it. */
const STANDS = new Vector3(40, 0, 40);
/** The middle of them is this far ahead of you. */
const SHADOWS_AHEAD = 30;
/** The sky changes between these distances from the edge of the field. Negative is still in the hall. */
const SKY_CHANGES = [-3, 14];
/** The wall between the room and the field is this wide. */
const FIELD_WALL = 2;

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
  | 'field' | 'arena'
  | 'water'
> & Pick<RoomData, 'train'>;

/** The parts of a room that stand still. */
type StillParts = Partial<Pick<RoomData, 'boxes' | 'cylinders' | 'tapers' | 'balls' | 'hulls' | 'balloons' | 'rings'>>;
const STILL_LISTS = ['boxes', 'cylinders', 'tapers', 'balls', 'hulls', 'balloons', 'rings'] as const;
/** The station is this far away until the train gets near it. */
const FAR_AHEAD = 2000;

/** Everything you can see of a room. Collision is in roomColliders.ts. */
export class RoomView {
  /** What stays behind when a train leaves, and the station where it stops. */
  readonly platform = new Group();
  private readonly station = new Group();
  private readonly solids = new Group();
  private readonly platformSolids = new Group();
  private readonly stationSolids = new Group();
  /** Lamps and curtains of light, which stay when the shapes are made again. */
  private readonly lights = new Group();
  private readonly spinning: { mesh: Mesh; spin: number }[] = [];
  private readonly sun: DirectionalLight;
  private readonly daylight: HemisphereLight;
  private readonly fog: Fog;
  private readonly smoke: SmokeView[];
  private readonly signs: SignView[];
  private readonly water: WaterView[];
  private readonly background: Color;
  private readonly dome: SkyDome | null;
  /** Where the shadows are cast in the room next to the field, or in the whole room. */
  private readonly hallShadows: ShadowBox;
  private viewDistance = 100;
  /** From 0 (in the room) to 1 (out in the open field). */
  private outside = 0;
  /** How many times further you see because you are high up. */
  private overview = 1;
  private shapeDetail: ShapeDetail | null = null;

  constructor(
    private readonly room: RoomLook,
    private readonly materials: MaterialLibrary,
    scene: Scene,
  ) {
    const { sky } = room;
    this.fog = new Fog(sky.color, 1, 100);
    this.background = new Color(sky.color);
    scene.background = this.background;
    scene.fog = this.fog;
    this.dome = sky.top || room.field ? new SkyDome(sky.color, sky.top ?? sky.color) : null;
    if (this.dome) scene.add(this.dome.mesh);
    if (sky.night) scene.add(...createNightSky(toVector(room.sun.from)));

    const ash = room.smoke.filter(({ kind }) => kind === 'ash');
    const steam = room.smoke.filter(({ kind }) => !kind);
    this.smoke = [...(steam.length > 0 ? [new SmokeView(steam, 'steam')] : []), ...(ash.length > 0 ? [new SmokeView(ash, 'ash')] : [])];
    for (const { mesh } of this.smoke) scene.add(mesh);
    this.water = room.water.map((data) => new WaterView(data));
    for (const { mesh } of this.water) scene.add(mesh);
    this.signs = room.signs.map((sign) => new SignView(sign));
    this.sun = this.createSun();
    const { arena } = room;
    this.hallShadows = this.shadowsAround(arena && room.field ? boxOf(arena.at, arena.size).expandByVector(STANDS) : boundsOf(room));
    this.castShadows(this.hallShadows);
    this.daylight = new HemisphereLight(sky.light, sky.ground, sky.brightness);
    this.platform.add(this.platformSolids);
    this.station.add(this.stationSolids);
    this.station.position.z = -FAR_AHEAD;
    for (const lamp of room.lamps) this.homeOf(lamp).add(createLamp(lamp));
    for (const zone of room.safeZones) this.homeOf(zone).add(createSafeZoneCurtain(zone));
    scene.add(
      this.solids,
      this.lights,
      this.platform,
      this.station,
      this.sun,
      this.sun.target,
      this.daylight,
      ...this.signs.map(({ group }) => group),
    );
  }

  applySettings(settings: Readonly<SettingsData>): void {
    this.sun.castShadow = settings.shadows;
    this.viewDistance = settings.viewDistance;
    this.setFog();
    if (settings.shapeDetail !== this.shapeDetail) this.rebuild(settings.shapeDetail);
  }

  /** Writes the keys of the player on the signs. */
  nameKeys(nameOf: (action: string) => string): void {
    for (const sign of this.signs) sign.nameKeys(nameOf);
  }

  animate(seconds: number): void {
    for (const smoke of this.smoke) smoke.update(seconds);
    for (const water of this.water) water.update(seconds);
    for (const { mesh, spin } of this.spinning) {
      mesh.rotateZ(MathUtils.degToRad(spin) * seconds);
    }
  }

  /** `travelled` is how far a train is from the platform, and `remaining` how far from where it stops. */
  passBy(travelled: number, remaining: number): void {
    this.platform.position.z = Math.min(FAR_AHEAD, travelled);
    this.station.position.z = -Math.min(FAR_AHEAD, remaining);
  }

  /**
   * Call for every picture in a room with an open field. `eyes` is where you are, `way` where you look, and
   * `floor` the height of what is below you.
   */
  goOutside(eyes: Vector3, way: Vector3, floor: number): void {
    const { field, sky } = this.room;
    if (!field) return;
    const edge = field.at[0] + field.size[0] / 2;
    const outside = MathUtils.smoothstep(edge - eyes.x, SKY_CHANGES[0], SKY_CHANGES[1]);
    const overview = MathUtils.lerp(1, HIGH_VIEW.times, MathUtils.smoothstep(eyes.y - field.at[1], HIGH_VIEW.from, HIGH_VIEW.to));
    const horizon = new Color(sky.color).lerp(new Color(field.sky.color), outside);
    const top = new Color(sky.top ?? sky.color).lerp(new Color(field.sky.top), outside);
    let light = 1;
    for (const place of field.places) {
      const distance = Math.hypot(eyes.x - place.at[0], eyes.z - place.at[2]) / place.radius;
      const share = 1 - MathUtils.smoothstep(distance, PLACE_SKY[0], PLACE_SKY[1]);
      horizon.lerp(new Color(place.sky.color), share);
      top.lerp(new Color(place.sky.top), share);
      light = MathUtils.lerp(light, place.sky.light ?? 1, share);
    }
    this.sun.intensity = this.room.sun.brightness * light;
    this.daylight.intensity = sky.brightness * light;
    if (outside < 0.5 && this.outside !== outside) this.castShadows(this.hallShadows);
    if (!horizon.equals(this.background)) this.dome?.paint(horizon, top);
    this.outside = outside;
    this.overview = overview;
    this.background.copy(horizon);
    this.fog.color.copy(horizon);
    this.setFog();
    if (outside >= 0.5) this.castShadows(this.room.arena ? this.hallShadows : this.shadowsNear(eyes, way, floor));
  }

  private setFog(): void {
    const distance = this.viewDistance * MathUtils.lerp(1, (this.room.field?.clearView ?? 1) * this.overview, this.outside);
    this.fog.near = distance * 0.35;
    this.fog.far = distance;
  }

  private rebuild(detail: ShapeDetail): void {
    this.shapeDetail = detail;
    const groups = [this.solids, this.platformSolids, this.stationSolids];
    for (const group of groups) {
      for (const child of group.children) (child as Mesh).geometry.dispose();
      group.clear();
    }
    this.spinning.length = 0;

    const { room } = this;
    for (const group of groups) {
      const parts = Object.fromEntries(STILL_LISTS.map((list) => [list, (room[list] as Movable[]).filter((part) => this.solidsOf(part) === group)])) as StillParts;
      for (const [material, shapes] of collectStillShapes(parts, detail)) {
        this.addMesh(mergeGeometries(shapes), material, group);
        for (const shape of shapes) shape.dispose();
      }
    }
    for (const cog of room.cogs) this.addSpinning(cogShape(cog, detail), cog);
    for (const propeller of room.propellers) {
      this.addSpinning(mergeGeometries(propellerShapes(propeller)), propeller);
    }
  }

  private isLeftBehind({ at }: Movable): boolean {
    return this.room.train !== undefined && at[2] > this.room.train.platform;
  }

  private solidsOf(part: Movable): Group {
    if (part.station) return this.stationSolids;
    return this.isLeftBehind(part) ? this.platformSolids : this.solids;
  }

  private homeOf(part: Movable): Group {
    if (part.station) return this.station;
    return this.isLeftBehind(part) ? this.platform : this.lights;
  }

  private addSpinning(shape: BufferGeometry, part: Spinning): void {
    const { at, turn, spin, material } = part;
    const mesh = this.addMesh(shape, material, this.solidsOf(part));
    mesh.position.copy(toVector(at));
    mesh.quaternion.copy(toRotation(turn));
    this.spinning.push({ mesh, spin });
  }

  private addMesh(geometry: BufferGeometry, material: string, group: Group): Mesh {
    const mesh = new Mesh(geometry, this.materials.get(material));
    mesh.castShadow = this.materials.castsShadow(material);
    mesh.receiveShadow = true;
    if (this.materials.hasHalo(material)) makeGlow(mesh);
    group.add(mesh);
    return mesh;
  }

  private createSun(): DirectionalLight {
    const { color, brightness } = this.room.sun;
    const sun = new DirectionalLight(color, brightness);
    sun.shadow.mapSize.setScalar(SHADOW_RESOLUTION);
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.05;
    return sun;
  }

  private get towardsSun(): Vector3 {
    return toVector(this.room.sun.from).normalize();
  }

  /** Shadows only exist inside the view of the sun. This view fits around a box. */
  private shadowsAround(bounds: Box3): ShadowBox {
    const middle = bounds.getCenter(new Vector3());
    const seenFromSun = seenFrom(this.towardsSun).invert();
    const { x: width, y: height, z: depth } = bounds.clone().translate(middle.clone().negate()).applyMatrix4(seenFromSun).max;
    return { middle, width, height, depth };
  }

  private shadowsNear(eyes: Vector3, way: Vector3, floor: number): ShadowBox {
    // In whole steps, or they would flicker while you rise.
    const steps = MathUtils.clamp(Math.floor((eyes.y - floor) / HIGH_SHADOWS.step), 0, HIGH_SHADOWS.most);
    const size = FIELD_SHADOWS + steps * HIGH_SHADOWS.more;
    const middle = eyes.clone().setY(floor).addScaledVector(way.clone().setY(0).normalize(), SHADOWS_AHEAD);
    // Whole pixels only, or the edges of all shadows would flicker while you walk.
    const pixel = (2 * size) / SHADOW_RESOLUTION;
    const view = seenFrom(this.towardsSun);
    middle.applyMatrix4(view.clone().invert());
    middle.set(Math.round(middle.x / pixel) * pixel, Math.round(middle.y / pixel) * pixel, middle.z).applyMatrix4(view);
    return { middle, width: size, height: size, depth: size * 2 };
  }

  private castShadows({ middle, width, height, depth }: ShadowBox): void {
    const { sun } = this;
    sun.target.position.copy(middle);
    sun.position.copy(middle).addScaledVector(this.towardsSun, depth + 1);
    const { camera } = sun.shadow;
    camera.left = -width;
    camera.right = width;
    camera.top = height;
    camera.bottom = -height;
    camera.near = 0;
    camera.far = 2 * depth + 2;
    camera.updateProjectionMatrix();
  }
}

type Spinning = Pick<RoomData['cogs'][number], 'at' | 'turn' | 'spin' | 'material' | 'station'>;
/** What can stay behind or come nearer on a train. */
type Movable = { at: Triple; station?: boolean };

/**
 * Everything that stands still, already in its place and sorted by material. Drawing one big
 * shape for each material is much faster than drawing hundreds of small ones.
 */
export function collectStillShapes({ boxes = [], cylinders = [], tapers = [], balls = [], hulls = [], balloons = [], rings = [] }: StillParts, detail: ShapeDetail): Map<string, BufferGeometry[]> {
  const byMaterial = new Map<string, BufferGeometry[]>();
  const add = (shape: BufferGeometry, material: string, middle: Vector3, turn?: Triple) => {
    shape.applyMatrix4(new Matrix4().compose(middle, toRotation(turn), new Vector3(1, 1, 1)));
    const shapes = byMaterial.get(material) ?? [];
    byMaterial.set(material, shapes);
    shapes.push(shape);
  };
  for (const { at, size, turn, material } of boxes) {
    add(boxShape(size), material, centreOf(at, size[1]), turn);
  }
  for (const { at, radius, height, turn, material } of cylinders) {
    add(cylinderShape(radius, height, detail), material, centreOf(at, height), turn);
  }
  for (const taper of tapers) {
    add(taperShape(taper), taper.material, centreOf(taper.at, taper.size[1]), taper.turn);
  }
  for (const { at, size, turn, material } of balls) {
    add(ballShape(size, detail), material, toVector(at), turn);
  }
  for (const hull of hulls) {
    const middle = centreOf(hull.at, hull.size[1]);
    add(hullShape(hull, detail), hull.material, middle, hull.turn);
    for (const rod of hullTrimShapes(hull, detail)) add(rod, hull.trim, middle, hull.turn);
  }
  for (const balloon of balloons) {
    const middle = toVector(balloon.at);
    add(balloonShape(balloon, detail), balloon.material, middle, balloon.turn);
    for (const rod of balloonRibShapes(balloon, detail)) add(rod, balloon.ribs, middle, balloon.turn);
  }
  for (const ring of rings) {
    add(ringShape(ring, detail), ring.material, toVector(ring.at), ring.turn);
  }
  return byMaterial;
}

/** The part of the world that has shadows, seen from the sun. The sizes are from the middle to the edge. */
interface ShadowBox {
  middle: Vector3;
  width: number;
  height: number;
  depth: number;
}

function boxOf(at: Triple, size: Triple): Box3 {
  return new Box3().setFromCenterAndSize(centreOf(at, size[1]), toVector(size));
}

function seenFrom(direction: Vector3): Matrix4 {
  return new Matrix4().lookAt(direction, new Vector3(), new Vector3(0, 1, 0));
}

/** A ball around the camera that goes from the colour of the horizon to the one of the sky. */
class SkyDome {
  readonly mesh: Mesh<SphereGeometry, MeshBasicMaterial>;

  constructor(horizon: string, top: string) {
    const shape = new SphereGeometry(SKY_RADIUS, 16, 24);
    shape.setAttribute('color', new Float32BufferAttribute(new Float32Array(shape.attributes.position.count * 3), 3));
    this.mesh = new Mesh(
      shape,
      new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthTest: false, depthWrite: false }),
    );
    const { mesh } = this;
    mesh.renderOrder = -1;
    mesh.frustumCulled = false;
    mesh.onBeforeRender = (_renderer, _scene, camera) => {
      mesh.matrixWorld.setPosition(new Vector3().setFromMatrixPosition(camera.matrixWorld));
    };
    this.paint(new Color(horizon), new Color(top));
  }

  paint(horizon: Color, top: Color): void {
    const { position, color } = this.mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const height = MathUtils.smoothstep(position.getY(i) / SKY_RADIUS, 0.02, 0.75);
      const { r, g, b } = horizon.clone().lerp(top, height);
      color.setXYZ(i, r, g, b);
    }
    color.needsUpdate = true;
  }
}

/** A box around everything solid in a room, without the open field. Turned boxes are small, so their turn is ignored. */
function boundsOf(room: RoomLook): Box3 {
  const bounds = new Box3();
  const edge = room.field ? room.field.at[0] + room.field.size[0] / 2 + FIELD_WALL : -Infinity;
  for (const { at, size, solid } of [...room.boxes, ...room.tapers, ...room.hulls]) {
    if (solid === false || at[0] < edge) continue;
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
