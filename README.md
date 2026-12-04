# Console capture sandbox

Test the console-clip pipeline on your Mac before it goes anywhere near the Vobiz docs repo.

- `mock-console/`: **Demo Console**, a small fake console (login, Numbers, buy-a-number search). Not a real product.
- `tools/console-capture/`: the same capture tool that will go into the docs repo.
- `preview.html`: shows the finished clip the way a docs page will (instant still image, video loads on scroll).

Nothing here touches the docs repo, GitHub or a real account.

## 1. Set up (once)

```bash
brew install ffmpeg
cd ~/console-capture-sandbox/tools/console-capture
npm ci
```

Needs Node 18+ and Google Chrome.

## 2. Start the Demo Console (keep this terminal open)

```bash
cd ~/console-capture-sandbox
node mock-console/server.mjs
```

Open http://localhost:4000 to look around (any email, password `demo1234`).

## 3. Test without an AI key (fixed clicks)

In a second terminal:

```bash
cd ~/console-capture-sandbox/tools/console-capture
CONSOLE_URL=http://localhost:4000 CONSOLE_EMAIL=demo@example.com CONSOLE_PASSWORD=demo1234 \
GOOGLE_GENERATIVE_AI_API_KEY=offline HEADLESS=false npm run demo:offline
```

You'll see Chrome log in, open Numbers, search India, and the terminal prints the clip sizes.
Then open `preview.html` in Chrome (double-click it) to see the clip.

## 4. Test with Stagehand + Gemini (the real thing)

Get a free Gemini API key at https://aistudio.google.com/apikey, then:

```bash
cd ~/console-capture-sandbox/tools/console-capture
CONSOLE_URL=http://localhost:4000 CONSOLE_EMAIL=demo@example.com CONSOLE_PASSWORD=demo1234 \
GEMINI_API_KEY=your-key HEADLESS=false npm run capture -- --flow buy-number --force
```

This time Gemini reads the page and decides what to click from the plain-English steps in `flows/buy-number.ts`.

## 5. Test a UI change

Stop the Demo Console (Ctrl+C) and start the "redesigned" version: new button labels, a moved button, new colours.

```bash
MOCK_VERSION=2 node mock-console/server.mjs
```

Run step 4 again (without `--force`). Expected:
- Stagehand still finds "Get a Number" and "Find numbers" even though the labels changed.
- The terminal says the frames changed and rebuilds the clip.
- Run it once more: "No visible change ... Nothing updated."

## 6. Test the automation on GitHub

The **Demo capture** workflow (`.github/workflows/demo-capture.yml`) runs whenever `mock-console/` changes on `main`. It records the Demo Console in GitHub Actions and opens a pull request if the clip changed. It needs no secrets.

1. In Settings > Actions > General, allow GitHub Actions to create and approve pull requests.
2. Push the workflows to `main`. The first run has no baseline yet, so it opens **"Update Demo Console clip (version 1)"**. Merge it: the clip and baseline are now stored in the repo.
3. Ship a "redesign": in `mock-console/server.mjs` set `const UI_VERSION = "2";`, commit and push to `main`.
4. The workflow sees the frames changed and opens **"Update Demo Console clip (version 2)"** with the new poster, mp4, webm and baseline. Merge it.
5. Run the workflow again from the Actions tab: it reports "No visible change" and opens no pull request.

Don't commit `images/` or `tools/console-capture/baseline/` from your Mac: fonts render differently on macOS and Linux, so a Mac baseline would always look "changed" in Actions. Let the workflow make them.

## What to check

| Check | Where |
| --- | --- |
| Account ID shows `MA_XXXXXXXX`, email shows `you@example.com`, balance is blurred | `tools/console-capture/baseline/buy-number/*.png` |
| Clip sizes (expect tens of KB) | terminal output, `images/console/buy-number/` |
| Instant still image, video loads on scroll | `preview.html` with DevTools > Network open |
| Nothing is ever bought | the flow stops at the results; Buy buttons are never clicked |
