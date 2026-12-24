import { Scene, Vector3 } from 'three';
import { loadJson } from './core/assets';
import { GameLoop } from './core/GameLoop';
import { Input, type Bindings } from './core/Input';
import { Settings } from './core/Settings';
import { PhysicsWorld } from './physics/PhysicsWorld';
import { CameraRig } from './player/CameraRig';
import type { GrappleTuning } from './player/GrapplingHook';
import { PlayerController, type PlayerIntent, type PlayerTuning } from './player/PlayerController';
import { PlayerModel } from './player/PlayerModel';
import { RopeView } from './player/RopeView';
import { Screen } from './render/Screen';
import { Hud, type HookState } from './ui/Hud';
import { Menu } from './ui/Menu';
import { Checkpoints } from './world/Checkpoints';
import { MaterialLibrary, type MaterialsData } from './world/MaterialLibrary';
import { addRoomColliders } from './world/roomColliders';
import type { RoomData } from './world/roomData';
import { RoomView } from './world/RoomView';

interface GameFiles {
  playerTuning: PlayerTuning;
  grappleTuning: GrappleTuning;
  bindings: Bindings;
  room: RoomData;
  materials: MaterialLibrary;
  physics: PhysicsWorld;
}

/** Where the rope starts in first person, relative to the camera. */
const FIRST_PERSON_HAND = new Vector3(0.3, -0.35, -0.5);

/** Creates all parts of the game and connects them. Holds no game rules itself. */
export class Game {
  readonly player: PlayerController;
  readonly cameraRig: CameraRig;
  readonly settings = new Settings(window.localStorage);

  private readonly scene = new Scene();
  private readonly playerModel = new PlayerModel();
  private readonly rope = new RopeView();
  private readonly loop = new GameLoop(this);
  private readonly screen: Screen;
  private readonly roomView: RoomView;
  private readonly checkpoints: Checkpoints;
  private readonly input: Input;
  private readonly hud: Hud;
  private readonly menu: Menu;

  private constructor(files: GameFiles, canvas: HTMLCanvasElement, ui: HTMLElement) {
    const { physics, room, materials } = files;
    addRoomColliders(room, physics);

    this.player = new PlayerController(files.playerTuning, files.grappleTuning, physics);
    this.cameraRig = new CameraRig(physics);
    this.checkpoints = new Checkpoints(room);
    this.roomView = new RoomView(room, materials, this.scene);
    this.screen = new Screen(canvas, this.cameraRig.camera);
    this.scene.add(this.playerModel.group, this.rope.group);

    this.input = new Input(canvas, files.bindings, (captured) => this.setPaused(!captured));
    this.hud = new Hud(ui);
    this.menu = new Menu(ui, this.settings, files.bindings, {
      onPlay: () => void this.play(),
      onRestart: () => this.restart(),
    });

    this.settings.watch((values) => {
      materials.applySettings(values);
      this.roomView.applySettings(values);
      this.screen.applySettings(values);
    });
    this.restart();
    this.hud.visible = false;
  }

  static async load(canvas: HTMLCanvasElement, ui: HTMLElement): Promise<Game> {
    const [playerTuning, grappleTuning, bindings, room, materials, physics] = await Promise.all([
      loadJson<PlayerTuning>('data/player.json'),
      loadJson<GrappleTuning>('data/grapple.json'),
      loadJson<Bindings>('data/controls.json'),
      loadJson<RoomData>('rooms/playground.json'),
      loadJson<MaterialsData>('data/materials.json').then((data) => MaterialLibrary.load(data)),
      PhysicsWorld.create(),
    ]);
    return new Game({ playerTuning, grappleTuning, bindings, room, materials, physics }, canvas, ui);
  }

  start(): void {
    this.loop.start();
  }

  setPaused(paused: boolean): void {
    this.loop.paused = paused;
    this.menu.visible = paused;
    this.hud.visible = !paused;
    if (!paused) this.menu.markStarted();
  }

  restart(): void {
    this.checkpoints.reset();
    this.player.teleport(this.checkpoints.spawn);
    this.cameraRig.face(this.checkpoints.spawnYaw);
  }

  step(dt: number): void {
    if (this.input.wasPressed('toggleView')) {
      this.settings.set('view', this.settings.values.view === 'first' ? 'third' : 'first');
    }
    this.player.step(dt, this.readIntent());
    const respawnAt = this.checkpoints.update(this.player.position);
    if (respawnAt) this.player.teleport(respawnAt);
    this.input.endStep();
  }

  draw(blend: number, frameSeconds: number): void {
    const { player, cameraRig, settings } = this;
    const look = this.input.takeLook();
    cameraRig.look(look.x, look.y, settings.values);
    cameraRig.follow(player.drawEyes(blend), settings.values, player.collisionBody);

    if (!this.loop.paused) this.roomView.animate(frameSeconds);
    this.drawPlayer(blend, this.loop.paused ? 0 : frameSeconds);
    this.hud.update(this.hookState(), player.speed);
    this.screen.draw(this.scene);
  }

  private async play(): Promise<void> {
    if (await this.input.capture()) return;
    this.menu.showNotice(
      'The browser did not hand over the mouse. Wait a second and click again. ' +
        'If that does not help, open the game in Chrome, Edge or Firefox.',
    );
  }

  private drawPlayer(blend: number, seconds: number): void {
    const { player, cameraRig, playerModel, rope } = this;
    const { hook } = player;
    playerModel.group.visible = cameraRig.modelVisible;
    playerModel.update(
      player.drawPosition(blend),
      cameraRig.yaw,
      player.speed,
      player.grounded,
      seconds,
    );
    if (hook.phase === 'stowed') {
      rope.hide();
      return;
    }
    const hookPosition = hook.drawPosition(blend);
    playerModel.reachFor(hookPosition);
    const hand = cameraRig.modelVisible
      ? playerModel.hand
      : cameraRig.camera.localToWorld(FIRST_PERSON_HAND.clone());
    rope.show(hand, hookPosition);
  }

  private hookState(): HookState {
    const { hook } = this.player;
    if (hook.attached) return 'attached';
    if (!hook.ready) return 'busy';
    return this.player.canHook(this.cameraRig.aimRay()) ? 'ready' : 'out-of-range';
  }

  private readIntent(): PlayerIntent {
    const { input, cameraRig } = this;
    const axis = (positive: boolean, negative: boolean) => Number(positive) - Number(negative);
    return {
      forward: axis(input.isHeld('forward'), input.isHeld('back')),
      right: axis(input.isHeld('right'), input.isHeld('left')),
      yaw: cameraRig.yaw,
      sprint: input.isHeld('sprint'),
      jump: input.wasPressed('jump'),
      hookFire: input.isHeld('hookFire'),
      hookReel: input.isHeld('hookReel'),
      aim: cameraRig.aimRay(),
    };
  }
}
