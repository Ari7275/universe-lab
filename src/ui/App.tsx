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
