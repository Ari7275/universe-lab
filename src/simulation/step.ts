// Time evolution: advances the world by one fixed time step, in place.
// No randomness is used here, so a world's future is fully determined by its present.

import { computeAccelerations } from "./forces";
import type { SimulationConfig, World } from "./world";

/** Maps a coordinate back into [0, size) after crossing the periodic boundary. */
function wrapCoordinate(coordinate: number, worldSize: number): number {
  return ((coordinate % worldSize) + worldSize) % worldSize;
}

/**
 * Semi-implicit (symplectic) Euler integration with viscous friction:
 *
 *   1. a      = F(positions) / m             forces at the start of the step
 *   2. v_new  = (v + a dt) * exp(-gamma dt)  accelerate, then apply friction
 *   3. x_new  = x + v_new dt                 move with the UPDATED velocity
 *
 * exp(-gamma dt) is the exact solution of dv/dt = -gamma v over one step,
 * so friction behaves the same for any time step size.
 */
export function stepWorld(world: World, config: SimulationConfig): void {
  const { accelerationX, accelerationY } = computeAccelerations(world, config);
  const frictionFactor = Math.exp(-config.friction * config.timeStepSeconds);
  const dt = config.timeStepSeconds;

  world.particles.forEach((particle, index) => {
    particle.velocityX = (particle.velocityX + accelerationX[index]! * dt) * frictionFactor;
    particle.velocityY = (particle.velocityY + accelerationY[index]! * dt) * frictionFactor;
    particle.x = wrapCoordinate(particle.x + particle.velocityX * dt, world.size);
    particle.y = wrapCoordinate(particle.y + particle.velocityY * dt, world.size);
  });

  world.stepCount += 1;
}
