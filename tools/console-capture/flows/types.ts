/** One screen in a console walkthrough. */
export interface Step {
  /** Short id, used for the frame file name. */
  name: string;
  /** What the reader should notice on this screen (used in the docs caption and alt text). */
  caption: string;
  /** Open this URL before the step (full URL or a path on the console). */
  goto?: string;
  /** Plain-English instructions for Stagehand, run in order. */
  act?: string | string[];
  /** Extra wait after the actions, for animations or slow lists (ms). */
  waitMs?: number;
  /** How long this frame stays on screen in the clip (seconds). Default 1.8. */
  holdSec?: number;
  /**
   * Needed for an instruction that contains a risky word (buy, delete, release, ...).
   * Words that spend money or confirm anything (confirm, pay, checkout, purchase) are ALWAYS blocked.
   */
  allowRisky?: boolean;
}

export interface Flow {
  id: string;
  title: string;
  steps: Step[];
  /** CSS selectors to blur on every screenshot (balance pill, user menu, ...). */
  blur?: string[];
}
