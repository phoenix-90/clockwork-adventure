import {
  CylinderGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, RingGeometry,
  ShaderMaterial, TorusGeometry, Vector3, ConeGeometry, type Object3D,
} from 'three';
import { STEP_SECONDS } from '../core/GameLoop';
import { makeGlow } from '../render/glow';
import { findPart, type ModelLibrary } from '../render/ModelLibrary';
import type { Puffs } from '../render/Puffs';
import type { Sparks } from '../render/Sparks';
import type { CrownEngine } from './CrownEngine';
import { hookTip, shellAt, type Shell } from './crownAttacks';
import { FLAT_LIGHT, FloorMark } from './FloorMark';
import { ShockWavesView } from './ShockWavesView';

const WAVE_COLOR = '#ffc46a';
const MARKS = { cannon: '#ff8a3a', fire: '#ff4a1e', piston: '#ffd24a', leap: '#ff3a3a' };
const MARK = { line: 0.7, above: 0.25 };
const MOST_WAVES = 5;
const FIRE = ['#fff0b0', '#ffb04a', '#ff6a1e', '#e03a10'];
const DUST = '#c2a473';
const STEAM = '#efe6dc';
const TRAIL_PER_SECOND = 26;
/** Seconds in which a piston shoots up, and in which it goes down again. */
const PISTON_UP = 0.11;
const PISTON_DOWN = 0.35;
const LINKS = 70;
const LINK_LENGTH = 1.7;
const FORWARD = new Vector3(0, 0, 1);
const UP = new Vector3(0, 1, 0);

interface ShellView {
  kind: Shell['kind'];
  model: Object3D;
  mark: FloorMark;
  shell: Shell | null;
}

/** Draws everything that the Crown Engine sends out. */
export class CrownAttacksView {
  readonly parts: Object3D[];
  private readonly waves: ShockWavesView;
  private readonly shells: ShellView[];
  private readonly pistons: { model: Object3D; mark: FloorMark }[];
  private readonly saws: Object3D[];
  private readonly landing: FloorMark;
  private readonly links: InstancedMesh;
  private readonly hook = createHook();
  private readonly beam = new Group();
  private readonly flood: Mesh<RingGeometry, ShaderMaterial>;

