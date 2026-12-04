import fs from "node:fs";

type EvalPage = {
  goto(url: string): Promise<unknown>;
  evaluate<R, Arg>(fn: (arg: Arg) => R | Promise<R>, arg: Arg): Promise<R>;
};

/**
 * Encodes a PNG as a WebP poster using the capture browser, then leaves the page on about:blank.
 * Chrome can always encode WebP, but many ffmpeg builds (including Homebrew's default) cannot.
 * about:blank has no CSP to get in the way.
 */
export async function writePosterWebp(page: EvalPage, pngFile: string, outFile: string, width: number) {
  await page.goto("about:blank");
  const b64 = await page.evaluate(async ({ png, width, quality }) => {
    const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
    const img = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const height = Math.round((img.height * width) / img.width / 2) * 2;
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await canvas.convertToBlob({ type: "image/webp", quality });
    if (blob.type !== "image/webp") throw new Error(`Browser produced ${blob.type}, not image/webp`);
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = "";
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return btoa(s);
  }, { png: fs.readFileSync(pngFile).toString("base64"), width, quality: 0.75 });
  fs.writeFileSync(outFile, Buffer.from(b64, "base64"));
}
