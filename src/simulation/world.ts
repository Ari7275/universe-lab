// The data that describes a simulation: its parameters (SimulationConfig)
// and its state at one moment in time (World). No behaviour lives here
// except building the initial state.

export interface SimulationConfig {
  /** Side length of the square, periodic world (distance units). */
  worldSize: number;
  /** Seed for the initial particle positions. Same seed + config = same run. */
  randomSeed: number;
  particleCount: number;
  /** Mass of every particle of a given type. Its length is the number of types. */
  massByType: number[];
  /**
   * attractionMatrix[a][b] in [-1, 1]: how particle type `a` reacts to type `b`.
   * Positive = `a` is pulled toward `b`, negative = `a` is pushed away from `b`.
   * The matrix need not be symmetric.
   */
  attractionMatrix: number[][];
  /** Acceleration scale of the pair force (distance / time^2). */
  interactionStrength: number;
  /** Particles farther apart than this do not interact (distance units). */
  interactionRadius: number;
  /** Viscous friction coefficient gamma (1 / time). Velocity decays as exp(-gamma t). */
  friction: number;
  /** Duration of one simulation step (time units). */
  timeStepSeconds: number;
}

export interface Particle {
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  mass: number;
  /** Index into the rows and columns of the attraction matrix. */
  type: number;
}

export interface World {
  size: number;
  particles: Particle[];
  stepCount: number;
}

/**
 * Mulberry32: a tiny seeded pseudo-random generator returning numbers in [0, 1).
 * Unlike Math.random it is reproducible, which makes experiments repeatable.
 */
function createRandomGenerator(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Scatters particles uniformly at rest; types are dealt out in turn so each type is equally common. */
export function createWorld(config: SimulationConfig): World {
  const nextRandomNumber = createRandomGenerator(config.randomSeed);
  const typeCount = config.massByType.length;
  const particles: Particle[] = [];

  for (let index = 0; index < config.particleCount; index++) {
    const type = index % typeCount;
    particles.push({
      x: nextRandomNumber() * config.worldSize,
      y: nextRandomNumber() * config.worldSize,
      velocityX: 0,
      velocityY: 0,
      mass: config.massByType[type] ?? 1,
      type,
    });
  }

  return { size: config.worldSize, particles, stepCount: 0 };
}