  constructor(
    private readonly boss: CrownEngine,
    library: ModelLibrary,
    private readonly fire: Puffs,
    private readonly smoke: Puffs,
    private readonly sparks: Sparks,
  ) {
    const { ring, volley, rain, pistons, leap, flood, beam, model, shellModel, pistonModel } = boss.tuning;
    this.waves = new ShockWavesView(ring, WAVE_COLOR, MOST_WAVES);
    const shellView = (kind: Shell['kind'], radius: number, i: number): ShellView => ({ kind, model: library.create(shellModel), mark: new FloorMark(radius, MARKS[kind], i, MARK), shell: null });
    this.shells = [
      ...Array.from({ length: volley.count + 2 }, (_, i) => shellView('cannon', volley.radius, i)),
      ...Array.from({ length: rain.count + 2 }, (_, i) => shellView('fire', rain.radius, i)),
    ];
    this.pistons = Array.from({ length: pistons.count }, (_, i) => ({ model: library.create(pistonModel), mark: new FloorMark(pistons.radius, MARKS.piston, i, MARK) }));
    this.saws = ['left', 'right'].map((side) => {
      const holder = new Group();
      const saw = findPart(library.create(model), `rotor_saw_${side}`, model).clone(true);
      saw.position.set(0, 0, 0);
      // It flies nearly flat.
      saw.rotation.z = Math.PI / 2 - 0.35;
      return holder.add(saw);
    });
    this.landing = new FloorMark(leap.radius, MARKS.leap, 0, { line: 1.1, above: 0.3 });
    this.links = new InstancedMesh(new TorusGeometry(0.62, 0.2, 6, 10).scale(1, 1.5, 1).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: '#55504e', roughness: 0.5, metalness: 0.7 }), LINKS);
    this.links.instanceMatrix.setUsage(DynamicDrawUsage);
    this.links.frustumCulled = false;
    const jet = (radius: number, end: number, color: string, opacity: number) =>
      new Mesh(new CylinderGeometry(end, radius, 1, 16, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2), new MeshBasicMaterial({ ...FLAT_LIGHT, color, opacity, side: DoubleSide }));
    this.beam.add(jet(0.7, beam.radius * 0.6, '#fff2d8', 0.95), jet(1.3, beam.radius * 1.25, '#ff9a4a', 0.4));
    makeGlow(this.beam);
    this.flood = createFlood(flood.radius - 6, flood.from);
    this.parts = [
      this.waves.mesh, ...this.shells.flatMap(({ model: shell, mark }) => [shell, mark.group]), ...this.pistons.flatMap(({ model: piston, mark }) => [piston, mark.group]),
      ...this.saws, this.landing.group, this.links, this.hook, this.beam, this.flood,
    ];
  }

  update(blend: number, seconds: number, time: number): void {
    this.waves.update(this.boss.waves, blend);
    this.drawShells(blend, seconds, time);
    this.drawPistons(blend);
    this.drawSaws(blend, seconds, time);
    this.drawHook(blend);
    this.drawBeam(seconds, time);
    const { leap, tuning, flooded } = this.boss;
    this.landing.show(leap?.to.clone().setY(this.boss.home.y) ?? null, leap ? leap.age / tuning.leap.flight : 0);
    this.flood.visible = flooded > 0;
    this.flood.position.copy(this.boss.home);
    this.flood.material.uniforms.time.value = time;
    this.flood.material.uniforms.inner.value = tuning.flood.from + (tuning.flood.radius - tuning.flood.from) * flooded;
    if (flooded > 0 && seconds > 0 && Math.random() < 24 * seconds) {
      const angle = Math.random() * 2 * Math.PI;
      const out = tuning.flood.radius + 3 + Math.random() * 14;
      this.fire.add(this.boss.home.clone().add(new Vector3(Math.sin(angle) * out, 0.6, Math.cos(angle) * out)), new Vector3(0, 7 + 6 * Math.random(), 0), FIRE[Math.floor(Math.random() * 3)], 1.8, 0.9);
    }
  }

  private drawShells(blend: number, seconds: number, time: number): void {
    const { boss, shells } = this;
    for (const view of shells) {
      const { shell } = view;
      if (!shell || boss.shells.includes(shell)) continue;
      // It landed, unless the stage ended before.
      if (shell.age >= shell.flightTime) this.explode(shell);
      view.shell = null;
    }
    for (const shell of boss.shells) {
      if (shells.some((view) => view.shell === shell)) continue;
      const free = shells.find((view) => view.kind === shell.kind && !view.shell);
      if (free) free.shell = shell;
    }
    for (const { shell, model, mark } of shells) {
      model.visible = shell !== null && shell.age >= 0;
      mark.show(shell && shell.age >= 0 ? shell.to : null, shell ? shell.age / shell.flightTime : 0);
      if (!shell || shell.age < 0) continue;
      const later = (blend - 1) * STEP_SECONDS;
      const place = shellAt(shell, later);
      const next = shellAt(shell, later + 0.03);
      model.position.copy(place);
      if (next.distanceToSquared(place) > 1e-6) model.quaternion.setFromUnitVectors(FORWARD, place.clone().sub(next).normalize());
      model.rotateZ(time * 6);
      const burns = shell.kind === 'fire';
      if (seconds > 0 && Math.random() < TRAIL_PER_SECOND * seconds) this.fire.add(place, new Vector3(), FIRE[burns ? 2 : 1], burns ? 3 : 1.6, 0.35);
      if (seconds > 0 && Math.random() < TRAIL_PER_SECOND * 0.4 * seconds) this.smoke.add(place, new Vector3(0, 1, 0), '#6b6360', burns ? 2.6 : 2, 0.8);
    }
  }

  private explode({ to, kind }: Shell): void {
    const at = to.clone().setY(to.y + 1);
    FIRE.forEach((color) => this.fire.burst(at, color, 3, 22, kind === 'fire' ? 6.5 : 7.5, 0.5));
    this.smoke.burst(at, '#7a6a58', 4, 12, 7, 1.2);
    this.smoke.burst(at, DUST, 5, 18, 6, 1);
    this.sparks.burst(at, '#ffc987', 10, 26);
  }

  private drawPistons(blend: number): void {
    const { boss, pistons } = this;
    const { warning, stays, height } = boss.tuning.pistons;
    pistons.forEach(({ model, mark }, i) => {
      const piston = boss.pistons[i];
      const age = piston ? piston.age - (1 - blend) * STEP_SECONDS : -1;
      const waits = age < warning;
      mark.show(piston && !piston.harmless && age >= 0 && waits ? piston.at : null, age / warning);
      model.visible = piston !== undefined && !waits;
      if (!piston || waits) return;
      const up = Math.min(1, (age - warning) / PISTON_UP) - Math.max(0, (age - warning - stays + PISTON_DOWN) / PISTON_DOWN);
      model.position.copy(piston.at).y -= (height + 1) * (1 - Math.max(0, up));
      if (age - warning < STEP_SECONDS * 1.5 && up < 0.5) {
        this.smoke.burst(piston.at, DUST, 3, 16, 5, 0.9);
        this.sparks.burst(piston.at, '#ffc987', 5, 20);
      }
    });
  }

  private drawSaws(blend: number, seconds: number, time: number): void {
    const { boss, saws } = this;
    saws.forEach((model, i) => {
      const saw = boss.saws.find(({ side }) => side === (i ? 1 : -1));
      model.visible = saw !== undefined && saw.way >= 0;
      if (!saw || saw.way < 0) return;
      model.position.lerpVectors(saw.previous, saw.position, blend);
      model.rotation.y = time * 24;
      if (seconds > 0) this.sparks.burst(model.position, '#bff4ff', 1, 9);
    });
  }

  private drawHook(blend: number): void {
    const { links, hook: tip, boss } = this;
    const { hook } = boss;
    links.visible = hook !== null;
    tip.visible = hook !== null;
    if (!hook) return;
    const end = hookTip({ ...hook, out: hook.previousOut + (hook.out - hook.previousOut) * blend });
    tip.position.copy(end);
    tip.quaternion.setFromUnitVectors(FORWARD, hook.ahead);
    const way = end.clone().sub(hook.from);
    const length = way.length();
    const turn = new Quaternion().setFromUnitVectors(FORWARD, hook.ahead);
    const matrix = new Matrix4();
    for (let i = 0; i < LINKS; i++) {
      const at = i * LINK_LENGTH;
      const place = end.clone().addScaledVector(hook.ahead, -at);
      // Every second link is turned by a quarter.
      const rolled = turn.clone().multiply(new Quaternion().setFromAxisAngle(FORWARD, i % 2 ? Math.PI / 2 : 0));
      links.setMatrixAt(i, at < length ? matrix.compose(place, rolled, new Vector3(1, 1, 1)) : matrix.makeScale(0, 0, 0));
    }
    links.instanceMatrix.needsUpdate = true;
  }

  private drawBeam(seconds: number, time: number): void {
    const { boss, beam } = this;
    beam.visible = boss.beams;
    if (!beam.visible) return;
    const { from, ahead } = boss.beam;
    const { range } = boss.tuning.beam;
    beam.position.copy(from);
    beam.quaternion.setFromUnitVectors(FORWARD, ahead);
    const wide = 1 + 0.12 * Math.sin(time * 47) + 0.08 * Math.sin(time * 31);
    beam.scale.set(wide, wide, range);
    if (seconds === 0) return;
    const count = Math.floor(170 * seconds + Math.random());
    for (let i = 0; i < count; i++) {
      const place = from.clone().addScaledVector(ahead, Math.random() ** 0.8 * range);
      const aside = new Vector3().randomDirection().multiplyScalar(5).addScaledVector(ahead, 20).addScaledVector(UP, 3);
      if (i % 3) this.smoke.add(place, aside, STEAM, 4.5, 0.7);
      else this.fire.add(place, aside, FIRE[1 + (i % 2)], 2.2, 0.3);
    }
  }
}

