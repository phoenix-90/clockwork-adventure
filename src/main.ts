import { AssetError } from './core/assets';
import { Game } from './Game';
import { element } from './ui/dom';
import './ui/style.css';
import './ui/frame.css';

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const ui = document.querySelector<HTMLElement>('#ui')!;

try {
  const game = await Game.load(canvas, ui);
  game.start();
  // Lets automated checks and the browser console control the game.
  if (import.meta.env.DEV) Object.assign(window, { game });
} catch (error) {
  const message = error instanceof AssetError ? error.message : `The game could not start: ${error}`;
  ui.replaceChildren(element('div', 'problem', message));
  console.error(error);
}
