import type { Flow } from "./types.js";

/**
 * Buy a phone number: shows where to search and pick a number.
 * It STOPS at the search results and never clicks Buy on a number (buying debits the wallet).
 * The instructions are plain English: after the first run, adjust them to the console's real labels.
 */
const flow: Flow = {
  id: "buy-number",
  title: "Buy a phone number",
  blur: ["[data-test=\"balance\"]"],
  steps: [
    {
      name: "numbers",
      caption: "Open Numbers in the console.",
      goto: "/app/numbers",
      waitMs: 1500,
    },
    {
      name: "open-buy",
      caption: "Click Buy Number to search the number inventory.",
      // Opens the search screen only; it does not buy anything.
      act: "click the button that opens the screen to buy a new phone number",
      allowRisky: true,
      waitMs: 1500,
    },
    {
      name: "filters",
      caption: "Choose the country and the number type you need.",
      act: ["choose India in the country filter"],
      waitMs: 1000,
    },
    {
      name: "results",
      caption: "Search, then pick a number from the results. The monthly fee is shown for each number.",
      act: "click the Search button",
      waitMs: 2500,
      holdSec: 3,
    },
  ],
};

export default flow;
