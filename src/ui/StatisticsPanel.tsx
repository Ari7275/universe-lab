// Read-only display of measurements taken from the world.

import type { WorldStatistics } from "../simulation/statistics";

export function StatisticsPanel({ statistics }: { statistics: WorldStatistics }) {
  return (
    <section>
      <h2>Statistics</h2>
      <dl>
        <dt>Steps</dt>
        <dd>{statistics.stepCount}</dd>
        <dt>Simulated time</dt>
        <dd>{statistics.elapsedTime.toFixed(1)}</dd>
        <dt>Particles</dt>
        <dd>{statistics.particleCount}</dd>
        <dt>Kinetic energy</dt>
        <dd>{statistics.totalKineticEnergy.toFixed(0)}</dd>
        <dt>Mean speed</dt>
        <dd>{statistics.meanSpeed.toFixed(2)}</dd>
        <dt>Mean neighbours in radius</dt>
        <dd>{statistics.meanNeighbourCount.toFixed(1)}</dd>
        <dt>Net momentum</dt>
        <dd>{statistics.netMomentumMagnitude.toFixed(2)}</dd>
      </dl>
    </section>
  );
}
