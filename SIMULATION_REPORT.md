# Universe Lab — Technical and Scientific Handover Report

Audience: an AI tutor who will teach the whole simulation, from first principles, to an experienced TypeScript developer with little formal mathematics or physics.

Method: every statement below was checked against the source files as they exist on disk at the time of writing. The worked example in §3 was produced by running the real code (`computeAccelerations`, `stepWorld`, `measureWorld`) and copying its output, not by hand-calculation alone. Where something was **not** verified, this report says so. All source listings in §4 are inserted verbatim from the files.

Conventions: `du` = distance unit, `tu` = time unit, `mu` = mass unit. These are abstract units. They are not metres, seconds or kilograms.

---

## 1. Simulation concept

### 1.1 What exactly are we simulating?
A two-dimensional, square, wrap-around world containing a fixed number of point-like particles. Each particle has a position, a velocity, a mass and a type (an integer index). The particles push and pull on each other through forces that depend only on (a) the distance between the two particles and (b) a table (the "attraction matrix") that says how each type reacts to each other type. A frictional drag slows every particle down. Time advances in discrete, fixed-size steps.

It is a **toy model in the style of "particle life" simulations**. It is not a simulation of any real physical system, and none of its constants correspond to real quantities.

### 1.2 What exists inside the simulated universe?
- A square world of side `worldSize` (default 800 du) with **periodic boundaries**: leave through one edge and you re-enter through the opposite edge. Topologically it is a torus.
- `particleCount` particles (default 400). The count never changes while a world exists: no particle is ever created, destroyed or transformed.
- 4 particle types by default (Alpha, Beta, Gamma, Delta), assigned round-robin (`index % 4`), so each type has equal numbers (differing by at most one if the count is not a multiple of 4).
- Every particle has mass 1 by default (`massByType = [1, 1, 1, 1]`). Mass is stored per particle, but the UI has no control for it.
- Nothing else exists: no walls, no obstacles, no fields, no temperature, no energy source, no medium except an implicit "friction medium" at rest.

### 1.3 What fundamental rules govern it?
1. Newton's second law: acceleration = force / mass.
2. A pair force between particles within `interactionRadius` of each other. Inside 30 % of the radius, all pairs repel (a "soft core"). Between 30 % and 100 % of the radius, the force is attraction or repulsion according to the matrix entry, shaped as a triangle that is zero at both ends. Beyond the radius, no force.
3. Viscous friction: every velocity shrinks by the factor `exp(-friction · dt)` each step.
4. Semi-implicit Euler time stepping.
5. Periodic distances (shortest way around the torus).

See §2 for exact formulas, §2.9 for which are real physics.

### 1.4 What phenomena can emerge?
Directly **observed** (one browser run with default settings, seed 1, screenshot at roughly step 391): many compact clusters of about 5–30 particles scattered across the world, most clusters dominated by one colour (type), some mixed, with a number of isolated particles between them.

Numerically **measured** (headless runs, 400 particles, 1200 steps, strength 30/60/100 × friction 1/3): the mean neighbour count rose from about 12.6 (uniform random start) to about 17–85 depending on settings, i.e. clustering happens in every tested combination; mean speed stayed non-zero (about 8–240 du/tu depending on settings) rather than decaying to zero, which means the cluster configurations keep moving. The default settings (strength 40, friction 2, 400 particles) were observed visually but were not part of that numerical grid.

**Not observed but plausible from the rule structure (hypotheses, not verified):**
- Chasing or pursuit between groups. The default matrix is cyclic and non-reciprocal (Alpha is attracted to Beta, but Beta is repelled by Alpha, and so on around the cycle). Non-reciprocal pairs can accelerate both partners in the same direction (see the worked example in §3.4, where both particles accelerate toward +x).
- Segregation by type (large same-type clumps) when same-type attraction is positive and cross-type values are negative.
- Different structure sizes depending on `interactionRadius` and `friction`.

The software contains no detector for structures; "clustering" is only indirectly measured by `meanNeighbourCount`.

### 1.5 What are we trying to discover or understand?
The project goal, as implemented, is **exploration**: how do global patterns depend on a few local rules and parameters (matrix entries, radius, strength, friction, seed)? There is no hypothesis coded in, no objective function, no search procedure and no measurement of "complexity" beyond the six statistics in §2.8. The aim is for a person to change a parameter, watch the world, and build intuition about emergence, in a codebase small enough to read in one sitting.

---

## 2. Mathematics and physics

### 2.0 Mini-primer for the tutor (only what the code needs)
- **Vector**: a pair of numbers (x, y) giving a direction and size. Velocity, acceleration and force are vectors.
- **Unit vector**: a vector of length 1 pointing in some direction. Dividing a displacement by its own length gives one.
- **Distance** between two points: √(Δx² + Δy²) (Pythagoras).
- **Rate of change**: velocity is how fast position changes per unit time; acceleration is how fast velocity changes per unit time.
- **Force and mass**: a force pushes; mass is resistance to being pushed. Same force on twice the mass gives half the acceleration.
- **exp(−k·t)**: exponential decay. It describes "lose a fixed fraction every moment". Friction here uses it.
- **|x|**: absolute value (drop the sign). **round(x)**: nearest integer. **x mod L**: remainder after dividing by L.

### 2.1 Variables and units

| Symbol | Code name | Meaning | Unit | Default |
| --- | --- | --- | --- | --- |
| L | `worldSize` / `world.size` | side length of the square periodic world | du | 800 |
| N | `particleCount` | number of particles | – | 400 |
| K | `massByType.length` | number of particle types | – | 4 |
| m | `mass` | inertia of a particle | mu | 1 |
| t_i | `type` | type index of particle i (0…K−1) | – | `i mod K` |
| A_ab | `attractionMatrix[a][b]` | how type a reacts to type b, −1…+1 | dimensionless | see §4.5 |
| S | `interactionStrength` | scale of the pair force | see note | 40 |
| R | `interactionRadius` | range beyond which particles ignore each other | du | 80 |
| γ | `friction` | friction coefficient | 1/tu | 2 |
| dt | `timeStepSeconds` | duration of one step | tu | 0.05 |
| (x, y) | `x`, `y` | position | du | random in [0, L) |
| (vx, vy) | `velocityX`, `velocityY` | velocity | du/tu | 0 |
| (ax, ay) | `accelerationX/Y[i]` | acceleration | du/tu² | computed |
| d | `distance` | separation between two particles | du | computed |
| d̂ | `distance / interactionRadius` (`normalizedDistance`) | separation as a fraction of R | dimensionless | computed |
| c | `REPULSIVE_CORE_FRACTION` | fraction of R that is the repulsive core | dimensionless | 0.3 (hard-coded constant) |
| f | `frictionFactor` | per-step velocity retention = exp(−γ·dt) | dimensionless | exp(−0.1) ≈ 0.904837 |

