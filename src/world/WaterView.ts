import { Color, Mesh, MeshPhongMaterial, PlaneGeometry } from 'three';
import type { WaterData } from './roomData';

/** Metres between two corners of the surface, if the room file does not say it. */
const CELL = 3;
const WAVES = `
  float waveAt(vec2 at) {
    return sin(at.x * 0.31 + seconds * 0.9) * 0.13 + sin(at.y * 0.43 - seconds * 1.15 + at.x * 0.12) * 0.11
      + sin((at.x + at.y) * 0.83 + seconds * 1.7) * 0.05;
  }
`;

/** Water with slow waves that glitters in the sun. Drawn by the graphics card, so it costs little. */
export class WaterView {
  readonly mesh: Mesh<PlaneGeometry, MeshPhongMaterial>;
  private readonly seconds = { value: 0 };

  constructor({ at, size, colors, waves = 1, cell = CELL }: WaterData) {
    const [width, depth] = size;
    const shape = new PlaneGeometry(width, depth, Math.ceil(width / cell), Math.ceil(depth / cell)).rotateX(-Math.PI / 2);
    const material = new MeshPhongMaterial({ color: '#ffffff', specular: '#8f8066', shininess: 70, flatShading: true });
    const [deep, light] = colors.map((color) => ({ value: new Color(color) }));
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { seconds: this.seconds, deep, light });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nuniform float seconds;\nvarying float crest;\n${WAVES}`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float wave = waveAt((modelMatrix * vec4(position, 1.0)).xz);
          transformed.y += wave * ${waves.toFixed(2)};
          crest = wave;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 deep;\nuniform vec3 light;\nvarying float crest;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          // Seen at a low angle, water shows the sky more than what is below.
          float facing = 1.0 - abs(dot(normalize(vViewPosition), normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)))));
          diffuseColor.rgb = mix(deep, light, clamp(pow(facing, 3.0) * 0.8 + smoothstep(0.05, 0.28, crest) * 0.3, 0.0, 1.0));`,
        );
    };
    this.mesh = new Mesh(shape, material);
    this.mesh.position.set(...at);
    this.mesh.receiveShadow = true;
  }

  update(seconds: number): void {
    this.seconds.value += seconds;
  }
}
