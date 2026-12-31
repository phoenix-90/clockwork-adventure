import { AdditiveBlending, BufferGeometry, CircleGeometry, Color, Float32BufferAttribute, Mesh, MeshBasicMaterial, Points, PointsMaterial, RingGeometry, Vector3, type Object3D } from 'three';

const STARS = 420;
/** In metres around the camera. Everything here is drawn before the world, so it is always behind it. */
const FAR = 60;
const BEHIND = { fog: false, depthTest: false, depthWrite: false } as const;
const STAR_COLORS = ['#ffffff', '#cfd9ff', '#ffe9c8'];
const MOON_SIZE = 5;
const HALO_SIZE = 24;
const MOON = new Color('#fff3d6');
const HALO = new Color('#5a6cb0');

/** Stars and a full moon, for levels in the night. `moon` is the way to it. */
export function createNightSky(moon: Vector3): Object3D[] {
  const stars = new BufferGeometry();
  const places: number[] = [];
  const colors: number[] = [];
  for (let i = 0; i < STARS; i++) {
    // Evenly over the upper half of a ball, the same ones every time.
    const up = ((i + 0.5) / STARS) * 1.1 - 0.1;
    const angle = i * 2.39996 + Math.sin(i * 12.9898) * 1.7;
    const level = Math.sqrt(1 - up ** 2);
    places.push(Math.cos(angle) * level * FAR, up * FAR, Math.sin(angle) * level * FAR);
    const { r, g, b } = new Color(STAR_COLORS[i % 3]).multiplyScalar(0.25 + 0.75 * Math.abs(Math.sin(i * 78.233)) ** 2);
    colors.push(r, g, b);
  }
  stars.setAttribute('position', new Float32BufferAttribute(places, 3));
  stars.setAttribute('color', new Float32BufferAttribute(colors, 3));
  const points = new Points(stars, new PointsMaterial({ ...BEHIND, size: 2.4, sizeAttenuation: false, vertexColors: true, blending: AdditiveBlending }));

  const halo = new RingGeometry(MOON_SIZE * 0.9, HALO_SIZE, 48, 10);
  const { position } = halo.attributes;
  // It fades away softly.
  const light = Array.from({ length: position.count }, (_, i) => HALO.clone().multiplyScalar(Math.max(0, 1 - Math.hypot(position.getX(i), position.getY(i)) / HALO_SIZE) ** 2.5).toArray());
  halo.setAttribute('color', new Float32BufferAttribute(light.flat(), 3));
  const glow = new Mesh(halo, new MeshBasicMaterial({ ...BEHIND, vertexColors: true, blending: AdditiveBlending }));
  const disc = new Mesh(new CircleGeometry(MOON_SIZE, 48), new MeshBasicMaterial({ ...BEHIND, color: MOON }));
  for (const mesh of [glow, disc]) {
    mesh.position.copy(moon).setLength(FAR);
    mesh.lookAt(0, 0, 0);
  }

  return [points, glow, disc].map((object, i) => {
    object.renderOrder = -0.9 + i * 0.1;
    object.frustumCulled = false;
    object.updateMatrixWorld();
    const own = new Vector3().setFromMatrixPosition(object.matrixWorld);
    object.onBeforeRender = (_renderer, _scene, camera) => {
      object.matrixWorld.setPosition(new Vector3().setFromMatrixPosition(camera.matrixWorld).add(own));
      object.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, object.matrixWorld);
    };
    return object;
  });
}
