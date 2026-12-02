# Universe Lab

An interactive sandbox for watching **emergent structure** appear from very simple particle rules. Coloured particles move in a 2D world, and each pair of particle types attracts or repels according to a small editable matrix. Nothing else is programmed: clusters, chains, orbiting groups and chasing swarms come out of the pair forces alone.

```
npm install
npm run dev        # open the printed URL, press Start
npm test           # checks the maths
```

Stack: TypeScript (strict), React, Vite, the native Canvas API. No backend, no physics library.

## The mathematical rules

Some rules are real physics; others are **invented** for this toy universe.

| Rule | Status |
| --- | --- |
| Newton's second law, `a = F / m` | Real physics |
| Semi-implicit Euler integration (below) | Real numerical method |
| Viscous friction, `dv/dt = -γ v` (solved exactly per step) | Real physics (drag in a viscous medium) |
| Periodic world: leaving one edge re-enters at the opposite edge | A modelling choice (removes walls) |
| **The pair force profile** | **Invented** |
| **Per-type attraction matrix, possibly asymmetric** | **Invented** |

**Pair force.** With `d` the distance between two particles divided by the interaction radius `R`, and `A` the matrix entry (how the affected type reacts to the other type):

```
d < 0.3        force = d/0.3 - 1                        (repulsion, same for all types)
0.3 <= d < 1   force = A * (1 - |2d - 1.3| / 0.7)       (triangular bump: attraction if A > 0, repulsion if A < 0)
d >= 1         force = 0
```

The acceleration of particle `i` is the sum over all neighbours `j` of `interactionStrength * force * (unit vector toward j) / mass_i`.

The short-range repulsion stops particles from collapsing onto a point. The bump is the part you control through the matrix.

**Time stepping.** Each step has the fixed duration `dt` (`timeStepSeconds`):

```
1. a     = F(positions) / m
2. v_new = (v + a·dt) · exp(-γ·dt)
3. x_new = x + v_new·dt        (wrapped into the periodic world)
```

Forces are computed for all particles from the same positions before anyone moves, so the result does not depend on particle order. The step uses no randomness. The seed only places the initial particles, so **same seed + same configuration = identical run**.

## Source files

| File | Responsibility |
| --- | --- |
| `src/simulation/world.ts` | Data types (`SimulationConfig`, `Particle`, `World`) and creation of the seeded initial state |
| `src/simulation/forces.ts` | The force profile, periodic distance, and acceleration of every particle |
| `src/simulation/step.ts` | One time step: velocity update, friction, movement |
| `src/simulation/statistics.ts` | Kinetic energy, mean speed, neighbour count, net momentum |
| `src/simulation/simulation.test.ts` | Tests of the force profile, Newton's laws, friction decay, boundaries and reproducibility |
| `src/config.ts` | Default experiment, matrix presets, and particle type names and colours |
| `src/rendering/drawWorld.ts` | Draws the world on the canvas |
| `src/ui/App.tsx` | Owns the world, runs the animation loop, wires the controls |
| `src/ui/ControlPanel.tsx` | Sliders and seed input |
| `src/ui/InteractionMatrixEditor.tsx` | Matrix preset dropdown with explanation, and the editable attraction/repulsion matrix |
| `src/ui/StatisticsPanel.tsx` | Displays the statistics |
| `src/main.tsx`, `src/styles.css`, `index.html` | App entry point and styling |

`src/simulation/` does not import React or anything outside itself. It could run in Node or a worker unchanged.

## Using the controls

- **Start / Pause / Step / Reset.** Step advances one time step while paused. Reset rebuilds the initial state from the seed.
- **Speed** is the number of time steps computed per screen frame. It does not change the physics, only how fast you watch it.
- **Interaction strength, radius, friction and the matrix** take effect immediately while running.
- **Matrix presets.** The dropdown above the matrix loads one of the presets from `MATRIX_PRESETS` and shows what it does. Editing any cell switches the dropdown to "Custom".
- **Particle count and seed** change the initial state, so they restart the world.

## Changing the fundamental rules

- **Force shape:** edit `pairForceProfile` in `src/simulation/forces.ts` (and `REPULSIVE_CORE_FRACTION`).
- **Integration or friction:** edit `stepWorld` in `src/simulation/step.ts`.
- **Number of particle types, masses, starting matrix, selectable matrix presets:** edit `src/config.ts` (`MATRIX_PRESETS`; the first preset is the starting matrix). The matrix must be square with one row per entry of `massByType`, and `PARTICLE_TYPES` needs one entry per type.
- **Initial conditions** (for example starting velocities): edit `createWorld`.

## Experiments to try

1. **Reproducibility.** Run 500 steps with seed 1, press Reset, run again, and compare the statistics. Then try seed 2.
2. **Friction.** Set friction to 0. Energy no longer drains and clusters keep jostling. Raise friction to 10 and everything freezes in place.
3. **Symmetry and momentum.** With the default (asymmetric) matrix, net momentum is not conserved. Make the matrix symmetric and set friction to 0: net momentum stays at zero (its initial value), because forces now come in equal and opposite pairs (Newton's third law).
4. **Chasing.** In the default cyclic matrix each type chases the next one. Compare it with the "All attractive" preset to see plain clumping instead.
5. **Phase-like behaviour.** Sweep the interaction radius from 20 up to 200 and watch mean neighbour count and cluster size.
6. **Segregation.** Put `+1` on the diagonal and `-0.5` elsewhere: types separate from each other.

## Scientific limitations

- The force law is invented. It is not gravity, electromagnetism or a chemical bond, and its parameters are not calibrated to any real system.
- With a non-symmetric matrix, Newton's third law is deliberately broken, so momentum and energy are not conserved. Real isolated systems conserve both.
- Friction removes energy continuously, so this is a driven-dissipative toy system, not a closed thermodynamic one. There is no temperature.
- Semi-implicit Euler is simple and stable at the default settings, but it is only first-order accurate. Very large strengths or time steps can produce unphysical jumps.
- The world is 2D and periodic. Behaviour near boundaries does not model any real container.
- Interactions are computed over all particle pairs (O(n²)), which limits the practical particle count to about a thousand.
- The structures that appear are patterns in a toy model. They are **not** living, evolving or biological, even when they look like cells or organisms.
