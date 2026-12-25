import {
  Box3,
  Color,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  PointLight,
  Vector3,
  type BufferGeometry,
  type Scene,
} from 'three';
import type { SettingsData, ShapeDetail } from '../core/Settings';
import { makeGlow } from '../render/glow';
import type { MaterialLibrary } from './MaterialLibrary';
import { centreOf, toRotation, toVector, type RoomData } from './roomData';
import { createSafeZoneCurtain } from './safeZoneCurtain';
import { boxShape, cogShape, cylinderShape } from './shapes';
import { createSign } from './signs';

/** Pixels along each side of the picture that holds the shadows. More is sharper but slower. */
const SHADOW_RESOLUTION = 4096;
/** Lets room files use small, easy numbers for lamp brightness. */
const LAMP_POWER = 100;

/** The parts of a room that `RoomView` draws. */
export type RoomLook = Pick<
  RoomData,
  'sky' | 'sun' | 'boxes' | 'cylinders' | 'cogs' | 'lamps' | 'signs' | 'safeZones'
>;

/** Everything you can see of a room. Collision is in roomColliders.ts. */
export class RoomView {
  private readonly solids = new Group();
  private readonly cogs: { mesh: Mesh; spin: number }[] = [];
  private readonly sun: DirectionalLight;
  private readonly fog: Fog;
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

    this.sun = this.createSun();
    scene.add(
      this.solids,
      this.sun,
      this.sun.target,
      new HemisphereLight(sky.light, sky.ground, sky.brightness),
      ...room.lamps.map(createLamp),
      ...room.signs.map(createSign),
      ...room.safeZones.map(createSafeZoneCurtain),
    );
  }

  applySettings(settings: Readonly<SettingsData>): void {
    this.sun.castShadow = settings.shadows;
    this.fog.near = settings.viewDistance * 0.35;
    this.fog.far = settings.viewDistance;
    if (settings.shapeDetail !== this.shapeDetail) this.rebuild(settings.shapeDetail);
  }

  animate(seconds: number): void {
    for (const { mesh, spin } of this.cogs) {
      mesh.rotateZ(MathUtils.degToRad(spin) * seconds);
    }
  }

  private rebuild(detail: ShapeDetail): void {
    this.shapeDetail = detail;
    for (const child of this.solids.children) (child as Mesh).geometry.dispose();
    this.solids.clear();
    this.cogs.length = 0;

    for (const box of this.room.boxes) {
      const mesh = this.addMesh(boxShape(box.size), box.material);
      mesh.position.copy(centreOf(box.at, box.size[1]));
      mesh.quaternion.copy(toRotation(box.turn));
    }
    for (const cylinder of this.room.cylinders) {
      const { radius, height } = cylinder;
      const mesh = this.addMesh(cylinderShape(radius, height, detail), cylinder.material);
      mesh.position.copy(centreOf(cylinder.at, height));
      mesh.quaternion.copy(toRotation(cylinder.turn));
    }
    for (const cog of this.room.cogs) {
      const mesh = this.addMesh(cogShape(cog, detail), cog.material);
      mesh.position.copy(toVector(cog.at));
      mesh.quaternion.copy(toRotation(cog.turn));
      this.cogs.push({ mesh, spin: cog.spin });
    }
  }

  private addMesh(geometry: BufferGeometry, material: string): Mesh {
    const mesh = new Mesh(geometry, this.materials.get(material));
    mesh.castShadow = this.materials.castsShadow(material);
    mesh.receiveShadow = true;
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

/** A box around everything solid in a room. Turned boxes are small, so their turn is ignored. */
function boundsOf(room: RoomLook): Box3 {
  const bounds = new Box3();
  for (const { at, size } of room.boxes) {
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
