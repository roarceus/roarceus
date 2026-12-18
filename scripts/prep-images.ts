// One-off: downscale the source images to the size they are drawn at (2x for sharp screens),
// so the base64 copies embedded in cluster.svg stay within the size budget.
//   npm run prep-images
// Writes images/optimized/*. Point profile.config.yaml at those files.
import sharp from "sharp";
import { mkdirSync, statSync } from "node:fs";

interface Job {
  src: string;
  out: string;
  width: number;
  height: number;
  fit: "cover" | "contain";
  colours?: number;
}

const jobs: Job[] = [
  // Drawn at 220×220 in the control plane (the source is square, so the whole frame shows).
  { src: "images/programming.gif", out: "images/optimized/coding.gif", width: 220, height: 220, fit: "contain", colours: 128 },
  // Drawn at 36×36 next to the greeting.
  { src: "images/hand-wave.gif", out: "images/optimized/wave.gif", width: 72, height: 72, fit: "contain" },
  // Drawn at 72×72 in the featured panel.
  { src: "images/askTrace-logo.png", out: "images/optimized/asktrace-logo.png", width: 144, height: 144, fit: "contain" },
];

mkdirSync("images/optimized", { recursive: true });
for (const j of jobs) {
  const img = sharp(j.src, { animated: true });
  const meta = await img.metadata();
  let pipeline = img.resize({
    width: j.width,
    height: j.height,
    fit: j.fit,
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  });
  pipeline = j.out.endsWith(".gif")
    ? pipeline.gif({ colours: j.colours ?? 128, effort: 10, interFrameMaxError: 8 })
    : pipeline.png({ palette: true, compressionLevel: 9 });
  await pipeline.toFile(j.out);
  const before = statSync(j.src).size;
  const after = statSync(j.out).size;
  console.log(
    `${j.src} (${meta.width}×${meta.pageHeight ?? meta.height}, ${meta.pages ?? 1} frames, ${(before / 1024).toFixed(0)} KB)` +
      ` → ${j.out} (${(after / 1024).toFixed(0)} KB)`,
  );
}
