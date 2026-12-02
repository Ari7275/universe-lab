// Editable attraction/repulsion matrix. Row = the particle that reacts,
// column = the particle it reacts to. Green = attraction, red = repulsion.

import { MATRIX_PRESETS, PARTICLE_TYPES } from "../config";

interface InteractionMatrixEditorProps {
  attractionMatrix: number[][];
  onChange: (attractionMatrix: number[][]) => void;
}

const CUSTOM_OPTION_VALUE = "custom";

function matricesAreEqual(first: number[][], second: number[][]): boolean {
  return first.every((row, rowIndex) => row.every((value, columnIndex) => value === second[rowIndex]?.[columnIndex]));
}

function cellColor(attraction: number): string {
  const hue = attraction >= 0 ? 140 : 0;
  return `hsl(${hue} 60% 30% / ${Math.abs(attraction)})`;
}

export function InteractionMatrixEditor({ attractionMatrix, onChange }: InteractionMatrixEditorProps) {
  function setAttraction(row: number, column: number, value: number) {
    const clampedValue = Math.max(-1, Math.min(1, value));
    onChange(
      attractionMatrix.map((rowValues, rowIndex) =>
        rowIndex === row
          ? rowValues.map((existing, columnIndex) => (columnIndex === column ? clampedValue : existing))
          : rowValues,
      ),
    );
  }

  // The selection is derived, not stored: once a cell is edited the matrix no longer equals any preset.
  const selectedPreset = MATRIX_PRESETS.find((preset) => matricesAreEqual(preset.matrix, attractionMatrix));

  return (
    <section>
      <h2>Interaction matrix</h2>
      <select
        value={selectedPreset?.name ?? CUSTOM_OPTION_VALUE}
        onChange={(event) => {
          const chosenPreset = MATRIX_PRESETS.find((preset) => preset.name === event.target.value);
          if (chosenPreset !== undefined) onChange(chosenPreset.matrix);
        }}
      >
        {MATRIX_PRESETS.map((preset) => (
          <option key={preset.name} value={preset.name}>
            {preset.name}
          </option>
        ))}
        {selectedPreset === undefined && (
          <option value={CUSTOM_OPTION_VALUE} disabled>
            Custom (edited by hand)
          </option>
        )}
      </select>
      <small>{selectedPreset?.description ?? "You edited the matrix by hand, so it no longer matches a preset."}</small>
      <small>Row reacts to column. +1 attracts, -1 repels. Not required to be symmetric.</small>
      <table>
        <thead>
          <tr>
            <th />
            {PARTICLE_TYPES.map((type) => (
              <th key={type.name} style={{ color: type.color }}>
                {type.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {attractionMatrix.map((rowValues, row) => (
            <tr key={PARTICLE_TYPES[row]?.name}>
              <th style={{ color: PARTICLE_TYPES[row]?.color }}>{PARTICLE_TYPES[row]?.name}</th>
              {rowValues.map((attraction, column) => (
                <td key={column} style={{ background: cellColor(attraction) }}>
                  <input
                    type="number"
                    min={-1}
                    max={1}
                    step={0.1}
                    value={attraction}
                    onChange={(event) => setAttraction(row, column, Number(event.target.value))}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
