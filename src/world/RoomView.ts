import {
  Color,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  PointLight,
  type BufferGeometry,
  type Scene,
} from 'three';
import type { SettingsData, ShapeDetail } from '../core/Settings';
import type { MaterialLibrary } from './MaterialLibrary';
import { centreOf, toRotation, toVector, type RoomData } from './roomData';
import { boxShape, cogShape, cylinderShape } from './shapes';
import { createSign } from './signs';

const SHADOW_AREA = 38;
/** Lets room files use small, easy numbers for lamp brightness. */
const LAMP_POWER = 100;

/** Everything you can see of a room. Collision is in roomColliders.ts. */
export class RoomView {
  private readonly solids = new Group();
  private readonly cogs: { mesh: Mesh; spin: number }[] = [];
  private readonly sun: DirectionalLight;
  private readonly fog: Fog;
  private shapeDetail: ShapeDetail | null = null;

  constructor(
    private readonly room: RoomData,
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
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.solids.add(mesh);
    return mesh;
  }

  private createSun(): DirectionalLight {
    const { from, color, brightness } = this.room.sun;
    const sun = new DirectionalLight(color, brightness);
    sun.position.set(...from);
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.05;
    const { camera } = sun.shadow;
    camera.left = -SHADOW_AREA;
    camera.right = SHADOW_AREA;
    camera.top = SHADOW_AREA;
    camera.bottom = -SHADOW_AREA;
    camera.far = 120;
    return sun;
  }
}

function createLamp(data: RoomData['lamps'][number]): Group {
  const bulb = new Mesh(
    new OctahedronGeometry(0.22),
    new MeshBasicMaterial({ color: data.color }),
  );
  const lamp = new Group();
  lamp.add(bulb, new PointLight(data.color, data.brightness * LAMP_POWER, data.range));
  lamp.position.set(...data.at);
  return lamp;
}
