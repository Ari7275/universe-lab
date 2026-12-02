import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "../config";
import { computeAccelerations, pairForceProfile, shortestSeparation } from "./forces";
import { measureWorld } from "./statistics";
import { stepWorld } from "./step";
import { createWorld, type Particle, type SimulationConfig, type World } from "./world";

function particleAt(x: number, y: number, type = 0, mass = 1): Particle {
  return { x, y, velocityX: 0, velocityY: 0, mass, type };
}

function worldOf(config: SimulationConfig, particles: Particle[]): World {
  return { size: config.worldSize, particles, stepCount: 0 };
}

/** Two types, symmetric matrix: everything attracts everything. */
const attractiveConfig: SimulationConfig = {
  ...DEFAULT_CONFIG,
  massByType: [1, 1],
  attractionMatrix: [
    [1, 1],
    [1, 1],
  ],
  interactionStrength: 100,
  interactionRadius: 100,
  friction: 0,
};

describe("pairForceProfile", () => {
  it("always repels inside the core, whatever the attraction", () => {
    expect(pairForceProfile(0.1, 1)).toBeLessThan(0);
    expect(pairForceProfile(0.1, -1)).toBeLessThan(0);
    expect(pairForceProfile(0, 1)).toBe(-1);
  });

  it("peaks at the attraction value midway between core edge and radius", () => {
    const midpoint = (1 + 0.3) / 2;
    expect(pairForceProfile(midpoint, 0.7)).toBeCloseTo(0.7);
    expect(pairForceProfile(midpoint, -0.4)).toBeCloseTo(-0.4);
  });

  it("is continuous at the core edge and vanishes at the interaction radius", () => {
    expect(pairForceProfile(0.3, 1)).toBeCloseTo(0);
    expect(pairForceProfile(1, 1)).toBeCloseTo(0);
    expect(pairForceProfile(1.5, 1)).toBe(0);
  });
});

describe("shortestSeparation", () => {
  it("takes the short way around the periodic world", () => {
    expect(shortestSeparation(98, 100)).toBeCloseTo(-2);
    expect(shortestSeparation(-98, 100)).toBeCloseTo(2);
    expect(shortestSeparation(30, 100)).toBe(30);
  });
});

describe("computeAccelerations", () => {
  it("pulls two attracting particles together with equal and opposite acceleration", () => {
    const world = worldOf(attractiveConfig, [particleAt(100, 100), particleAt(165, 100)]);
    const { accelerationX, accelerationY } = computeAccelerations(world, attractiveConfig);

    expect(accelerationX[0]!).toBeGreaterThan(0);
    expect(accelerationX[1]!).toBeCloseTo(-accelerationX[0]!);
    expect(accelerationY[0]!).toBeCloseTo(0);
  });

  it("gives the expected magnitude at the force peak: a = strength * attraction / mass", () => {
    const peakDistance = 0.65 * attractiveConfig.interactionRadius;
    const world = worldOf(attractiveConfig, [particleAt(100, 100), particleAt(100 + peakDistance, 100, 0, 4)]);
    const { accelerationX } = computeAccelerations(world, attractiveConfig);

    expect(accelerationX[0]!).toBeCloseTo(100 * 1 / 1);
    expect(accelerationX[1]!).toBeCloseTo(-100 * 1 / 4); // heavier particle accelerates less
  });

  it("ignores particles beyond the interaction radius", () => {
    const world = worldOf(attractiveConfig, [particleAt(100, 100), particleAt(250, 100)]);
    const { accelerationX } = computeAccelerations(world, attractiveConfig);
    expect(accelerationX[0]!).toBe(0);
  });

  it("interacts across the periodic boundary by the shortest route", () => {
    const world = worldOf(attractiveConfig, [particleAt(10, 100), particleAt(DEFAULT_CONFIG.worldSize - 55, 100)]);
    const { accelerationX } = computeAccelerations(world, attractiveConfig);
    // Separation is 65 through the boundary, so particle 0 is pulled toward -x.
    expect(accelerationX[0]!).toBeLessThan(0);
  });
});

describe("stepWorld", () => {
  it("decays the speed of an isolated particle as exp(-friction * time)", () => {
    const config = { ...attractiveConfig, friction: 1.5 };
    const world = worldOf(config, [{ ...particleAt(400, 400), velocityX: 10 }]);

    for (let step = 0; step < 40; step++) stepWorld(world, config);

    const elapsedTime = 40 * config.timeStepSeconds;
    expect(world.particles[0]!.velocityX).toBeCloseTo(10 * Math.exp(-1.5 * elapsedTime), 9);
  });

  it("conserves momentum when the matrix is symmetric and friction is zero", () => {
    const config = { ...DEFAULT_CONFIG, massByType: [1, 2, 3, 4], attractionMatrix: symmetricMatrix(), friction: 0, particleCount: 80 };
    const world = createWorld(config);

    for (let step = 0; step < 100; step++) stepWorld(world, config);

    expect(measureWorld(world, config).netMomentumMagnitude).toBeLessThan(1e-9);
  });

  it("keeps every particle inside the periodic world", () => {
    const world = createWorld(DEFAULT_CONFIG);
    for (let step = 0; step < 50; step++) stepWorld(world, DEFAULT_CONFIG);

    for (const particle of world.particles) {
      expect(particle.x).toBeGreaterThanOrEqual(0);
      expect(particle.x).toBeLessThan(world.size);
      expect(particle.y).toBeGreaterThanOrEqual(0);
      expect(particle.y).toBeLessThan(world.size);
    }
  });
});

describe("reproducibility", () => {
  const config = { ...DEFAULT_CONFIG, particleCount: 100 };

  it("gives identical worlds for the same seed and configuration", () => {
    const first = createWorld(config);
    const second = createWorld(config);
    for (let step = 0; step < 100; step++) {
      stepWorld(first, config);
      stepWorld(second, config);
    }
    expect(second).toEqual(first);
  });

  it("gives different worlds for different seeds", () => {
    const other = createWorld({ ...config, randomSeed: config.randomSeed + 1 });
    expect(other.particles[0]!.x).not.toBe(createWorld(config).particles[0]!.x);
  });
});

function symmetricMatrix(): number[][] {
  const matrix = DEFAULT_CONFIG.attractionMatrix.map((row) => [...row]);
  for (let a = 0; a < matrix.length; a++) {
    for (let b = 0; b < a; b++) matrix[a]![b] = matrix[b]![a]!;
  }
  return matrix;
}