**Note on the unit of S (a documentation inconsistency).** The code computes `force = S · profile` and then divides by the particle's mass to get acceleration. So S is truly a *force* scale (unit mu·du/tu²). For mass = 1 it is numerically equal to an acceleration, which is why the comment in `world.ts` and the slider text say "acceleration scale". With non-unit masses that wording is inexact. With the default masses it makes no numerical difference.

**Note on `timeStepSeconds`.** The name says "seconds", but the units are arbitrary tu. The UI shows "Simulated time" with no unit.

### 2.2 The pair force profile (INVENTED rule)

Let d̂ = d / R. Let A = A_{t_i, t_j} (row = the particle being pushed, column = the particle doing the pushing). The dimensionless profile P(d̂, A), positive meaning "toward the other particle", is:

```
              ⎧  d̂ / c − 1                                   if d̂ < c         (soft core, repulsive)
P(d̂, A)  =    ⎨  A · ( 1 − |2·d̂ − 1 − c| / (1 − c) )         if c ≤ d̂ < 1     (triangular bump)
              ⎩  0                                            if d̂ ≥ 1         (out of range)
```
with c = 0.3.

Properties (all verified by tests or by arithmetic on the code):
- Core: P goes linearly from −1 at d̂ = 0 to 0 at d̂ = c. It is repulsive for **every** type pair regardless of A.
- Bump: it is 0 at d̂ = c, rises linearly to the value A at the midpoint d̂ = (1 + c)/2 = 0.65, and falls linearly back to 0 at d̂ = 1. So the profile is continuous everywhere (no jumps), but has corners.
- Sign: A > 0 means attraction in the bump zone; A < 0 means repulsion; A = 0 means no interaction beyond the core.
- Consequence (derived, not tested): for an attracting pair (A > 0) the force changes from repulsive to attractive at d = c·R = 24 du (default), so 24 du is a stable resting separation for an isolated attracting pair. A repelling pair (A < 0) has no resting separation.
- At d = 0 the magnitude is the maximum (|P| = 1) but the direction is undefined; the code skips pairs at exactly zero distance (`distanceSquared === 0`). With randomly placed floating-point positions this is vanishingly unlikely.

### 2.3 From profile to force vector to acceleration

For the ordered pair (i = affected particle, j = source particle), with Δ the shortest signed displacement from i to j (see §2.4):

```
d      = √(Δx² + Δy²)                       (computed as sqrt only after the cheap squared test d² < R²)
û      = (Δx, Δy) / d                       (unit vector from i toward j)
F_ij   = S · P(d / R, A_{t_i, t_j})         (signed magnitude; positive pulls i toward j)
a_i   += (F_ij / m_i) · û                   (summed over every j ≠ i with d < R)
```

Notes:
- Pairs are evaluated **separately in both directions** (i from j, and j from i), each with its own matrix entry. If A_ab ≠ A_ba, the two forces are not equal and opposite.
- The force does not depend on either particle's mass. Mass only enters through `a = F / m` (a heavier particle accelerates less). This differs from gravity, where force itself grows with mass.
- Forces are additive: the acceleration of a particle is the plain vector sum of the contributions of all neighbours within R.
- Complexity: N·(N−1) ordered pairs per step (159 600 for N = 400). There is no spatial grid.

### 2.4 Behaviour across world boundaries (periodic distance)

For each axis separately, with raw difference δ = (source coordinate) − (affected coordinate):

```
δ' = δ − L · round(δ / L)
```
This yields a value in about [−L/2, +L/2], the shortest signed separation on the circle of circumference L.

Example (verified by running the code): particle at x = 10 and particle at x = 765, L = 800. Raw δ from the first to the second = 755. δ' = 755 − 800·round(0.94375) = 755 − 800 = **−45**. So they are 45 du apart through the boundary, and the first particle is pulled toward −x (off the left edge), not toward +x.

Assumption: `interactionRadius < worldSize / 2` so a pair can interact through at most one periodic image. Nothing in the code enforces this. The UI limits R to ≤ 200 with L = 800 (so it holds); a hand-edited config could violate it.

