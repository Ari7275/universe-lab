// Default experiment, the appearance of each particle type, and the selectable
// interaction matrices. Edit the numbers here (or live in the UI) to run a
// different universe.

import type { SimulationConfig } from "./simulation/world";

export const PARTICLE_TYPES = [
  { name: "Alpha", color: "#ff5c5c" },
  { name: "Beta", color: "#ffc247" },
  { name: "Gamma", color: "#4fd1c5" },
  { name: "Delta", color: "#7c8cff" },
];

export interface MatrixPreset {
  name: string;
  description: string;
  /** Row = the type that reacts, column = the type it reacts to; +1 attracts, -1 repels. */
  matrix: number[][];
}

// Symmetric matrices (value[a][b] equals value[b][a]) give equal and opposite
// forces, so momentum is conserved when friction is 0. Asymmetric ones do not.
// The first preset is the matrix the app starts with.
export const MATRIX_PRESETS: MatrixPreset[] = [
  {
    name: "Cycle (default)",
    description:
      "Each type is drawn toward the next type, pushed away from the previous one, and mildly attracted to its own kind. Asymmetric.",
    matrix: [
      [0.6, 0.5, 0.0, -0.5],
      [-0.5, 0.6, 0.5, 0.0],
      [0.0, -0.5, 0.6, 0.5],
      [0.5, 0.0, -0.5, 0.6],
    ],
  },
  {
    name: "All attractive",
    description: "Every type attracts every type, itself included. Symmetric.",
    matrix: [
      [1, 1, 1, 1],
      [1, 1, 1, 1],
      [1, 1, 1, 1],
      [1, 1, 1, 1],
    ],
  },
  {
    name: "All repulsive",
    description: "Every type repels every type, itself included. Symmetric.",
    matrix: [
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
    ],
  },
  {
    name: "Tribalism",
    description: "Each type attracts only its own kind and ignores the others. Symmetric.",
    matrix: [
      [1, 0, 0, 0],
      [0, 1, 0, 0],
      [0, 0, 1, 0],
      [0, 0, 0, 1],
    ],
  },
  {
    name: "Segregation",
    description: "Each type attracts its own kind and repels every other type. Symmetric.",
    matrix: [
      [1, -1, -1, -1],
      [-1, 1, -1, -1],
      [-1, -1, 1, -1],
      [-1, -1, -1, 1],
    ],
  },
  {
    name: "Opposites attract",
    description: "Different types attract each other; identical types repel. Symmetric.",
    matrix: [
      [-1, 1, 1, 1],
      [1, -1, 1, 1],
      [1, 1, -1, 1],
      [1, 1, 1, -1],
    ],
  },
  {
    name: "Endless chase",
    description:
      "Each type chases the next type (Alpha chases Beta, ... Delta chases Alpha) and flees the previous one. Asymmetric.",
    matrix: [
      [0, 1, 0, -1],
      [-1, 0, 1, 0],
      [0, -1, 0, 1],
      [1, 0, -1, 0],
    ],
  },
  {
    name: "Predator",
    description:
      "Alpha chases everyone; Beta, Gamma and Delta flee from Alpha and ignore each other. Asymmetric.",
    matrix: [
      [0, 1, 1, 1],
      [-1, 0, 0, 0],
      [-1, 0, 0, 0],
      [-1, 0, 0, 0],
    ],
  },
  {
    name: "Alliances",
    description:
      "Alpha and Beta attract each other; Gamma and Delta attract each other; the two pairs repel. Symmetric.",
    matrix: [
      [1, 1, -1, -1],
      [1, 1, -1, -1],
      [-1, -1, 1, 1],
      [-1, -1, 1, 1],
    ],
  },
  {
    name: "Central attractor",
    description:
      "Beta, Gamma and Delta are attracted to Alpha; Alpha does not react to anyone. Asymmetric.",
    matrix: [
      [0, 0, 0, 0],
      [1, 0, 0, 0],
      [1, 0, 0, 0],
      [1, 0, 0, 0],
    ],
  },
  {
    name: "Neutral",
    description:
      "No type-specific interaction at all. Only the short-range repulsive core acts, which every particle pair always has. Symmetric.",
    matrix: [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
  },
  {
    name: "Irregular",
    description: "Hand-picked irregular values with no pattern. Asymmetric.",
    matrix: [
      [0.8, -0.9, 0.3, 1],
      [0.7, -0.5, -1, 0.2],
      [-0.8, 1, 0.6, -0.4],
      [0.1, -0.7, 0.9, -0.6],
    ],
  },
];

export const DEFAULT_CONFIG: SimulationConfig = {
  worldSize: 800,
  randomSeed: 1,
  particleCount: 400,
  massByType: [1, 1, 1, 1],
  attractionMatrix: MATRIX_PRESETS[0]!.matrix,
  interactionStrength: 40,
  interactionRadius: 80,
  friction: 2,
  timeStepSeconds: 0.05,
};
