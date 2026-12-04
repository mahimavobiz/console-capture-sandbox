# Console capture

Records Vobiz console flows with [Stagehand](https://docs.stagehand.dev) and turns them into short, silent, looping clips for the docs. When the console UI changes, the GitHub workflow re-records the clip and opens a pull request. Nobody records by hand.

## What it makes

For a flow such as `buy-number`:

| File | Used for |
| --- | --- |
| `images/console/buy-number/poster.webp` | The still image readers see straight away |
| `images/console/buy-number/clip.webm` and `clip.mp4` | The clip, loaded only when it scrolls into view |
| `tools/console-capture/baseline/buy-number/step-NN.png` | Last frames, to spot what changed next time |
| `tools/console-capture/cache/` | Stagehand's saved actions, so repeat runs use few or no AI calls |

Show it on a page:

```mdx
import { ConsoleClip } from "/snippets/console-clip.jsx";

<ConsoleClip flow="buy-number" caption="Search the inventory and pick a number." />
```

## Safety

- Use a **test account with fake data**, never a customer account.
- The script **blocks** any step that could spend money or confirm something (confirm, pay, checkout, purchase, recharge, top up).
- Steps with words like buy, delete or release run only when the step is marked `allowRisky` (for buttons that just open a screen).
- The buy-number flow stops at the search results. It never buys a number.
- Auth IDs (MA_/SA_), emails and long tokens are replaced in the page before each screenshot. Add CSS selectors to a flow's `blur` list for anything else (for example the balance).
- Login values are passed to Stagehand as variables, so they are not sent to the AI model.

## Run it on your Mac first

```bash
brew install ffmpeg                    # once
cd tools/console-capture
cp .env.example .env                   # then fill in the test account and GEMINI_API_KEY
npm ci
HEADLESS=false npm run capture -- --flow buy-number
```

`HEADLESS=false` opens a visible browser so you can watch each step. If a step fails, change its plain-English instruction in `flows/buy-number.ts` to match the console's real button labels, and run again.

## Run it in GitHub Actions

Two workflows live in `.github/workflows/`:

- **`ci.yml` (CI):** runs on every push to `main` and every pull request. It typechecks, starts the Demo Console, records `buy-number` with the offline demo, and checks that `clip.mp4`, `clip.webm` and `poster.webp` are valid. It needs no secrets. The clip is attached to the run as an artifact.
- **`console-capture.yml` (CD):** records every flow against the real test console every Monday, when you start it from the Actions tab (optionally for one flow, or with `force`), and when a flow or the capture script changes on `main`. If a clip changed, it opens a pull request from `bot/console-capture` into `main`. It never pushes to `main`.

To turn on the CD workflow:

1. Add three repository secrets (Settings > Secrets and variables > Actions): `CONSOLE_TEST_EMAIL`, `CONSOLE_TEST_PASSWORD`, `GEMINI_API_KEY`. Without them the workflow skips with a warning.
2. Optional: add a repository variable `CONSOLE_URL` (for example the staging console) and `STAGEHAND_MODEL`.
3. In Settings > Actions > General, allow GitHub Actions to create and approve pull requests.

## Add a flow

Copy `flows/buy-number.ts` to `flows/<name>.ts`, change the steps, and run `npm run capture -- --flow <name>`. Keep each clip to 3 to 6 screens.

## Cost

Stagehand is free. AI calls go to Gemini: the first run of a flow pays for each step, later runs replay the cache and cost close to nothing until the page changes.
