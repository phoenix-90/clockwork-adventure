import type { Vector3 } from 'three';

/**
 * Ground movement: brings the horizontal velocity towards `wish`.
 * Uses `friction` instead of `acceleration` when slowing down.
 */
export function moveOnGround(
  velocity: Vector3,
  wish: Vector3,
  acceleration: number,
  friction: number,
  dt: number,
): void {
  const speed = Math.hypot(velocity.x, velocity.z);
  const slowingDown = speed > Math.hypot(wish.x, wish.z);
  const maxChange = (slowingDown ? friction : acceleration) * dt;

  const changeX = wish.x - velocity.x;
  const changeZ = wish.z - velocity.z;
  const change = Math.hypot(changeX, changeZ);
  const share = change > maxChange ? maxChange / change : 1;
  velocity.x += changeX * share;
  velocity.z += changeZ * share;
}

/**
 * Air movement: steers without losing speed. Steering alone never exceeds
 * `maxSpeed`, but speed gained elsewhere (the grappling hook) is kept.
 */
export function moveInAir(
  velocity: Vector3,
  wishDirection: Vector3,
  acceleration: number,
  maxSpeed: number,
  dt: number,
): void {
  const limit = Math.max(Math.hypot(velocity.x, velocity.z), maxSpeed);
  velocity.x += wishDirection.x * acceleration * dt;
  velocity.z += wishDirection.z * acceleration * dt;

  const speed = Math.hypot(velocity.x, velocity.z);
  if (speed > limit) {
    velocity.x *= limit / speed;
    velocity.z *= limit / speed;
  }
}

/** Sliding: steers without gaining speed, and slowly loses it. */
export function moveInSlide(
  velocity: Vector3,
  wishDirection: Vector3,
  steering: number,
  drag: number,
  dt: number,
): void {
  moveInAir(velocity, wishDirection, steering, 0, dt);
  const speed = Math.hypot(velocity.x, velocity.z);
  if (speed === 0) return;
  const share = Math.max(0, speed - drag * dt) / speed;
  velocity.x *= share;
  velocity.z *= share;
}

/**
 * Removes the part of the velocity that was lost by bumping into something in the
 * air. Not for walking: climbing a step needs the speed that the step blocks.
 */
export function loseBlockedVelocity(
  velocity: Vector3,
  intended: Vector3,
  moved: Vector3,
  dt: number,
): void {
  const intendedAcross = Math.hypot(intended.x, intended.z);
  const movedAcross = Math.hypot(moved.x, moved.z);
  if (movedAcross < intendedAcross * 0.98) {
    velocity.x = moved.x / dt;
    velocity.z = moved.z / dt;
  }
  if (Math.abs(moved.y) < Math.abs(intended.y) * 0.5) velocity.y = moved.y / dt;
}
