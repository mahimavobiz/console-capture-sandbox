/**
 * OFFLINE DEMO ONLY: the same pipeline as capture.ts, but the AI steps are replaced by fixed clicks
 * that match the Demo Console in mock-console/. Use it to test screenshots, masking, change detection
 * and clip building without a Gemini key. Never use it against a real console.
 */
/**
 * Records a Vobiz console flow with Stagehand and turns it into a short docs clip.
 *
 *   npm run capture -- --flow buy-number            (record + build clip)
 *   npm run capture -- --flow buy-number --force    (update even if nothing changed)
 *
 * Needs (env vars or a .env file in this folder):
 *   CONSOLE_EMAIL, CONSOLE_PASSWORD   test account with fake data, never a real customer account
 *   GEMINI_API_KEY                    (or GOOGLE_GENERATIVE_AI_API_KEY) for Stagehand's AI steps
 *   CONSOLE_URL                       optional, default https://console.vobiz.ai
 *   STAGEHAND_MODEL                   optional, default google/gemini-2.5-flash
 *   CHROME_PATH                       optional, path to Chrome if it is not found automatically
 *
 * Writes, relative to the docs repo root:
 *   images/console/<flow>/clip.mp4, clip.webm, poster.webp   what the docs pages show
 *   tools/console-capture/baseline/<flow>/step-NN.png         last frames, to see what changed
 *   tools/console-capture/cache/                              Stagehand's saved actions (fewer AI calls)
 */
import { Stagehand } from "@browserbasehq/stagehand";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import type { Flow, Step } from "./flows/types.js";
import { writePosterWebp } from "./poster.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..", "..");
const VIEWPORT = { width: 1440, height: 900 };
const CLIP_WIDTH = 1280;
const DEFAULT_HOLD = 1.8;
const CHANGE_THRESHOLD = 0.002; // share of pixels that must differ before a frame counts as changed

// Never allowed, even with allowRisky: anything that spends money or confirms an action.
const ALWAYS_BLOCKED = /\b(confirm|pay|payment|checkout|purchase|recharge|top[- ]?up)\b/i;
// Allowed only on steps marked allowRisky.
const RISKY = /\b(buy|delete|remove|release|cancel|unrent|disable)\b/i;