function createHook(): Group {
  const metal = new MeshStandardMaterial({ color: '#8a8480', roughness: 0.4, metalness: 0.8 });
  const hook = new Group();
  hook.add(new Mesh(new CylinderGeometry(0.9, 1.1, 3, 10).rotateX(Math.PI / 2), metal));
  for (let i = 0; i < 4; i++) {
    const claw = new Group();
    const arm = new Mesh(new CylinderGeometry(0.4, 0.5, 3.6, 8).rotateX(Math.PI / 2).translate(0, 0, -1.4), metal);
    arm.rotation.x = 0.8;
    const point = new Mesh(new ConeGeometry(0.55, 2.6, 8).rotateX(Math.PI / 2), metal);
    point.position.set(0, 2.6, -1.2);
    point.rotation.x = 0.5;
    claw.add(arm, point);
    claw.rotation.z = (i / 4) * 2 * Math.PI;
    hook.add(claw);
  }
  return hook;
}

/** Molten brass, with a dark skin that drifts and tears open. Its inner edge comes closer to the middle. */
function createFlood(inner: number, outer: number): Mesh<RingGeometry, ShaderMaterial> {
  const material = new ShaderMaterial({
    uniforms: { time: { value: 0 }, inner: { value: outer } },
    transparent: true,
    vertexShader: `
      varying vec2 at;
      void main() {
        at = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform float inner;
      varying vec2 at;
      float random(vec2 cell) { return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 cell = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(random(cell), random(cell + vec2(1.0, 0.0)), f.x), mix(random(cell + vec2(0.0, 1.0)), random(cell + 1.0), f.x), f.y);
      }
      void main() {
        float edge = length(at) - inner - 2.4 * (noise(at * 0.22 + time * 0.12) - 0.5);
        if (edge < 0.0) discard;
        float flow = noise(at * 0.16 + vec2(time * 0.25, -time * 0.18)) * 0.6 + noise(at * 0.5 - time * 0.3) * 0.4;
        float skin = smoothstep(0.42, 0.62, flow);
        vec3 hot = mix(vec3(1.0, 0.78, 0.28), vec3(1.0, 0.36, 0.05), flow * 1.3);
        vec3 color = mix(hot, vec3(0.34, 0.1, 0.03), skin * 0.8);
        color += vec3(0.9, 0.55, 0.15) * (1.0 - smoothstep(0.0, 1.6, edge));
        gl_FragColor = vec4(color, smoothstep(0.0, 0.35, edge));
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new Mesh(new RingGeometry(inner, outer, 96, 1).rotateX(-Math.PI / 2).translate(0, 0.22, 0), material);
  return makeGlow(mesh);
}
