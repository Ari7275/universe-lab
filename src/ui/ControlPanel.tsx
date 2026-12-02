// Sliders for the numeric parameters. Each one says what it does in the physics.

import type { SimulationConfig } from "../simulation/world";

interface ControlPanelProps {
  config: SimulationConfig;
  stepsPerFrame: number;
  onStepsPerFrameChange: (stepsPerFrame: number) => void;
  onConfigChange: (change: Partial<SimulationConfig>) => void;
}

interface ParameterSliderProps {
  label: string;
  description: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}

function ParameterSlider({ label, description, value, min, max, step, onChange }: ParameterSliderProps) {
  return (
    <label className="parameter">
      <span>
        {label}: <strong>{value}</strong>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <small>{description}</small>
    </label>
  );
}

export function ControlPanel({ config, stepsPerFrame, onStepsPerFrameChange, onConfigChange }: ControlPanelProps) {
  return (
    <section>
      <h2>Parameters</h2>
      <ParameterSlider
        label="Speed (steps per frame)"
        description="How many time steps are computed between screen redraws."
        value={stepsPerFrame}
        min={1}
        max={10}
        step={1}
        onChange={onStepsPerFrameChange}
      />
      <ParameterSlider
        label="Particle count"
        description="Changing this restarts the world from the seed."
        value={config.particleCount}
        min={50}
        max={1000}
        step={50}
        onChange={(particleCount) => onConfigChange({ particleCount })}
      />
      <ParameterSlider
        label="Interaction strength"
        description="Acceleration scale of the pair force."
        value={config.interactionStrength}
        min={0}
        max={200}
        step={10}
        onChange={(interactionStrength) => onConfigChange({ interactionStrength })}
      />
      <ParameterSlider
        label="Interaction radius"
        description="Distance beyond which particles ignore each other."
        value={config.interactionRadius}
        min={20}
        max={200}
        step={5}
        onChange={(interactionRadius) => onConfigChange({ interactionRadius })}
      />
      <ParameterSlider
        label="Friction"
        description="Velocity decays as exp(-friction * time). Zero means no energy loss."
        value={config.friction}
        min={0}
        max={10}
        step={0.1}
        onChange={(friction) => onConfigChange({ friction })}
      />
      <label className="parameter">
        <span>Random seed</span>
        <input
          type="number"
          step={1}
          value={config.randomSeed}
          onChange={(event) => onConfigChange({ randomSeed: Math.trunc(Number(event.target.value)) })}
        />
        <small>Sets the initial particle positions. Changing it restarts the world.</small>
      </label>
    </section>
  );
}