// ---------- small helpers ----------
function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}
function loadDotEnv() {
  const f = path.join(HERE, ".env");
  if (!fs.existsSync(f)) return;
  for (const line of fs.readFileSync(f, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing ${name}. Set it in tools/console-capture/.env or as a GitHub secret.`);
  return v;
}
const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));
function ffmpeg(args: string[]) {
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" });
}
function checkInstruction(step: Step, instruction: string) {
  if (ALWAYS_BLOCKED.test(instruction)) {
    throw new Error(`Blocked: "${instruction}" (step ${step.name}) could spend money or confirm an action.`);
  }
  if (RISKY.test(instruction) && !step.allowRisky) {
    throw new Error(`Blocked: "${instruction}" (step ${step.name}) has a risky word. Mark the step allowRisky if it only opens a screen.`);
  }
}

// Replaces account identifiers in the visible page text before a screenshot.
const MASK_SCRIPT = `(() => {
  const rules = [
    [/\\b(MA|SA)_[A-Za-z0-9]{4,}\\b/g, "$1_XXXXXXXX"],
    [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}/g, "you@example.com"],
    [/\\b[A-Za-z0-9]{32,}\\b/g, "\\u2022\\u2022\\u2022\\u2022\\u2022\\u2022\\u2022\\u2022"],
  ];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    let t = n.nodeValue;
    for (const [re, to] of rules) t = t.replace(re, to);
    if (t !== n.nodeValue) n.nodeValue = t;
  }
  document.querySelectorAll("input").forEach((el) => {
    if (/^(MA|SA)_/.test(el.value) || /@/.test(el.value)) el.value = "\\u2022\\u2022\\u2022\\u2022";
  });
})()`;

function changedShare(aFile: string, bFile: string): number {
  if (!fs.existsSync(aFile) || !fs.existsSync(bFile)) return 1;
  const a = PNG.sync.read(fs.readFileSync(aFile));
  const b = PNG.sync.read(fs.readFileSync(bFile));
  if (a.width !== b.width || a.height !== b.height) return 1;
  const diff = pixelmatch(a.data, b.data, undefined, a.width, a.height, { threshold: 0.1 });
  return diff / (a.width * a.height);
}

// ---------- main ----------
async function main() {
  loadDotEnv();
  const flowId = arg("flow") ?? "buy-number";
  const force = process.argv.includes("--force");
  const flow: Flow = (await import(`./flows/${flowId}.js`)).default;

  const consoleUrl = (process.env.CONSOLE_URL ?? "https://console.vobiz.ai").replace(/\/$/, "");
  const email = need("CONSOLE_EMAIL");
  const password = need("CONSOLE_PASSWORD");
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY && process.env.GEMINI_API_KEY) {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = process.env.GEMINI_API_KEY;
  }
  need("GOOGLE_GENERATIVE_AI_API_KEY");

  const work = path.join(HERE, "out", flow.id);
  const baseline = path.join(HERE, "baseline", flow.id);
  const published = path.join(REPO, "images", "console", flow.id);
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });

  const stagehand = new Stagehand({
    env: "LOCAL",
    model: process.env.STAGEHAND_MODEL ?? "google/gemini-2.5-flash",
    cacheDir: path.join(HERE, "cache"),
    verbose: 1,
    localBrowserLaunchOptions: {
      headless: process.env.HEADLESS !== "false",
      viewport: VIEWPORT,
      deviceScaleFactor: 1,
      locale: "en-US",
      ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
      ...(process.env.CI ? { args: ["--no-sandbox"] } : {}),
    },
  });
  await stagehand.init();
  if (!/localhost|127\.0\.0\.1/.test(consoleUrl)) throw new Error("The offline demo only runs against the local Demo Console.");
  const fixedClicks = async (ins: string, o?: { variables?: Record<string, string> }) => {
    const p = stagehand.context.pages()[0];
    if (/email/.test(ins)) await p.locator("#email").fill(o?.variables?.email ?? "");
    else if (/password/.test(ins)) await p.locator("#password").fill(o?.variables?.password ?? "");
    else if (/sign in|Search/.test(ins)) await p.locator("button[type=submit]").click();
    else if (/buy a new phone number/.test(ins)) await p.locator("a.btn").click();
    else if (/India/.test(ins)) await p.locator("#country").selectOption("IN");
    await sleep(600);
    return { success: true, message: "", actionDescription: ins, actions: [], cacheStatus: "OFFLINE" };
  };
  (stagehand as unknown as { act: typeof fixedClicks }).act = fixedClicks;
  const page = stagehand.context.pages()[0];
  await page.setViewportSize(VIEWPORT.width, VIEWPORT.height);

  const frames: { file: string; hold: number }[] = [];
  try {
    // 1. Log in to the test account (values are passed as variables, so they never reach the AI model).
    await page.goto(consoleUrl, { waitUntil: "load" });
    await stagehand.act("type %email% into the email field", { variables: { email } });
    await stagehand.act("type %password% into the password field", { variables: { password } });
    await stagehand.act("click the sign in button");
    // Wait for the app to leave the login page (pages with live connections may never go fully idle).
    for (let t = 0; t < 30 && /login|sign-?in/i.test(page.url()); t++) await sleep(500);
    await page.waitForLoadState("load", 15000).catch(() => {});
    if (/login|sign-?in/i.test(page.url())) {
      throw new Error("Still on the login page after signing in. Check the test account, or whether it asks for an OTP.");
    }

    // 2. Run the steps and take one screenshot per step.
    for (const [i, step] of flow.steps.entries()) {
      if (step.goto) {
        const url = step.goto.startsWith("http") ? step.goto : consoleUrl + step.goto;
        await page.goto(url, { waitUntil: "load" });
      }
      for (const instruction of [step.act ?? []].flat()) {
        checkInstruction(step, instruction);
        const r = await stagehand.act(instruction);
        console.log(`  ${step.name}: ${instruction} -> ${r.success ? "ok" : "FAILED"} ${r.cacheStatus ?? ""}`);
        if (!r.success) throw new Error(`Step "${step.name}" failed: ${r.message}`);
      }
      await page.waitForLoadState("networkidle", 5000).catch(() => {});
      await sleep(step.waitMs ?? 800);

      await page.evaluate(MASK_SCRIPT);
      const file = path.join(work, `step-${String(i + 1).padStart(2, "0")}.png`);
      await page.screenshot({
        path: file,
        animations: "disabled",
        caret: "hide",
        style: ["::-webkit-scrollbar{display:none!important}", ...(flow.blur ?? []).map((s) => `${s}{filter:blur(8px)!important}`)].join("\n"),
      });
      frames.push({ file, hold: step.holdSec ?? DEFAULT_HOLD });
      console.log(`  saved ${path.basename(file)}: ${step.caption}`);
    }
    await writePosterWebp(page, frames[0].file, path.join(work, "poster.webp"), CLIP_WIDTH);
  } finally {
    await stagehand.close();
  }

  // 3. Did anything change since the last published version?
  const changes = frames.map((f) => changedShare(f.file, path.join(baseline, path.basename(f.file))));
  const changed = changes.some((c) => c > CHANGE_THRESHOLD) ||
    (fs.existsSync(baseline) && fs.readdirSync(baseline).length !== frames.length);
  console.log(`Changed share per frame: ${changes.map((c) => c.toFixed(4)).join(", ")}`);
  if (!changed && !force && fs.existsSync(path.join(published, "clip.mp4"))) {
    console.log(`No visible change in "${flow.title}". Nothing updated.`);
    return;
  }

  // 4. Build the clip: each frame held for its time, scaled to 1280 px wide.
  fs.mkdirSync(published, { recursive: true });
  const list = frames.map((f) => `file '${f.file}'\nduration ${f.hold}`).join("\n") +
    `\nfile '${frames[frames.length - 1].file}'\n`;
  const listFile = path.join(work, "frames.txt");
  fs.writeFileSync(listFile, list);
  const vf = `scale=${CLIP_WIDTH}:-2:flags=lanczos,fps=24,format=yuv420p`;
  ffmpeg(["-f", "concat", "-safe", "0", "-i", listFile, "-vf", vf,
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "28", "-movflags", "+faststart", "-an",
    path.join(published, "clip.mp4")]);
  ffmpeg(["-f", "concat", "-safe", "0", "-i", listFile, "-vf", vf,
    "-c:v", "libvpx-vp9", "-crf", "40", "-b:v", "0", "-an",
    path.join(published, "clip.webm")]);
  fs.copyFileSync(path.join(work, "poster.webp"), path.join(published, "poster.webp"));

  // 5. Keep these frames as the new baseline.
  fs.rmSync(baseline, { recursive: true, force: true });
  fs.mkdirSync(baseline, { recursive: true });
  for (const f of frames) fs.copyFileSync(f.file, path.join(baseline, path.basename(f.file)));

  for (const name of ["clip.mp4", "clip.webm", "poster.webp"]) {
    const kb = Math.round(fs.statSync(path.join(published, name)).size / 1024);
    console.log(`  ${path.relative(REPO, path.join(published, name))}: ${kb} KB`);
  }
  console.log(`Updated "${flow.title}".`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
