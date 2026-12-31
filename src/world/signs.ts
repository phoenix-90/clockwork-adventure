import {
  BoxGeometry,
  CanvasTexture,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';
import type { SignData } from './roomData';

const WIDTH = 3;
const HEIGHT = 1.1;
const POST_HEIGHT = 1.4;
const PIXELS_PER_METRE = 160;

/** Puts the names of keys into a text: "Hold {jump}" becomes "Hold Space". */
export function fillKeyNames(text: string, nameOf: (action: string) => string): string {
  return text.replace(/\{(\w+)\}/g, (_, action: string) => nameOf(action));
}

/** A readable sign on a post. */
export class SignView {
  readonly group: Group;
  private readonly material: MeshBasicMaterial;
  private shown: string;

  constructor(private readonly data: SignData) {
    this.shown = data.text;
    this.material = new MeshBasicMaterial({ map: drawText(data.text) });
    this.group = createSign(data, this.material);
  }

  nameKeys(nameOf: (action: string) => string): void {
    const text = fillKeyNames(this.data.text, nameOf);
    if (text === this.shown) return;
    this.shown = text;
    this.material.map?.dispose();
    this.material.map = drawText(text);
  }
}

function createSign(data: SignData, writing: MeshBasicMaterial): Group {
  const frame = new MeshLambertMaterial({ color: 0x8a6430 });
  const post = new Mesh(new BoxGeometry(0.12, POST_HEIGHT, 0.12), frame);
  post.position.y = POST_HEIGHT / 2;

  const board = new Mesh(new BoxGeometry(WIDTH + 0.14, HEIGHT + 0.14, 0.08), frame);
  board.position.y = POST_HEIGHT + HEIGHT / 2;
  board.castShadow = true;

  const text = new Mesh(new PlaneGeometry(WIDTH, HEIGHT), writing);
  text.position.set(0, board.position.y, 0.045);

  const sign = new Group();
  sign.add(post, board, text);
  sign.position.set(...data.at);
  sign.rotation.y = MathUtils.degToRad(data.turn);
  sign.scale.setScalar(data.scale ?? 1);
  return sign;
}

function drawText(text: string): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH * PIXELS_PER_METRE;
  canvas.height = HEIGHT * PIXELS_PER_METRE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw text for signs');

  context.fillStyle = '#2a1c14';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#ffd58a';
  context.textAlign = 'center';
  context.textBaseline = 'middle';

  const lines = text.split('\n');
  const longest = Math.max(...lines.map((line) => line.length));
  const fontSize = Math.min((canvas.width * 1.65) / longest, (canvas.height * 0.7) / lines.length);
  context.font = `bold ${Math.floor(fontSize)}px Georgia, serif`;
  lines.forEach((line, index) => {
    const y = canvas.height / 2 + (index - (lines.length - 1) / 2) * fontSize * 1.25;
    context.fillText(line, canvas.width / 2, y, canvas.width * 0.94);
  });

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
