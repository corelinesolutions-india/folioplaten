import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const playwright = require("/workspace/site10-research/enc/node_modules/playwright");

const REPO = "/workspace/tier1-portfolio/repos/folioplaten";
const fraunces700 = fs.readFileSync(path.join(REPO, "fonts/fraunces-latin-700-normal.woff2")).toString("base64");
const outfit400 = fs.readFileSync(path.join(REPO, "fonts/outfit-latin-400-normal.woff2")).toString("base64");
const outfit700 = fs.readFileSync(path.join(REPO, "fonts/outfit-latin-700-normal.woff2")).toString("base64");
const faviconSvg = fs.readFileSync(path.join(REPO, "favicon.svg"), "utf8");

const browser = await playwright.chromium.launch({
  executablePath: "/opt/google/chrome-157/chrome",
});

// 1. Render icon-192.png and icon-512.png from favicon.svg
for (const size of [192, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<!DOCTYPE html><html><body style="margin:0;background:#E6EAD3;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;">${faviconSvg.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.screenshot({ path: path.join(REPO, `icon-${size}.png`), type: "png" });
  await page.close();
}

// 2. Render og.jpg (1200x630)
const ogPage = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await ogPage.setContent(`<!DOCTYPE html>
<html>
<head>
<style>
  @font-face { font-family: "Fraunces"; src: url("data:font/woff2;base64,${fraunces700}") format("woff2"); font-weight: 700; }
  @font-face { font-family: "Outfit"; src: url("data:font/woff2;base64,${outfit400}") format("woff2"); font-weight: 400; }
  @font-face { font-family: "Outfit"; src: url("data:font/woff2;base64,${outfit700}") format("woff2"); font-weight: 700; }
  * { box-sizing: border-box; }
  body {
    margin: 0; width: 1200px; height: 630px; background: #E6EAD3; color: #1C2117;
    font-family: "Outfit", sans-serif; display: flex; align-items: center; padding: 54px 64px; gap: 56px;
  }
  .left { flex: 1; display: flex; flex-direction: column; gap: 20px; }
  .brand { font-family: "Fraunces", serif; font-weight: 700; font-size: 32px; color: #1C2117; display: flex; align-items: center; gap: 12px; }
  h1 { margin: 0; font-family: "Fraunces", serif; font-weight: 700; font-size: 62px; line-height: 1.08; color: #1C2117; }
  p { margin: 0; font-size: 24px; line-height: 1.45; color: #454B3C; max-width: 480px; }
  .cta {
    display: inline-flex; align-items: center; justify-content: center; width: fit-content;
    padding: 18px 32px; border-radius: 8px; background: #8B1E3F; color: #FFF;
    font-weight: 700; font-size: 24px;
  }
  .right {
    width: 490px; background: #D3D8BE; border: 2px solid #5C6350; border-radius: 14px;
    padding: 26px 26px 18px; position: relative;
  }
  .manila {
    position: absolute; top: 36px; left: 36px; right: 16px; bottom: 88px;
    background: #F3E3C3; border: 1.5px solid #C4B494; border-radius: 4px;
  }
  .sheet {
    position: relative; z-index: 2; background: #FFFDF8; border: 1.5px solid #5C6350;
    border-bottom: 0; border-radius: 4px 4px 0 0; padding: 26px 28px 30px;
    box-shadow: 0 10px 24px rgba(28,33,23,0.14);
  }
  .name { font-size: 28px; font-weight: 700; color: #8B1E3F; margin-bottom: 4px; }
  .meta { font-size: 15px; color: #454B3C; margin-bottom: 16px; }
  .sec { font-size: 16px; font-weight: 700; border-bottom: 1.5px solid #5C6350; padding-bottom: 4px; margin: 14px 0 8px; }
  .line { font-size: 15px; color: #1C2117; margin: 5px 0; }
  .roller {
    position: relative; z-index: 3; margin-top: -6px; height: 48px; border-radius: 10px;
    background: linear-gradient(180deg, #535A4C 0%, #3B4036 30%, #262A23 100%);
    border: 2px solid #1C2117; display: flex; align-items: center; justify-content: space-between; padding: 0 16px;
  }
  .knob { width: 22px; height: 22px; border-radius: 50%; background: #D3D8BE; border: 3px solid #3B4036; }
  .bail { position: relative; z-index: 4; height: 6px; margin: 0 22px -3px; background: #B9C0A6; border: 1px solid #5C6350; border-radius: 3px; }
</style>
</head>
<body>
  <div class="left">
    <div class="brand">Folioplaten</div>
    <h1>Free resume &amp; CV builder</h1>
    <p>Real selectable ATS-readable PDF on US Letter or A4. Built in your browser — no sign-up, no watermark.</p>
    <div class="cta">Download sample PDF</div>
  </div>
  <div class="right">
    <div class="manila"></div>
    <div class="sheet">
      <div class="name">Maya Ellison</div>
      <div class="meta">Portland, OR · maya.ellison@example.com</div>
      <div class="sec">Experience</div>
      <div class="line"><strong>Operations Coordinator</strong> · Alder &amp; Finch</div>
      <div class="line">• Coordinated weekly scheduling &amp; vendor logistics</div>
      <div class="line">• Built invoice trackers cutting turnaround to 2 days</div>
      <div class="sec">Education</div>
      <div class="line"><strong>BA, Communication</strong> · Example State University</div>
    </div>
    <div class="bail"></div>
    <div class="roller"><div class="knob"></div><div class="knob"></div></div>
  </div>
</body>
</html>`);
await ogPage.screenshot({ path: path.join(REPO, "og.jpg"), type: "jpeg", quality: 90 });
await ogPage.close();
await browser.close();
console.log("Generated icon-192.png, icon-512.png, and og.jpg cleanly.");
