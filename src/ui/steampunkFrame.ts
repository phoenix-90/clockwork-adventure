import { element } from './dom';

/** Where the pipes are joined, in percent along each edge. */
const JOINTS = {
  top: [38, 50, 62, 80],
  bottom: [24, 41, 59, 76],
  left: [30, 70],
  right: [30, 70],
};
const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];

/** The small cog sits in this direction from the big one, in degrees. */
const MESH_ANGLE = -20;
const BIG_TEETH = 12;
const SMALL_TEETH = 8;

/** The gauges are full at this speed in m/s, which is that of a dash. */
const FULL_SPEED = 30;

/** Pipes along the edges, turning cogs in the corners and two gauges for your speed. How it looks is in frame.css. */
export function createSteampunkFrame(): HTMLElement {
  const pipes = Object.entries(JOINTS).map(([edge, places]) => {
    const joints = places.map((place) => {
      const joint = element('div', 'frame-joint');
      joint.style.setProperty('--place', `${place}%`);
      return joint;
    });
    return element('div', `frame-pipe frame-${edge}`, '', ...joints);
  });
  const corners = CORNERS.map((corner) =>
    element(
      'div',
      `frame-corner frame-${corner}`,
      '',
      element('div', 'frame-bracket'),
      // A gap of the small one faces a tooth of the big one.
      cog('small', SMALL_TEETH, MESH_ANGLE + 180 + 180 / SMALL_TEETH),
      cog('big', BIG_TEETH, MESH_ANGLE),
    ),
  );
  const gauges = ['left', 'right'].map((side) =>
    element('div', `frame-gauge frame-gauge-${side}`, '', element('div', 'frame-needle')),
  );
  const frame = element('div', 'frame', '', ...pipes, ...gauges, ...corners);
  frame.setAttribute('aria-hidden', 'true');
  return frame;
}

/** Points the needles of both gauges at this speed. */
export function showSpeed(frame: HTMLElement, metresPerSecond: number): void {
  frame.style.setProperty('--speed', `${Math.min(metresPerSecond / FULL_SPEED, 1)}`);
}

/** Only the wheel turns. The light on it stays where it is. */
function cog(size: 'big' | 'small', teeth: number, start: number): HTMLElement {
  const wheel = element('div', 'frame-wheel');
  wheel.innerHTML = cogDrawing(teeth, start);
  return element('div', `frame-cog frame-cog-${size}`, '', wheel, element('div', 'frame-shine'));
}

/** One unit is the size of a tooth, so that cogs with any number of teeth fit together. */
function cogDrawing(teeth: number, start: number): string {
  const middle = teeth / 2;
  const outer = middle + 0.9;
  const root = middle - 1;
  const step = 360 / teeth;
  const point = (radius: number, degrees: number) => {
    const angle = (degrees * Math.PI) / 180;
    return `${(radius * Math.cos(angle)).toFixed(3)} ${(radius * Math.sin(angle)).toFixed(3)}`;
  };
  const edge = Array.from({ length: teeth }, (_, i) => {
    const at = start + i * step;
    return [point(root, at - step * 0.3), point(outer, at - step * 0.15), point(outer, at + step * 0.15), point(root, at + step * 0.3)];
  }).flat();
  const holes = Array.from({ length: 5 }, (_, i) => {
    const [x, y] = point(root * 0.58, start + i * 72).split(' ');
    return `<circle class="cog-hole" cx="${x}" cy="${y}" r="${root * 0.2}"/>`;
  });
  return `<svg viewBox="${-outer} ${-outer} ${outer * 2} ${outer * 2}">
    <path class="cog-teeth" d="M${edge.join('L')}Z"/>
    <circle class="cog-face" r="${root * 0.88}"/>
    ${holes.join('')}
    <circle class="cog-hub" r="${root * 0.28}"/>
    <circle class="cog-axle" r="${root * 0.12}"/>
  </svg>`;
}
