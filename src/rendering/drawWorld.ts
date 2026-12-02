// Draws one frame of the world onto a canvas. Rendering only reads the world;
// it never changes the simulation.

import { PARTICLE_TYPES } from "../config";
import type { World } from "../simulation/world";

const PARTICLE_RADIUS_IN_PIXELS = 2.5;
const BACKGROUND_COLOR = "#0b0d14";

export function drawWorld(canvas: HTMLCanvasElement, world: World): void {
  const context = canvas.getContext("2d");
  if (context === null) return;

  // One world unit = `pixelsPerUnit` canvas pixels.
  const pixelsPerUnit = canvas.width / world.size;

  context.fillStyle = BACKGROUND_COLOR;
  context.fillRect(0, 0, canvas.width, canvas.height);

  for (const particle of world.particles) {
    context.fillStyle = PARTICLE_TYPES[particle.type]?.color ?? "#ffffff";
    context.beginPath();
    context.arc(
      particle.x * pixelsPerUnit,
      particle.y * pixelsPerUnit,
      PARTICLE_RADIUS_IN_PIXELS,
      0,
      2 * Math.PI,
    );
    context.fill();
  }
}