Positions after moving are wrapped back into [0, L):
```
x_wrapped = ((x mod L) + L) mod L
```
(the double `mod` handles negative values, because JavaScript's `%` keeps the sign of the dividend).

Particles are therefore never at the boundary "walls"; there are none. The renderer draws each particle once at its wrapped position, so a particle straddling an edge is drawn cut off at that edge rather than appearing on both sides (visual only; the physics is unaffected).

### 2.5 Time integration (semi-implicit Euler with exact friction)

Per step, with all accelerations computed first from the positions at the start of the step:

```
a        = computeAccelerations(positions)             (§2.3)
f        = exp(−γ · dt)
v_new    = (v + a · dt) · f                            (accelerate, then apply friction)
x_new    = wrap( x + v_new · dt )                      (move using the UPDATED velocity)
stepCount += 1
```

Meaning:
- `a · dt` is the change in velocity gained over one step (acceleration × time).
- `v_new · dt` is the distance travelled in one step (velocity × time).
- Using the new velocity for the position update is what makes it "semi-implicit" (also called symplectic Euler). It is first-order accurate. It is more stable for oscillating systems than the plain explicit Euler method, which would use the old velocity.
- Friction: the continuous law dv/dt = −γ·v has the exact solution v(t) = v₀·e^(−γt). Multiplying by f = e^(−γ·dt) once per step reproduces that exactly *for the friction part alone*. The combination "accelerate, then multiply" is still an approximation of the true coupled dynamics.
- For constant acceleration a, the repeated update has a steady speed of a·dt·f/(1−f). With a = 18.57, dt = 0.05, γ = 2 this is ≈ 8.83 du/tu, close to the continuous value a/γ ≈ 9.29. (Illustrative only; real accelerations vary as particles move.)
- All particles are updated from the same pre-step positions, so the result does not depend on particle order.

Friction is applied relative to the fixed coordinate frame ("a medium at rest"). Because of this, the simulation is not Galilean invariant when γ > 0 (see §5).

### 2.6 Initialisation maths

Seeded pseudo-random generator (Mulberry32), all arithmetic on 32-bit unsigned integers:
```
state = seed >>> 0                                  (seed reinterpreted as unsigned 32-bit)
each call:
  state = (state + 0x6D2B79F5) >>> 0
  mixed = imul(state ^ (state >>> 15), state | 1)
  mixed ^= mixed + imul(mixed ^ (mixed >>> 7), mixed | 61)
  output = ((mixed ^ (mixed >>> 14)) >>> 0) / 2³²   ∈ [0, 1)
```
For particle index i = 0 … N−1, in this order:
```
type = i mod K
x    = output₁ · L
y    = output₂ · L
vx = vy = 0
mass = massByType[type] (fallback 1)
```
Consequences: positions are uniform random; the generator is called exactly twice per particle, so for a fixed seed the first k particles are identical regardless of N; seeds are reduced modulo 2³² (negative seeds wrap; fractional seeds are truncated by the UI first; seeds that differ by a multiple of 2³² produce identical worlds).

### 2.7 Relationship between the physical quantities (plain-language summary)
- **Force** (from neighbours) ÷ **mass** = **acceleration**.
- **Acceleration × dt** = how much **velocity** changes this step.
- **Friction** multiplies velocity by f < 1 every step, so velocity (and kinetic energy) bleeds away unless forces keep feeding it.
- **Velocity × dt** = how far the particle **moves** this step.
- **Distance** between particles (the shortest way around the torus) selects where on the force profile they sit, and therefore the strength and sign of the force.
- A **larger radius** extends the range of every interaction and also stretches the repulsive core (it is 0.3·R). A **larger strength** scales every force linearly. A **larger dt** means bigger jumps per step and less numerical accuracy.

### 2.8 Statistics (`measureWorld`)
```
KE        = Σ ½ · m · (vx² + vy²)                  total kinetic energy (energy unit: mu·du²/tu²)
meanSpeed = (Σ √(vx² + vy²)) / N                   du/tu
p         = Σ m · (vx, vy);  netMomentum = |p|     momentum unit: mu·du/tu
P         = number of unordered pairs {i, j} with d² < R²   (periodic distance; strict <)
meanNeighbourCount = 2·P / N                       average count of other particles within R
elapsedTime = stepCount · dt                       uses the dt in the config at display time
```
(N = 0 yields 0 for the means.) Calculation of P is an extra O(N²) pass done once per displayed frame, not once per step.

### 2.9 Real physics vs invented rules

| Element | Status |
| --- | --- |
| `a = F / m` | Real physics (Newton's second law) |
| `KE = ½ m v²`, momentum `p = m v` | Real definitions |
| Viscous (linear) drag, `dv/dt = −γ v`, exact solution `e^(−γt)` | Real physics model for slow motion through a viscous fluid; here the fluid is implicit and always at rest |
| Semi-implicit Euler | Real numerical method, first-order accurate |
| Periodic boundary / minimum-image convention | Standard simulation technique (used in molecular dynamics); not a physical universe, a modelling convenience |
| Pair force profile P (core + triangular bump) | **Invented**. Not derived from any physical interaction |
| Attraction matrix with per-type entries | **Invented** |
| Asymmetric matrix (A_ab ≠ A_ba) | **Invented and non-physical**: it violates Newton's third law |
| Force independent of mass | **Invented** (a modelling choice, unlike gravity) |
| Fixed particle count and types, no creation/destruction | Modelling choice |
| Default parameter values | **Tuned by trial** for visually stable behaviour; not derived from theory |

### 2.10 Assumptions made
1. Particles are dimensionless points; "size" exists only as the soft repulsive core, which is a force, not a collision.
2. Pairwise additivity: no three-body effects.
3. Forces are central (along the line joining the particles) and depend only on distance and type.
4. Interaction is instantaneous.
5. Friction is linear in velocity and acts against velocity relative to the fixed world frame.
6. A single fixed time step, with no adaptive stepping and no collision detection between steps: if two particles approach faster than about (core width)/dt they can pass through each other's core inside one step (not tested).
7. Interaction radius smaller than half the world size.
8. Mass is constant per type and the force does not depend on it.
9. All units are abstract and dimensions are only internally consistent (apart from the S note in §2.1).

---

## 3. Simulation lifecycle

### 3.1 Application start-up
1. `index.html` provides `<div id="root">` and loads `/src/main.tsx` as a module.
2. `main.tsx` imports `./styles.css`, then renders `<App />` inside React `StrictMode` into `#root`.
3. `App` runs its first render:
   - `config` state = `DEFAULT_CONFIG` (from `src/config.ts`).
   - `world` state = `createWorld(DEFAULT_CONFIG)` (lazy initializer). This builds the initial particle list (§3.2). (In development, StrictMode may call the initializer twice; because creation is deterministic, the result is identical.)
   - `isRunning` = `false`. `stepsPerFrame` = 1.
   - `statistics` state = `measureWorld(world, config)`.
   - `canvasRef` is created; the `<canvas>` is 800 × 800 pixels internally, CSS-scaled to `min(800px, 100vh − 32px)`.
4. After mount, effect 1 (`[world, config]`) calls `showCurrentWorld()`: draws the world on the canvas and refreshes statistics. Effect 2 (the loop) does nothing because `isRunning` is false.
5. The simulation is **paused at step 0** until the user presses Start or Step.

### 3.2 Particle initialisation (`createWorld`)
1. Build the seeded generator from `config.randomSeed` (§2.6).
2. For each index 0…N−1: type = index mod K, x and y uniformly random in [0, L), velocity 0, mass from `massByType[type]`.
3. Return `{ size: L, particles, stepCount: 0 }`.

`world.size` is copied from `config.worldSize` at this moment. Later changes to `config.worldSize` would not affect an existing world (the UI cannot change it anyway). Likewise masses are baked into particles at creation.

### 3.3 One simulation step (`stepWorld(world, config)`)
1. **Compute accelerations** (`computeAccelerations`): allocate two `Float64Array`s of length N (zero). For every ordered pair (i, j), i ≠ j: get periodic Δ; if d² ≥ R² or d² = 0, skip; otherwise compute d, look up A = `attractionMatrix[type_i][type_j]`, compute F = S·P(d/R, A), and add F/m_i along û to particle i's acceleration.
2. Compute `f = exp(−γ·dt)`.
3. **For each particle** (in array order): update velocity `v = (v + a·dt)·f` for both components, then position `x += v·dt` and wrap into [0, L).
4. Increment `world.stepCount`.

The world object is **mutated in place**. The step uses no random numbers. The current `config` is passed in on every call, so changes to strength, radius, friction, matrix or dt take effect on the very next step.

### 3.4 Concrete numerical example: two particles, one complete step

**Setup** (default config: S = 40, R = 80, γ = 2, dt = 0.05, c = 0.3, L = 800, matrix from §4.5):

| | type | position (du) | velocity (du/tu) | mass |
| --- | --- | --- | --- | --- |
| Particle A | 0 (Alpha) | (100, 100) | (0, 0) | 1 |
| Particle B | 1 (Beta) | (150, 100) | (0, 2) | 1 |

Relevant matrix entries: `attractionMatrix[0][1] = 0.5` (Alpha is attracted to Beta) and `attractionMatrix[1][0] = −0.5` (Beta is repelled by Alpha). The two entries differ, so the pair is non-reciprocal.

**Step 1a — A feels B** (i = A, j = B)
- Δx = shortestSeparation(150 − 100 = 50) = 50 − 800·round(0.0625) = 50. Δy = 0.
- d² = 2500 < R² = 6400, so the pair interacts. d = 50.
- d̂ = 50 / 80 = 0.625. Since 0.3 ≤ 0.625 < 1 we use the bump:
  P = A·(1 − |2·0.625 − 1 − 0.3| / 0.7) = 0.5·(1 − 0.05/0.7) = 0.5 · 0.928571 = **0.464286** (code output: 0.4642857142857143).
- F = 40 · 0.464286 = 18.5714 (positive: toward B).
- û = (50, 0)/50 = (1, 0).
- a_A = (18.5714 / 1) · (1, 0) = **(18.5714, 0)**.

**Step 1b — B feels A** (i = B, j = A)
- Δx = shortestSeparation(100 − 150 = −50) = −50. Δy = 0. d = 50, d̂ = 0.625.
- A = −0.5, so P = −0.5 · 0.928571 = −0.464286.
- F = 40 · (−0.464286) = −18.5714 (negative: away from A).
- û = (−50, 0)/50 = (−1, 0).
- a_B = (−18.5714 / 1) · (−1, 0) = **(+18.5714, 0)**.

So both particles accelerate toward +x with the same magnitude: A chases B and B runs away from A. The code output was `accelerationX = [18.571428571428573, 18.571428571428573]`, `accelerationY = [0, 0]`.

**Step 2 — friction factor:** f = exp(−2 · 0.05) = exp(−0.1) = **0.9048374**.

**Step 3 — velocity and position updates**

| Particle | new vx = (vx + ax·dt)·f | new vy = (vy + ay·dt)·f | new x = x + vx_new·dt (wrapped) | new y = y + vy_new·dt (wrapped) |
| --- | --- | --- | --- | --- |
| A | (0 + 18.5714·0.05)·0.9048374 = 0.9285714 · 0.9048374 = **0.8402062** | (0 + 0)·0.9048374 = **0** | 100 + 0.8402062·0.05 = **100.0420103** | **100** |
| B | same = **0.8402062** | (2 + 0·0.05)·0.9048374 = **1.8096748** | 150 + 0.0420103 = **150.0420103** | 100 + 1.8096748·0.05 = **100.0904837** |

`stepCount` becomes 1. These match the real output: A = (100.04201030869456, 100), v = (0.840206173890534, 0); B = (150.04201030869456, 100.09048374180361), v = (0.840206173890534, 1.809674836071919).

**Statistics before and after (from the real `measureWorld`)**

| Quantity | Before | After |
| --- | --- | --- |
| Kinetic energy | ½·1·0² + ½·1·2² = 2 | ½·0.8402² + ½·(0.8402² + 1.8097²) = 2.3434 |
| Mean speed | (0 + 2)/2 = 1 | 1.4177 |
| Mean neighbours (pair at d ≈ 50 < 80, so P = 1) | 2·1/2 = 1 | 1 |
| Net momentum \|Σ m v\| | \|(0, 2)\| = 2 | \|(1.6804, 1.8097)\| = 2.4696 |
| Elapsed time | 0 | 1 · 0.05 = 0.05 |

**What this example demonstrates:** with friction on, kinetic energy and momentum both *rose* (2 → 2.34 and 2 → 2.47). That cannot happen in a closed physical system. It happens here because the non-reciprocal matrix makes the two forces fail to cancel (Newton's third law is broken by design). With a symmetric matrix and γ = 0, net momentum would stay constant (§5.3).

### 3.5 Frame loop and user-driven events
- **Start/Pause** toggles `isRunning`. When true, effect 2 requests an animation frame. Each frame runs `stepsPerFrame` calls to `stepWorld`, then `showCurrentWorld()` (draw + statistics), then requests the next frame. The effect is cleaned up (frame cancelled) when any dependency changes: `isRunning`, `stepsPerFrame`, `world` or `config`.
- **Step** (enabled only while paused) calls `stepWorld` once, then `showCurrentWorld()`.
- **Reset** calls `setWorld(createWorld(config))`, a fresh world from the current config and seed, with the current matrix and parameters.
- **Slider/matrix change** goes through `changeConfig(change)`, which creates a new config `{...config, ...change}`. If the change includes `particleCount` or `randomSeed`, the world is also rebuilt; otherwise the existing world continues with the new parameters.
- The simulation is **frame-driven, not clock-driven**: the number of steps per second of wall time is `stepsPerFrame × display refresh rate`. A 120 Hz display runs the same experiment twice as fast as a 60 Hz one, yet gives the same results step for step. Background tabs pause (browser behaviour).

---

## 4. Codebase

### 4.1 Directory tree (excluding `node_modules`, `package-lock.json`)
```
universe-lab/
├── .gitignore               (node_modules, dist)
├── README.md
├── SIMULATION_REPORT.md     (this file)
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── main.tsx
    ├── styles.css
    ├── config.ts
    ├── simulation/
    │   ├── world.ts
    │   ├── forces.ts
    │   ├── step.ts
    │   ├── statistics.ts
    │   └── simulation.test.ts
    ├── rendering/
    │   └── drawWorld.ts
    └── ui/
        ├── App.tsx
        ├── ControlPanel.tsx
        ├── InteractionMatrixEditor.tsx
        └── StatisticsPanel.tsx
```
The folder is not a git repository. Nothing has been committed.

Size: 914 lines in `src/**/*.ts(x)` (including 148 lines of tests and 163 lines of `config.ts`, mostly matrix presets), plus 44 lines of CSS, 12 of HTML and 6 of Vite config = 976 lines in total. The four engine files together are 254 lines including comments.

### 4.2 Responsibility of each file

| File | Responsibility |
| --- | --- |
| `index.html` | Page shell, mounts `/src/main.tsx` |
| `package.json` | Scripts (`dev`, `build` = `tsc --noEmit && vite build`, `test` = `vitest run`, `typecheck`) and dependencies |
| `tsconfig.json` | Strict TypeScript; also `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`, `noEmit`, target ES2022, `jsx: react-jsx`, types `vite/client`; includes `src` and `vite.config.ts` |
| `vite.config.ts` | Vite config with the React plugin; imports `defineConfig` from `vitest/config` so the same file serves tests (no test options set, so Vitest defaults apply) |
| `src/main.tsx` | React entry point |
| `src/styles.css` | Layout and look (dark theme, sidebar, matrix table, statistics grid) |
| `src/config.ts` | `PARTICLE_TYPES` (names and colours), `MatrixPreset` type, `MATRIX_PRESETS` (12 selectable matrices with descriptions; the first is the starting matrix) and `DEFAULT_CONFIG` |
| `src/simulation/world.ts` | Types `SimulationConfig`, `Particle`, `World`; seeded random generator (private); `createWorld` |
| `src/simulation/forces.ts` | `pairForceProfile`, `shortestSeparation`, `computeAccelerations` |
| `src/simulation/step.ts` | `stepWorld` (integration + friction + wrapping) |
| `src/simulation/statistics.ts` | `WorldStatistics` type and `measureWorld` |
| `src/simulation/simulation.test.ts` | 13 Vitest tests of the engine |
| `src/rendering/drawWorld.ts` | Draws one frame on a canvas (read-only on the world) |
| `src/ui/App.tsx` | Owns state, world and animation loop; composes the UI |
| `src/ui/ControlPanel.tsx` | Parameter sliders and seed input (contains a private `ParameterSlider` component) |
| `src/ui/InteractionMatrixEditor.tsx` | Preset dropdown with description (shows "Custom (edited by hand)" when the matrix no longer equals any preset; the selection is derived by comparing matrices, not stored), plus the editable K×K matrix table (number inputs, clamped to [−1, 1], step 0.1; cell background green for attraction, red for repulsion, opacity = magnitude) |
| `src/ui/StatisticsPanel.tsx` | Displays the `WorldStatistics` fields |

UI control ranges (from `ControlPanel.tsx`): speed 1–10 steps/frame (step 1); particle count 50–1000 (step 50); interaction strength 0–200 (step 10); interaction radius 20–200 (step 5); friction 0–10 (step 0.1); seed any integer (input is `Math.trunc(Number(value))`).

Dependencies: runtime `react ^19.3.1`, `react-dom ^19.3.1`; dev `typescript ^7.0.2`, `vite ^8.4.0`, `vitest ^5.1.2`, `@vitejs/plugin-react ^6.3.0`, `@types/react`, `@types/react-dom`. No linter or formatter is configured.

### 4.3 Dependency direction
```
simulation/*    imports only other simulation files (and nothing from React, config, rendering or ui)
config.ts       imports types from simulation/world
rendering/*     imports config.ts and simulation/world (types)
ui/*            imports simulation, rendering and config
simulation.test.ts (inside simulation/) additionally imports ../config for DEFAULT_CONFIG
```
The engine can therefore run in Node (as the tests do) without a browser. The one exception to "simulation imports nothing outside itself" is the test file importing `../config`.

### 4.4 Core types (defined in `src/simulation/world.ts` and `statistics.ts`; full source in §4.6)
`SimulationConfig`, `Particle`, `World` and `WorldStatistics` (in `statistics.ts`) are the only data types of the engine. They are plain objects: no classes, no inheritance. `computeAccelerations` returns `{ accelerationX: Float64Array; accelerationY: Float64Array }`.

### 4.5 Default configuration and matrix presets (verbatim from `src/config.ts`)
```ts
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
```

Summary: world 800 × 800 du; seed 1; 400 particles; four types of mass 1; strength 40; radius 80; friction 2; dt 0.05. Initial speed (UI) = 1 step per frame, paused.

Starting matrix = first preset, "Cycle (default)" (row = affected, column = source). The other 11 presets are listed in the source above: All attractive, All repulsive, Tribalism, Segregation, Opposites attract, Endless chase, Predator, Alliances, Central attractor, Neutral, Irregular. Their descriptions were written from the matrix values; their emergent behaviour was not observed in runs (only the default and a switch to Segregation in the UI were seen).

| | Alpha | Beta | Gamma | Delta |
| --- | --- | --- | --- | --- |
| **Alpha** | 0.6 | 0.5 | 0.0 | −0.5 |
| **Beta** | −0.5 | 0.6 | 0.5 | 0.0 |
| **Gamma** | 0.0 | −0.5 | 0.6 | 0.5 |
| **Delta** | 0.5 | 0.0 | −0.5 | 0.6 |

The default is not symmetric: for example Alpha→Beta = +0.5 but Beta→Alpha = −0.5. The diagonal (0.6) is symmetric by definition.

### 4.6 Core simulation engine — complete source

#### `src/simulation/world.ts`
```ts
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
```

#### `src/simulation/forces.ts`
```ts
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
```

#### `src/simulation/step.ts`
```ts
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
```

#### `src/simulation/statistics.ts`
```ts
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
```

### 4.7 Rendering and UI glue — source

#### `src/rendering/drawWorld.ts`
```ts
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
```

#### `src/ui/App.tsx`
```ts
// Connects the simulation engine to the screen. This is the only file that
// advances time: it owns the world, runs the animation loop and redraws.

import { useEffect, useRef, useState } from "react";
import { DEFAULT_CONFIG } from "../config";
import { drawWorld } from "../rendering/drawWorld";
import { measureWorld } from "../simulation/statistics";
import { stepWorld } from "../simulation/step";
import { createWorld, type SimulationConfig } from "../simulation/world";
import { ControlPanel } from "./ControlPanel";
import { InteractionMatrixEditor } from "./InteractionMatrixEditor";
import { StatisticsPanel } from "./StatisticsPanel";

const CANVAS_SIZE_IN_PIXELS = 800;

export function App() {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  // The world is changed in place by stepWorld; React only needs to know when it is replaced.
  const [world, setWorld] = useState(() => createWorld(DEFAULT_CONFIG));
  const [isRunning, setIsRunning] = useState(false);
  const [stepsPerFrame, setStepsPerFrame] = useState(1);
  const [statistics, setStatistics] = useState(() => measureWorld(world, config));
  const canvasRef = useRef<HTMLCanvasElement>(null);

  function showCurrentWorld() {
    if (canvasRef.current !== null) drawWorld(canvasRef.current, world);
    setStatistics(measureWorld(world, config));
  }

  // Redraw whenever something changed while paused (reset, new settings).
  useEffect(showCurrentWorld, [world, config]);

  // While running, take `stepsPerFrame` simulation steps per animation frame.
  useEffect(() => {
    if (!isRunning) return;
    let animationFrameId = requestAnimationFrame(function advanceOneFrame() {
      for (let step = 0; step < stepsPerFrame; step++) stepWorld(world, config);
      showCurrentWorld();
      animationFrameId = requestAnimationFrame(advanceOneFrame);
    });
    return () => cancelAnimationFrame(animationFrameId);
  }, [isRunning, stepsPerFrame, world, config]);

  /** Changing the particle count or seed changes the initial state, so the world restarts. */
  function changeConfig(change: Partial<SimulationConfig>) {
    const newConfig = { ...config, ...change };
    setConfig(newConfig);
    if (change.particleCount !== undefined || change.randomSeed !== undefined) {
      setWorld(createWorld(newConfig));
    }
  }

  return (
    <div className="layout">
      <canvas ref={canvasRef} width={CANVAS_SIZE_IN_PIXELS} height={CANVAS_SIZE_IN_PIXELS} />
      <div className="sidebar">
        <h1>Universe Lab</h1>
        <div className="button-row">
          <button onClick={() => setIsRunning(!isRunning)}>{isRunning ? "Pause" : "Start"}</button>
          <button
            disabled={isRunning}
            onClick={() => {
              stepWorld(world, config);
              showCurrentWorld();
            }}
          >
            Step
          </button>
          <button onClick={() => setWorld(createWorld(config))}>Reset</button>
        </div>
        <ControlPanel
          config={config}
          stepsPerFrame={stepsPerFrame}
          onStepsPerFrameChange={setStepsPerFrame}
          onConfigChange={changeConfig}
        />
        <InteractionMatrixEditor
          attractionMatrix={config.attractionMatrix}
          onChange={(attractionMatrix) => changeConfig({ attractionMatrix })}
        />
        <StatisticsPanel statistics={statistics} />
      </div>
    </div>
  );
}
```

### 4.8 How simulation, rendering and UI communicate
- **One-way data flow.** The engine exports plain functions (`createWorld`, `stepWorld`, `measureWorld`) and plain data. It never calls into the UI or the renderer, and has no callbacks, events or subscriptions.
- **`App.tsx` is the only coordinator.** It holds `config` (React state, replaced immutably), `world` (React state holding a mutable object), `isRunning`, `stepsPerFrame`, `statistics`, and a ref to the canvas.
- **The world is mutated in place** by `stepWorld`. React is told nothing about it. Instead, after stepping, `App` explicitly calls `showCurrentWorld()`, which (a) calls `drawWorld(canvas, world)` and (b) calls `setStatistics(measureWorld(world, config))`. The `setStatistics` call is what triggers a React re-render roughly once per animation frame while running; this re-renders the whole `App` tree including the matrix table (cheap at this size, but not optimised).
- **Rendering** (`drawWorld`) reads `world.particles` and `world.size`, clears the canvas to `#0b0d14`, and draws one filled circle per particle (radius 2.5 canvas pixels, colour from `PARTICLE_TYPES[type].color`). Scale = `canvas.width / world.size`. It does not change the simulation and does not draw the interaction radius, forces or velocities.
- **Controls to engine:** `ControlPanel` and `InteractionMatrixEditor` call `onConfigChange(partialConfig)` / `onChange(newMatrix)`. `App.changeConfig` merges them into a new `config` object, which is passed to the next `stepWorld` call. Parameters read live every step: `attractionMatrix`, `interactionStrength`, `interactionRadius`, `friction`, `timeStepSeconds`. Parameters read only at world creation: `worldSize`, `randomSeed`, `particleCount`, `massByType`. `speed` (`stepsPerFrame`) belongs to `App`, not to the engine.
- **Data crossing the boundary:** engine to UI = `World`, `WorldStatistics`; UI to engine = `SimulationConfig`. Particle type names and colours live in `config.ts`, which the engine never reads.

---

## 5. Scientific limitations

### 5.1 What this simulation cannot represent
- Real forces (gravity, electromagnetism, nuclear, chemical bonding), quantum effects, relativity, thermodynamics (there is no temperature, entropy model, heat bath or thermostat), fluids, elasticity, or collisions between extended bodies.
- Rotation of particles, shape, or internal degrees of freedom.
- Three dimensions, or non-periodic geometry.
- Creation, destruction, merging or conversion of particles; chemistry; any form of memory, information storage, signalling or metabolism.
- Quantitative prediction: nothing is calibrated; all units are arbitrary.

### 5.2 Known inaccuracies and simplifications
- The force law is invented (§2.9). Structures are produced by arbitrary matrix values and parameters, not by physical principles.
- Integration is first-order (semi-implicit Euler) with a fixed dt = 0.05 tu. Accuracy degrades if speeds × dt approach the core size (0.3·R = 24 du by default). Earlier probe runs with strength 200 produced mean speeds ≈ 400 du/tu (≈ 20 du per step, comparable to the core size), i.e. numerically coarse behaviour; the shipped default strength (40) is much lower. A systematic stability study was not done.
- Friction acts relative to a fixed frame, so the model is not Galilean invariant (a uniformly drifting cloud is slowed by the "medium", which is not modelled).
- O(N²) force computation; wall-clock cost was measured only in Node under Vitest: about 2.4 ms per step at 400 particles and about 5.5 ms per step at 600. A cost of ≈ 24 ms per animation frame at 400 particles and 10 steps per frame is an extrapolation, not a browser measurement, so speed 10 may not reach 60 frames per second even at the default count.
- The same attraction value applies at every distance within the bump; there is no attractive well in the physical sense, and the force has corners (non-smooth derivative) at d̂ = 0.3, 0.65 and 1.
- Rendering draws particles only once (no wrap-around duplicates at the edges), on a non-DPI-scaled canvas.

### 5.3 Conservation of energy and momentum
- **Momentum.** Conserved **only** when (a) the matrix is symmetric (A_ab = A_ba for all pairs) and (b) friction = 0. Then every pair force is equal and opposite (the force does not depend on mass, so equal-and-opposite forces give equal-and-opposite momentum changes), and the periodic world has no walls that could absorb momentum. A test confirms this: 80 particles, masses 1–4, symmetric matrix, γ = 0, 100 steps, net momentum < 1e-9 (floating-point round-off only). With a symmetric matrix and γ > 0, net momentum shrinks exactly by the factor f every step (derived from the update rule; not separately tested). With an asymmetric matrix momentum is not conserved and can grow (the example in §3.4 shows 2 → 2.47 in one step).
- **Kinetic energy** alone is never conserved: it is exchanged with potential energy of the interaction, drained by friction, and (with an asymmetric matrix) can be pumped up by non-reciprocal forces (§3.4).
- **Total mechanical energy (kinetic + potential).** The code does not compute or display potential energy, so this quantity is not available. In theory, a symmetric matrix gives a central, distance-only force, which derives from a potential, so total energy should be approximately conserved when γ = 0 (semi-implicit Euler conserves a nearby "shadow" energy rather than the exact one). This has not been checked numerically.
- **Angular momentum** is not computed and would not be conserved even in the symmetric case, because the periodic square world is not rotationally symmetric.
- The statistics panel shows momentum and kinetic energy, so users can watch these effects directly.

### 5.4 Determinism
- Within a single JavaScript engine and the same code: **fully deterministic.** Initial positions come only from the seeded generator, the step uses no randomness, the summation order is fixed (loops over `i` then `j` in array order) and all particles read the same pre-step positions. A test confirms: same seed + config → identical worlds after 100 steps (`toEqual` on all floating-point values); different seeds → different first particle.
- Reproducibility requires the same **configuration history**, not just the same starting configuration. If parameters or the matrix are changed mid-run, the run differs from one that did not change them. Pausing, single-stepping and the speed setting do not change results (steps are discrete); only the order and number of steps matter.
- Cross-engine bit-identical results are **not guaranteed**. The step uses `Math.exp`, whose last-digit results are implementation-defined in JavaScript. The system is also chaotic-like (many interacting particles), so tiny numeric differences could grow over long runs. This was not tested across browsers.
- Seeds: the generator uses `seed >>> 0`, so seeds are taken modulo 2³² (negative seeds wrap; two seeds differing by 2³² give identical worlds).

### 5.5 Biological evolution
**None.** There is no reproduction, no heredity, no variation or mutation, no selection, no fitness, no metabolism, no birth or death, no genome and no information stored in structures. Particle count and types are fixed for the life of a world. Structures that emerge (clusters, groups) are spatial patterns of particles under fixed forces. They must not be described as living or evolving.

---

## 6. Implementation status

### 6.1 Implemented
- Particle world with position, velocity, mass and type; periodic boundaries.
- Configurable, per-type attraction/repulsion matrix, interaction radius, strength, friction.
- Seeded, reproducible initialisation; deterministic step.
- UI: canvas; Start/Pause; Step (paused only); Reset; speed (1–10 steps per frame); particle count; interaction strength; interaction radius; friction; random seed; editable 4×4 matrix with a dropdown of 12 presets and a description of the selected one; statistics (steps, simulated time, particles, kinetic energy, mean speed, mean neighbours in radius, net momentum).
- README (concept, rules, step description, file responsibilities, how to change rules, experiments, limitations).
- 13 engine tests.

### 6.2 Tested
**Automated (Vitest, `npm test`, 13 tests passing at last run; `npm run build`, which includes `tsc --noEmit`, also succeeded):**
- `pairForceProfile` (3 tests): repulsive in the core for any attraction (and exactly −1 at d̂ = 0); value equals the attraction at d̂ = 0.65; continuous at the core edge, zero at d̂ = 1 and beyond.
- `shortestSeparation` (1 test): 98 → −2, −98 → 2, 30 → 30 for L = 100.
- `computeAccelerations` (4 tests): equal and opposite accelerations for a symmetric attracting pair; magnitude at the peak equals S·A/m including a mass-4 partner; zero beyond the radius; interaction across the periodic boundary by the short route (sign check).
- `stepWorld` (3 tests): friction-only decay matches `10·exp(−1.5·t)` to 9 decimals over 40 steps; momentum conservation (symmetric, γ = 0, masses 1–4); positions stay inside [0, L) for 50 default steps.
- Reproducibility (2 tests): identical worlds for identical seed/config; different seed gives a different first-particle x.

**Manual (Cursor built-in browser, one session):**
- App loads; Start toggled to Pause; Step became disabled while running; the simulation ran and clusters formed (screenshot near step 391). The numeric statistics panel was only partly visible in the screenshot.
- Matrix preset dropdown: selecting "Segregation" updated all 16 matrix cells; filling one cell with 0.5 switched the dropdown to "Custom (edited by hand)" and showed the hand-edit message (screenshot). Typing negative numbers or clearing a cell was still not tested.

**Headless exploratory runs** (temporary test files, since deleted): behaviour tabulated in §1.4 and the timing figures in §5.2.

### 6.3 Not tested
- Pause, Step and Reset button behaviour in the browser; the sliders, the seed input and the matrix editor (typing, clearing, negative numbers) were never exercised in a browser.
- Any rendering or UI component automatically (no UI tests).
- `measureWorld` outputs other than net momentum (the worked example in §3.4 gave one set of values that agree with hand arithmetic, but there is no committed test).
- Particle-type distribution in `createWorld`; behaviour with non-multiple-of-4 particle counts.
- The "at least once crosses a boundary" aspect: the in-bounds test does not guarantee any particle actually crosses an edge in 50 steps.
- Long-run numerical stability at the default settings; behaviour at extreme slider values.
- All experiments listed in the README. They are suggestions derived from the rule structure; only the momentum experiment (symmetric matrix, γ = 0) corresponds to an automated test. In particular the "segregation" and "friction 10 freezes everything" claims were not run.
- Cross-browser behaviour; performance in a browser.

### 6.4 Known bugs and unresolved issues
No crashing bug is known. Items below are real behaviours or risks found on review; none was fixed because this task forbade modifying code.
1. **Documentation inconsistency (strength unit):** `world.ts` and the UI call `interactionStrength` an "acceleration scale", but the code divides it by mass, so it is a force scale (equal to acceleration only when mass = 1).
2. **Documentation inconsistency (README reference):** the comment above `computeAccelerations` in `forces.ts` refers to README section "Limitations", but the section is titled "Scientific limitations".
3. **Naming:** `timeStepSeconds` implies seconds; units are arbitrary.
4. **No validation:** nothing enforces `interactionRadius < worldSize/2`, a square matrix of the right size, `massByType.length` equal to the matrix size, or one `PARTICLE_TYPES` entry per type. Violations (only possible via hand-edited config) give wrong physics or `undefined` lookups (partially guarded by `?? 1` for mass and `?? "#ffffff"` for colour).
5. **Matrix editor input handling (unverified risk):** the handler uses `Number(event.target.value)`, which turns an empty string into 0, so clearing a cell or typing a minus sign first may behave awkwardly. Not tested in a browser.
6. **Particle count and seed sliders restart the world on every change event**, including each tick while dragging the slider; and the seed input likewise on each keystroke.
7. **Seed edge cases:** the seed is reduced modulo 2³²; a cleared seed field becomes 0.
8. **Performance:** O(N²) with an additional O(N²) neighbour count each displayed frame; speed settings near the maximum with several hundred particles probably cannot sustain 60 fps (estimate).
9. **Wall-clock speed depends on display refresh rate** (frame-driven loop), though results step-for-step do not.
10. **Rendering:** no wrap-around drawing at edges; no high-DPI scaling.
11. **Possible numerical tunnelling:** at high strength or speed, particles may pass through each other's repulsive core within one step.
12. **Redundant redraw:** effect 1 also fires on every config change while running, in addition to the loop's redraw (harmless).
13. **Verification of observed phenomena is thin** (see §1.4): only clustering was seen.

### 6.5 Deviations from the original requirements
- **Dependencies:** Vitest and `@vitejs/plugin-react` are devDependencies in addition to React, Vite and TypeScript (the brief said "no unnecessary dependencies"; tests and the React plugin were judged necessary). No ESLint or Prettier was added.
- **Speed control:** implemented as an integer "steps per frame" (1–10), not a continuous time-scale factor.
- **Live adjustability:** strength, radius, friction and matrix change the running simulation immediately. Particle count and seed cannot be changed in-place: changing them restarts the world, because they define the initial state.
- **Not exposed in the UI:** time step, world size, particle masses and the number of types (these are set in `src/config.ts`). The repulsive-core fraction is a hard-coded constant, not a parameter.
- **Seed scope:** the seed affects only initial positions (types are assigned round-robin, velocities start at zero, the matrix is set by hand, no random numbers are used during stepping).
- **Random generator file:** the brief asked for separation of concerns; the generator lives as a private function in `world.ts` rather than its own file.
- **Review pass:** the brief asked for a final review of every file to remove complexity. During the build I counted lines (813 total at that time; 976 after the preset feature was added, still below the 1 000-line target), corrected one inaccurate comment (momentum in `statistics.ts`) and tuned default parameters, but did not do a separate full line-by-line second pass. The present review (this report) found the issues in §6.4.
- **Scientific-integrity documentation:** the README separates real from invented rules, but its experiments section includes untested expectations (§6.3).
- **Default parameters** were tuned empirically after a first set (600 particles, strength 200) produced very dense, very fast clumps; the current values (400, 40) were chosen and viewed, not derived.
