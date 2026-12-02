// Measurements of a world's state, shown in the UI and used in tests.

import { shortestSeparation } from "./forces";
import type { SimulationConfig, World } from "./world";

export interface WorldStatistics {
  stepCount: number;
  elapsedTime: number;
  particleCount: number;
  /** Sum of (1/2) m v^2 over all particles. */
  totalKineticEnergy: number;
  meanSpeed: number;
  /** Average number of other particles within the interaction radius: a simple clustering indicator. */
  meanNeighbourCount: number;
  /** |sum of m v|. Conserved when the matrix is symmetric and friction is zero; otherwise it can drift. */
  netMomentumMagnitude: number;
}

export function measureWorld(world: World, config: SimulationConfig): WorldStatistics {
  const { particles } = world;
  let totalKineticEnergy = 0;
  let totalSpeed = 0;
  let momentumX = 0;
  let momentumY = 0;

  for (const particle of particles) {
    const speedSquared = particle.velocityX ** 2 + particle.velocityY ** 2;
    totalKineticEnergy += 0.5 * particle.mass * speedSquared;
    totalSpeed += Math.sqrt(speedSquared);
    momentumX += particle.mass * particle.velocityX;
    momentumY += particle.mass * particle.velocityY;
  }

  // Each close pair is counted once, then credited to both of its members.
  let closePairCount = 0;
  const radiusSquared = config.interactionRadius ** 2;
  for (let i = 0; i < particles.length; i++) {
    for (let j = i + 1; j < particles.length; j++) {
      const separationX = shortestSeparation(particles[j]!.x - particles[i]!.x, world.size);
      const separationY = shortestSeparation(particles[j]!.y - particles[i]!.y, world.size);
      if (separationX ** 2 + separationY ** 2 < radiusSquared) closePairCount++;
    }
  }

  const particleCount = particles.length;
  return {
    stepCount: world.stepCount,
    elapsedTime: world.stepCount * config.timeStepSeconds,
    particleCount,
    totalKineticEnergy,
    meanSpeed: particleCount > 0 ? totalSpeed / particleCount : 0,
    meanNeighbourCount: particleCount > 0 ? (2 * closePairCount) / particleCount : 0,
    netMomentumMagnitude: Math.hypot(momentumX, momentumY),
  };
}
