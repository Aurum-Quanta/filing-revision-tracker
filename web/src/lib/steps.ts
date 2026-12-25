import type { Publication, Revision } from "./types";

// The in-between list only exists when the value changed more than once.
const MIN_STEPS_FOR_DETAIL = 2;

/** Every report of the figure in order, or none when there is nothing in between. */
export function reportsInBetweenDetail(revision: Revision): Publication[] {
  return revision.steps.length < MIN_STEPS_FOR_DETAIL ? [] : [revision.first, ...revision.steps];
}
