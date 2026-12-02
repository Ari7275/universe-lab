// The interaction rules of the universe: what force acts between two particles.
// Everything here is an INVENTED rule (see README), not a law of nature.

import type { SimulationConfig, World } from "./world";

/**
 * Fraction of the interaction radius inside which every pair of particles
 * repels, whatever their types. It plays the role of a hard "body" and keeps
 * particles from collapsing onto one point.
 */
const REPULSIVE_CORE_FRACTION = 0.3;

/**
 * Dimensionless pair force as a function of distance, in [-1, 1]
 * (positive = attraction, negative = repulsion).
 *
 *   d < core:        (d / core) - 1
 *                    linear ramp from -1 (touching) to 0 (core edge).
 *   core <= d < 1:   attraction * (1 - |2d - 1 - core| / (1 - core))
 *                    triangular bump, zero at both ends, peaking at the
 *                    midpoint with height `attraction`.
 *   d >= 1:          0 (out of range)
 *
 * `normalizedDistance` is distance / interaction radius.
 */
export function pairForceProfile(normalizedDistance: number, attraction: number): number {
  const core = REPULSIVE_CORE_FRACTION;
  if (normalizedDistance < core) {
    return normalizedDistance / core - 1;
  }
  if (normalizedDistance < 1) {
    return attraction * (1 - Math.abs(2 * normalizedDistance - 1 - core) / (1 - core));
  }
  return 0;
}

/**
 * Shortest signed separation along one axis in a periodic world: the world
 * wraps around, so a particle at x = 1 and one at x = size - 1 are 2 apart,
 * not size - 2. Requires interactionRadius < size / 2 so each pair interacts
 * through at most one of its periodic images.
 */
export function shortestSeparation(separation: number, worldSize: number): number {
  return separation - worldSize * Math.round(separation / worldSize);
}

/**
 * Newton's second law, a = F / m, for every particle at the current positions.
 * Each ordered pair (i, j) is evaluated on its own, so the force on i from j
 * can differ from the force on j from i (see README, "Limitations").
 */
export function computeAccelerations(
  world: World,
  config: SimulationConfig,
): { accelerationX: Float64Array; accelerationY: Float64Array } {
  const { particles } = world;
  const accelerationX = new Float64Array(particles.length);
  const accelerationY = new Float64Array(particles.length);
  const radiusSquared = config.interactionRadius ** 2;

  for (let i = 0; i < particles.length; i++) {
    const affected = particles[i]!;

    for (let j = 0; j < particles.length; j++) {
      if (i === j) continue;
      const source = particles[j]!;

      // Vector from the affected particle toward the source particle.
      const towardSourceX = shortestSeparation(source.x - affected.x, world.size);
      const towardSourceY = shortestSeparation(source.y - affected.y, world.size);
      const distanceSquared = towardSourceX ** 2 + towardSourceY ** 2;
      if (distanceSquared >= radiusSquared || distanceSquared === 0) continue;

      const distance = Math.sqrt(distanceSquared);
      const attraction = config.attractionMatrix[affected.type]![source.type]!;
      const forceMagnitude =
        config.interactionStrength * pairForceProfile(distance / config.interactionRadius, attraction);

      // F points along the unit vector toward the source; a = F / m.
      accelerationX[i]! += ((forceMagnitude * towardSourceX) / distance) / affected.mass;
      accelerationY[i]! += ((forceMagnitude * towardSourceY) / distance) / affected.mass;
    }
  }

  return { accelerationX, accelerationY };
}
