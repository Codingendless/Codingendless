import assert from "node:assert/strict";
import test from "node:test";
import {
  buildOrbitOrder,
  normalizePhase,
  phaseToStopIndex,
  remainingStopSeconds,
  shouldAdvanceOrbit,
  shouldPauseOrbit,
  stopIndexToPhase
} from "../public/orbit-loop.js";

test("sorts grid slots clockwise around the portrait center starting from 12 o'clock", () => {
  // Top-right (col 5, row 0), right (col 9, row 4), bottom-right (col 5, row 9), left (col 0, row 5), top-left (col 4, row 0)
  const slots = [50, 95, 49, 4, 5];
  assert.deepEqual(buildOrbitOrder(slots, 10), [5, 49, 95, 50, 4]);
});

test("maps orbital phase cleanly to stop indices across wraps and boundaries", () => {
  assert.equal(normalizePhase(-0.25), 0.75);
  assert.equal(normalizePhase(1.25), 0.25);
  assert.equal(phaseToStopIndex(0, 24), 0);
  assert.equal(phaseToStopIndex(0.25, 24), 6);
  assert.equal(phaseToStopIndex(0.9999, 24), 23);
  assert.equal(phaseToStopIndex(1.0, 24), 0);
  assert.equal(phaseToStopIndex(0.5, 0), -1);
  assert.equal(stopIndexToPhase(6, 24), 0.25);
  assert.equal(stopIndexToPhase(-1, 4), 0.75);
});

test("computes remaining dwell time inside the active orbital stop", () => {
  assert.ok(Math.abs(remainingStopSeconds(0, 4, 3.2) - 3.2) < 1e-6);
  assert.ok(Math.abs(remainingStopSeconds(0.125, 4, 3.2) - 1.6) < 1e-6);
  assert.ok(Math.abs(remainingStopSeconds(0.24, 4, 3.2) - 0.128) < 1e-6);
  assert.equal(remainingStopSeconds(0.5, 0, 3.2), 0);
});

test("pauses orbital loop on any manual viewing or blocking state and resumes otherwise", () => {
  const idle = {
    playing: true,
    hidden: false,
    revealing: false,
    artOnly: false,
    dialogOpen: false,
    manualTileHover: false,
    manualPreviewHover: false,
    manualFocus: false,
    draggingFog: false,
    stopCount: 24
  };
  assert.equal(shouldPauseOrbit(idle), false);

  for (const key of [
    "hidden",
    "revealing",
    "artOnly",
    "dialogOpen",
    "manualTileHover",
    "manualPreviewHover",
    "manualFocus",
    "draggingFog"
  ]) {
    assert.equal(shouldPauseOrbit({ ...idle, [key]: true }), true, `expected pause when ${key} is true`);
  }

  assert.equal(shouldPauseOrbit({ ...idle, playing: false }), true);
  assert.equal(shouldPauseOrbit({ ...idle, stopCount: 0 }), true);

  assert.equal(shouldAdvanceOrbit({ ...idle, holding: false }), true);
  assert.equal(shouldAdvanceOrbit({ ...idle, holding: true }), false);
  assert.equal(shouldAdvanceOrbit({ ...idle, manualTileHover: true, holding: false }), false);
});
