const TAU = Math.PI * 2;

export function normalizePhase(phase) {
  if (!Number.isFinite(phase)) return 0;
  return ((phase % 1) + 1) % 1;
}

/**
 * Sort lit grid slots clockwise around the portrait center (starting from 12 o'clock)
 * so the sequence follows the clockwise elliptical orbit around the frame.
 */
export function buildOrbitOrder(slots, gridSize = 10) {
  const half = (gridSize - 1) / 2;
  return [...slots].sort((a, b) => {
    const ax = a % gridSize - half;
    const ay = Math.floor(a / gridSize) - half;
    const bx = b % gridSize - half;
    const by = Math.floor(b / gridSize) - half;

    const angleA = (Math.atan2(ax, -ay) + TAU) % TAU;
    const angleB = (Math.atan2(bx, -by) + TAU) % TAU;
    if (Math.abs(angleA - angleB) > 1e-6) return angleA - angleB;

    const distA = Math.hypot(ax, ay);
    const distB = Math.hypot(bx, by);
    if (Math.abs(distA - distB) > 1e-6) return distB - distA;
    return a - b;
  });
}

export function phaseToStopIndex(phase, count) {
  if (!Number.isInteger(count) || count <= 0) return -1;
  return Math.floor(normalizePhase(phase) * count) % count;
}

export function stopIndexToPhase(index, count) {
  if (!Number.isInteger(count) || count <= 0) return 0;
  const wrapped = ((index % count) + count) % count;
  return wrapped / count;
}

export function remainingStopSeconds(phase, count, stepSeconds) {
  if (!Number.isInteger(count) || count <= 0 || stepSeconds <= 0) return 0;
  const scaled = normalizePhase(phase) * count;
  const fractionDone = scaled - Math.floor(scaled);
  return Math.max(0, (1 - fractionDone) * stepSeconds);
}

export function shouldPauseOrbit(state) {
  return Boolean(
    !state.playing ||
    state.hidden ||
    state.revealing ||
    state.artOnly ||
    state.dialogOpen ||
    state.manualTileHover ||
    state.manualPreviewHover ||
    state.manualFocus ||
    state.draggingFog ||
    !(state.stopCount > 0)
  );
}

export function shouldAdvanceOrbit(state) {
  return !shouldPauseOrbit(state) && !state.holding;
}
