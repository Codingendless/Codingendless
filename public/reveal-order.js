import { randomStream, shuffled } from "./random.js";

export const GRID_SIZE = 10;
export const TOTAL_SLOTS = GRID_SIZE ** 2;

// Shuffle the full grid with a stable seed so each catalog entry keeps its cell.
const slots = Array.from({ length: TOTAL_SLOTS }, (_, index) => index);
export const revealOrder = shuffled(slots, randomStream(1187468782));
