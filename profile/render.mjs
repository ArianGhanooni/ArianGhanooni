import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import * as simpleIcons from "simple-icons";
import subsetFont from "subset-font";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const configPath = path.join(__dirname, "config.json");
const dataPath = path.join(__dirname, "data", "github.json");
const cardsDir = path.join(__dirname, "cards");
const fontRegularPath = path.join(__dirname, "fonts", "JetBrainsMono-Regular.ttf");
const fontBoldPath = path.join(__dirname, "fonts", "JetBrainsMono-Bold.ttf");

const THEMES = {
  light: {
    card: "#FBF3EC",
    border: "#EAD3CC",
    text: "#1E0B0C",
    secondary: "#7A5E5A",
    tile: "#F4EAE2",
    tileBorder: "#E8D4CC",
    accent: "#E1141A",
    squares: ["#F1E2DD", "#F7C6BF", "#F08A80", "#E1141A", "#9A0B10"],
  },
  dark: {
    card: "#140A0B",
    border: "#2E1A1C",
    text: "#FBF3EC",
    secondary: "#A98F8B",
    tile: "#1D1011",
    tileBorder: "#341F21",
    accent: "#FF5A5E",
    squares: ["#24100F", "#5A0D12", "#9A1218", "#E1141A", "#FF5A5E"],
  },
};

const PIXEL_FONT_5X7 = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01111", "10000", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function truncate(str, max) {
  const s = String(str || "").trim();
  return s.length > max ? s.slice(0, max - 1).trimEnd() + "…" : s;
}

function shortHash(text) {
  return crypto.createHash("sha256").update(String(text)).digest("hex").slice(0, 7);
}

function seededRand(seed) {
  let h = crypto.createHash("sha256").update(String(seed)).digest();
  let i = 0;
  return () => {
    const val = h.readUInt32BE((i % 8) * 4);
    i++;
    if (i % 8 === 0) {
      h = crypto.createHash("sha256").update(h).digest();
    }
    return val / 0xffffffff;
  };
}

function wrapLines(text, maxChars) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    if (!line) {
      line = w;
    } else if (line.length + 1 + w.length <= maxChars) {
      line += " " + w;
    } else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

const EXTRA_ICONS = {
  linkedin: {
    title: "LinkedIn",
    slug: "linkedin",
    path: "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z",
  },
  globe: {
    title: "Website",
    slug: "globe",
    path: "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm6.93 6h-2.95a15.65 15.65 0 0 0-1.38-3.56A8.03 8.03 0 0 1 18.93 8zM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96zM4.26 14C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2 0 .68.06 1.34.14 2H4.26zm.81 2h2.95c.32 1.25.78 2.45 1.38 3.56A7.987 7.987 0 0 1 5.07 16zm2.95-8H5.07a7.987 7.987 0 0 1 4.33-3.56A15.65 15.65 0 0 0 8.02 8zM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96zM14.34 14H9.66c-.09-.66-.16-1.32-.16-2 0-.68.07-1.35.16-2h4.68c.09.65.16 1.32.16 2 0 .68-.07 1.34-.16 2zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95a8.03 8.03 0 0 1-4.33 3.56zM16.36 14c.08-.66.14-1.32.14-2 0-.68-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2h-3.38z",
  },
};

function getIcon(slug) {
  if (!slug) return null;
  const normalized = slug.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (EXTRA_ICONS[normalized]) return EXTRA_ICONS[normalized];
  const key = "si" + slug.charAt(0).toUpperCase() + slug.slice(1).toLowerCase();
  if (simpleIcons[key]) return simpleIcons[key];
  for (const val of Object.values(simpleIcons)) {
    if (val && typeof val === "object" && val.slug === normalized) return val;
  }
  return null;
}

function fallbackIconSvg(color) {
  return `<rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="${color}" stroke-width="2"/><path d="M8 9l3 3-3 3M13 15h3" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
}

async function exists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

let fontRegularBuf = null;
let fontBoldBuf = null;
async function loadFonts() {
  if (await exists(fontRegularPath)) fontRegularBuf = await fs.readFile(fontRegularPath);
  if (await exists(fontBoldPath)) fontBoldBuf = await fs.readFile(fontBoldPath);
}

async function buildFontCss(usedText) {
  if (!fontRegularBuf && !fontBoldBuf) return "";
  const uniqueChars = [
    ...new Set(
      (usedText + " 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.-_:/()[]->,&+%#•@…").split("")
    ),
  ].join("");
  const rules = [];
  if (fontRegularBuf) {
    const sub = await subsetFont(fontRegularBuf, uniqueChars, { targetFormat: "woff2" });
    rules.push(
      `@font-face{font-family:"JetBrains Mono";font-style:normal;font-weight:400;src:url("data:font/woff2;base64,${sub.toString("base64")}") format("woff2");}`
    );
  }
  if (fontBoldBuf) {
    const sub = await subsetFont(fontBoldBuf, uniqueChars, { targetFormat: "woff2" });
    rules.push(
      `@font-face{font-family:"JetBrains Mono";font-style:normal;font-weight:700;src:url("data:font/woff2;base64,${sub.toString("base64")}") format("woff2");}`
    );
  }
  return rules.join("\n");
}

function buildSampleData(config) {
  return {
    isSample: true,
    followers: 24,
    stats: {
      commits: 412,
      prs: 28,
      issues: 19,
      stars: 34,
      repos: 14,
    },
    languages: [
      { name: "Python", percent: 54, color: "#3572A5" },
      { name: "HTML", percent: 18, color: "#E34F26" },
      { name: "JavaScript", percent: 14, color: "#F1E05A" },
      { name: "CSS", percent: 9, color: "#563D7C" },
      { name: "Shell", percent: 5, color: "#89E051" },
    ],
    latestCommits: (config.about || []).slice(0, 4).map((item) => ({
      hash: shortHash(item.message + "|" + item.date),
      message: item.message,
      date: item.date,
    })),
  };
}

function cardWrap({ w, h, theme, css, fontCss, title, body }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style>
${fontCss}
    svg { font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    text { font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
${css}
    @media (prefers-reduced-motion: reduce) {
      * { animation: none !important; opacity: 1 !important; transform: none !important; }
    }
  </style>
  <rect x="0.75" y="0.75" width="${w - 1.5}" height="${h - 1.5}" rx="14" fill="${theme.card}" stroke="${theme.border}" stroke-width="1.5"/>
  ${body}
</svg>
`;
}

function sectionHeader(x, y, label, meta, theme) {
  return `<rect x="${x}" y="${y - 9}" width="10" height="10" rx="2" fill="${theme.squares[3]}"/>
  <text x="${x + 18}" y="${y}" font-size="14" font-weight="700" fill="${theme.text}">${esc(label)}</text>
  ${meta ? `<text x="${x + 18 + label.length * 9 + 14}" y="${y}" font-size="12" fill="${theme.secondary}">${esc(meta)}</text>` : ""}`;
}

function sampleBadge(w, y, theme) {
  return `<rect x="${w - 122}" y="${y - 16}" width="92" height="22" rx="6" fill="${theme.tile}" stroke="${theme.border}" stroke-width="1"/>
  <text x="${w - 76}" y="${y - 1}" text-anchor="middle" font-size="10" font-weight="700" fill="${theme.secondary}">Sample data</text>`;
}

// Header: ONLY the contribution-style pixel name grid (no avatar photo, no role/location text)
function renderHeader(config, theme) {
  const w = 1280;
  const h = 290;
  const rand = seededRand("header-" + config.name);

  const name = String(config.name || "ARIAN").toUpperCase().slice(0, 8);
  const nameCols = name.length * 6 - 1;
  const padCols = 6; // generous contribution-style padding on left & right
  const cols = nameCols + padCols * 2;
  const rows = 9; // 1 row padding top & bottom

  const maxGridW = w - 96;
  const cellStep = Math.floor(maxGridW / cols);
  const cellGap = Math.max(4, Math.round(cellStep * 0.18));
  const cellSize = cellStep - cellGap;
  const gridW = cols * cellStep - cellGap;
  const gridH = rows * cellStep - cellGap;
  const gx = Math.round((w - gridW) / 2);
  const gy = Math.round((h - gridH) / 2);

  const nameMask = Array.from({ length: rows }, () => Array(cols).fill(false));
  for (let i = 0; i < name.length; i++) {
    const ch = name[i];
    const glyph = PIXEL_FONT_5X7[ch] || PIXEL_FONT_5X7[" "];
    const cx0 = padCols + i * 6;
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (glyph[r][c] === "1") nameMask[1 + r][cx0 + c] = true;
      }
    }
  }

  const rects = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const px = gx + c * cellStep;
      const py = gy + r * cellStep;
      const on = nameMask[r][c];
      const bgLevel = rand() > 0.74 ? 2 : rand() > 0.44 ? 1 : 0;
      const delay = (0.25 + (c / cols) * 1.4).toFixed(3);
      if (on) {
        rects.push(
          `<rect x="${px}" y="${py}" width="${cellSize}" height="${cellSize}" rx="3.5" fill="${theme.squares[bgLevel]}"/>` +
            `<rect class="np" style="animation-delay:${delay}s" x="${px}" y="${py}" width="${cellSize}" height="${cellSize}" rx="3.5" fill="${theme.squares[3]}"/>`
        );
      } else {
        rects.push(
          `<rect x="${px}" y="${py}" width="${cellSize}" height="${cellSize}" rx="3.5" fill="${theme.squares[bgLevel]}" opacity="0.65"/>`
        );
      }
    }
  }

  const css = `
    .np { animation: nameBuild 12s ease-in-out infinite; }
    .sweep { animation: sweepBar 12s linear infinite; }
    @keyframes nameBuild {
      0%, 4% { opacity: 0; }
      14%, 82% { opacity: 1; }
      94%, 100% { opacity: 0; }
    }
    @keyframes sweepBar {
      0%, 28% { transform: translateX(-220px); opacity: 0; }
      32% { opacity: 0.2; }
      52% { opacity: 0.2; }
      56%, 100% { transform: translateX(${gridW + 220}px); opacity: 0; }
    }
  `;

  const body = `
    <defs>
      <clipPath id="nameClip"><rect x="${gx}" y="${gy}" width="${gridW}" height="${gridH}"/></clipPath>
    </defs>
    ${rects.join("")}
    <g clip-path="url(#nameClip)">
      <rect class="sweep" x="${gx}" y="${gy}" width="110" height="${gridH}" fill="#FFFFFF" opacity="0"/>
    </g>
  `;

  return cardWrap({ w, h, theme, css, fontCss: "", title: config.name, body });
}

// Small red inline icons replacing 🚀 and 💡
function renderSmallIcon(kind, theme) {
  const c = theme.accent;
  if (kind === "rocket") {
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="About Me icon">
  <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/>
  <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/>
  <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/>
  <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>
</svg>
`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="What Drives Me icon">
  <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/>
  <path d="M9 18h6"/>
  <path d="M10 22h4"/>
</svg>
`;
}

// About: 4 latest commits (headline/title ONLY, no description or details)
async function renderAbout(data, theme) {
  const w = 1280;
  const items = (data.latestCommits || []).slice(0, 4);
  const rowH = 38;
  const startY = 82;
  const h = startY + items.length * rowH + 22;
  const lineX = 48;
  const lineLen = Math.max(10, (items.length - 1) * rowH);

  const displayItems = items.map((item) => ({
    hash: item.hash || shortHash(item.message + "|" + item.date),
    message: truncate(item.message, 84),
    date: item.date || "",
  }));

  const rowsSvg = displayItems
    .map((item, i) => {
      const y = startY + i * rowH;
      const delay = (i * 0.22).toFixed(2);
      const head = i === 0 ? `<tspan fill="${theme.squares[3]}" font-weight="700"> (HEAD -&gt; main)</tspan>` : "";
      return `<g class="row" style="animation-delay:${delay}s">
        <circle cx="${lineX}" cy="${y - 4}" r="6" fill="${i === 0 ? theme.squares[3] : theme.card}" stroke="${theme.squares[3]}" stroke-width="2.5"/>
        <text x="74" y="${y}" font-size="14" fill="${theme.squares[3]}" font-weight="700">${esc(item.hash)}</text>
        <text x="148" y="${y}" font-size="14" fill="${theme.text}">${esc(item.message)}${head}</text>
        <text x="${w - 40}" y="${y}" text-anchor="end" font-size="12" fill="${theme.secondary}">${esc(item.date)}</text>
      </g>`;
    })
    .join("\n");

  const meta = data.includesPrivate ? "latest 4 commits (public + private)" : "latest 4 commits";
  const usedText =
    `recent commits ${meta} Sample data (HEAD -> main) ` +
    displayItems.map((i) => `${i.hash} ${i.message} ${i.date}`).join(" ");
  const fontCss = await buildFontCss(usedText);
  const css = `
    .branch { stroke-dasharray: ${lineLen}; stroke-dashoffset: 0; animation: drawLine 12s ease-in-out infinite; }
    .row { animation: fadeRow 12s ease-in-out infinite; }
    @keyframes drawLine {
      0% { stroke-dashoffset: ${lineLen}; }
      18%, 84% { stroke-dashoffset: 0; }
      95%, 100% { stroke-dashoffset: ${lineLen}; }
    }
    @keyframes fadeRow {
      0%, 2% { opacity: 0; transform: translateX(-8px); }
      12%, 84% { opacity: 1; transform: translateX(0); }
      95%, 100% { opacity: 0; transform: translateX(-8px); }
    }
  `;

  const body = `
    ${sectionHeader(36, 38, "recent commits", meta, theme)}
    ${data.isSample ? sampleBadge(w, 38, theme) : ""}
    <line class="branch" x1="${lineX}" y1="${startY - 4}" x2="${lineX}" y2="${startY + lineLen - 4}" stroke="${theme.squares[2]}" stroke-width="2.5" stroke-linecap="round"/>
    ${rowsSvg}
  `;

  return cardWrap({ w, h, theme, css, fontCss, title: "Recent commits", body });
}

async function renderStack(config, theme) {
  const w = 1280;
  const items = (config.stack || []).slice(0, 16);
  const perRow = 8;
  const rows = Math.ceil(items.length / perRow) || 1;
  const tileW = 132;
  const tileH = 98;
  const gap = 22;
  const padX = (w - (perRow * tileW + (perRow - 1) * gap)) / 2;
  const startY = 66;
  const h = startY + rows * tileH + (rows - 1) * gap + 32;

  const tiles = items
    .map((item, i) => {
      const col = i % perRow;
      const row = Math.floor(i / perRow);
      const x = padX + col * (tileW + gap);
      const y = startY + row * (tileH + gap);
      const icon = getIcon(item.slug);
      const delay = (i * 0.1).toFixed(2);
      const iconSvg = icon
        ? `<path d="${icon.path}" fill="${theme.squares[3]}"/>`
        : fallbackIconSvg(theme.squares[3]);
      return `<g class="tile" style="animation-delay:${delay}s; transform-origin:${x + tileW / 2}px ${y + tileH / 2}px;">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="12" fill="${theme.tile}" stroke="${theme.tileBorder}" stroke-width="1.5"/>
        <svg x="${x + tileW / 2 - 18}" y="${y + 18}" width="36" height="36" viewBox="0 0 24 24">${iconSvg}</svg>
        <text x="${x + tileW / 2}" y="${y + 78}" text-anchor="middle" font-size="12" font-weight="700" fill="${theme.text}">${esc(item.name)}</text>
      </g>`;
    })
    .join("\n");

  const usedText = `stack ls ~/stack | wc -l ${items.length} ` + items.map((s) => s.name).join(" ");
  const fontCss = await buildFontCss(usedText);
  const css = `
    .tile { animation: flipIn 12s ease-in-out infinite; }
    @keyframes flipIn {
      0%, 2% { opacity: 0; transform: scaleX(0.1); }
      10%, 84% { opacity: 1; transform: scaleX(1); }
      94%, 100% { opacity: 0; transform: scaleX(0.1); }
    }
  `;

  const body = `
    ${sectionHeader(36, 38, "stack", `ls ~/stack | wc -l ${items.length}`, theme)}
    ${tiles}
  `;

  return cardWrap({ w, h, theme, css, fontCss, title: "Stack", body });
}

async function renderStats(data, theme) {
  const w = 630;
  const h = 300;
  const entries = [
    { label: "Commits", value: data.stats.commits },
    { label: "PRs", value: data.stats.prs },
    { label: "Issues", value: data.stats.issues },
    { label: "Stars", value: data.stats.stars },
    { label: "Repos", value: data.stats.repos },
  ];

  const maxLog = Math.max(1, ...entries.map((e) => Math.log10(e.value + 1)));
  const maxBlocks = 8;
  const baseY = 236;
  const blockH = 15;
  const blockGap = 4;
  const colW = 76;
  const startX = 64;
  const colGap = 32;

  const towers = entries
    .map((e, i) => {
      const cx = startX + i * (colW + colGap);
      const count = e.value === 0 ? 0 : Math.max(1, Math.round((Math.log10(e.value + 1) / maxLog) * maxBlocks));
      const blocks = [];
      for (let b = 0; b < count; b++) {
        const by = baseY - (b + 1) * (blockH + blockGap);
        const shadeIdx = Math.min(4, 1 + Math.floor((b / Math.max(1, count - 1)) * 3));
        const delay = (i * 0.14 + b * 0.08).toFixed(2);
        blocks.push(
          `<rect class="blk" style="animation-delay:${delay}s" x="${cx + 12}" y="${by}" width="${colW - 24}" height="${blockH}" rx="3" fill="${theme.squares[shadeIdx]}"/>`
        );
      }
      const valY = baseY - count * (blockH + blockGap) - 10;
      return `${blocks.join("")}
      <text class="val" style="animation-delay:${(i * 0.14 + count * 0.08).toFixed(2)}s" x="${cx + colW / 2}" y="${valY}" text-anchor="middle" font-size="14" font-weight="700" fill="${theme.text}">${e.value}</text>
      <text x="${cx + colW / 2}" y="${baseY + 24}" text-anchor="middle" font-size="12" fill="${theme.secondary}">${esc(e.label)}</text>`;
    })
    .join("\n");

  const usedText = "stats log scale Sample data Commits PRs Issues Stars Repos 0123456789";
  const fontCss = await buildFontCss(usedText);
  const css = `
    .blk { animation: dropIn 12s cubic-bezier(.22,1,.36,1) infinite; }
    .val { animation: fadeNum 12s ease-in-out infinite; }
    @keyframes dropIn {
      0%, 2% { opacity: 0; transform: translateY(-28px); }
      12%, 84% { opacity: 1; transform: translateY(0); }
      94%, 100% { opacity: 0; transform: translateY(-10px); }
    }
    @keyframes fadeNum {
      0%, 8% { opacity: 0; }
      16%, 84% { opacity: 1; }
      94%, 100% { opacity: 0; }
    }
  `;

  const body = `
    ${sectionHeader(30, 38, "stats", "log scale", theme)}
    ${data.isSample ? sampleBadge(w, 38, theme) : ""}
    <line x1="40" y1="${baseY + 2}" x2="${w - 40}" y2="${baseY + 2}" stroke="${theme.border}" stroke-width="1.5"/>
    ${towers}
  `;

  return cardWrap({ w, h, theme, css, fontCss, title: "GitHub Stats", body });
}

async function renderLanguages(data, theme) {
  const w = 630;
  const h = 300;
  const langs = data.languages.slice(0, 5);

  const raw = langs.map((l) => l.percent);
  const sum = raw.reduce((a, b) => a + b, 0) || 1;
  const counts = raw.map((p) => Math.floor((p / sum) * 100));
  let rem = 100 - counts.reduce((a, b) => a + b, 0);
  for (let i = 0; rem > 0; i = (i + 1) % counts.length) {
    counts[i]++;
    rem--;
  }

  const palette = [theme.squares[4], theme.squares[3], theme.squares[2], theme.squares[1], theme.secondary];
  const cells = [];
  for (let i = 0; i < langs.length; i++) {
    for (let k = 0; k < counts[i]; k++) cells.push(palette[i % palette.length]);
  }

  const cellSize = 16;
  const gap = 4;
  const step = cellSize + gap;
  const gx = 36;
  const gy = 68;
  const squares = cells
    .map((fill, idx) => {
      const r = Math.floor(idx / 10);
      const c = idx % 10;
      const delay = (idx * 0.018).toFixed(3);
      return (
        `<rect x="${gx + c * step}" y="${gy + r * step}" width="${cellSize}" height="${cellSize}" rx="3" fill="${theme.squares[0]}"/>` +
        `<rect class="sq" style="animation-delay:${delay}s" x="${gx + c * step}" y="${gy + r * step}" width="${cellSize}" height="${cellSize}" rx="3" fill="${fill}"/>`
      );
    })
    .join("");

  const legendX = 278;
  const legend = langs
    .map((l, i) => {
      const ly = 96 + i * 34;
      const pct = counts[i];
      return `<rect x="${legendX}" y="${ly - 11}" width="12" height="12" rx="3" fill="${palette[i % palette.length]}"/>
      <text x="${legendX + 22}" y="${ly}" font-size="13" font-weight="700" fill="${theme.text}">${esc(l.name)}</text>
      <text x="${w - 40}" y="${ly}" text-anchor="end" font-size="13" fill="${theme.secondary}">${pct}%</text>`;
    })
    .join("\n");

  const usedText = "languages 1 square = 1% Sample data " + langs.map((l) => l.name).join(" ");
  const fontCss = await buildFontCss(usedText);
  const css = `
    .sq { animation: fillSq 12s ease-in-out infinite; }
    @keyframes fillSq {
      0%, 2% { opacity: 0; }
      10%, 84% { opacity: 1; }
      94%, 100% { opacity: 0; }
    }
  `;

  const body = `
    ${sectionHeader(30, 38, "languages", "1 square = 1%", theme)}
    ${data.isSample ? sampleBadge(w, 38, theme) : ""}
    ${squares}
    ${legend}
  `;

  return cardWrap({ w, h, theme, css, fontCss, title: "Top Languages", body });
}

async function renderProjectsHeader(theme) {
  const w = 1280;
  const h = 64;
  const fontCss = await buildFontCss("projects public repositories");
  const css = `
    .pdot { animation: pulseDot 12s ease-in-out infinite; }
    @keyframes pulseDot {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.4; }
    }
  `;
  const body = `
    <rect class="pdot" x="36" y="27" width="10" height="10" rx="2" fill="${theme.squares[3]}"/>
    <text x="56" y="37" font-size="15" font-weight="700" fill="${theme.text}">projects</text>
    <text x="148" y="37" font-size="12" fill="${theme.secondary}">public repositories</text>
  `;
  return cardWrap({ w, h, theme, css, fontCss, title: "Projects", body });
}

async function renderProjectCard(project, index, theme) {
  const w = 630;
  const h = 178;
  const lines = wrapLines(project.description || "", 58).slice(0, 2);
  const tags = (project.tags || []).slice(0, 3);

  let tagX = 30;
  const tagsSvg = tags
    .map((t) => {
      const tw = Math.max(54, t.length * 8 + 20);
      const out = `<rect x="${tagX}" y="128" width="${tw}" height="24" rx="6" fill="${theme.tile}" stroke="${theme.tileBorder}" stroke-width="1"/>
      <text x="${tagX + tw / 2}" y="144" text-anchor="middle" font-size="11" fill="${theme.secondary}">${esc(t)}</text>`;
      tagX += tw + 8;
      return out;
    })
    .join("");

  const usedText = `${project.name} ${project.description} ${project.language} ${tags.join(" ")}`;
  const fontCss = await buildFontCss(usedText);
  const delay = (index * 0.16).toFixed(2);
  const css = `
    .pinner { animation: cardRise 12s ease-in-out infinite; animation-delay: ${delay}s; }
    @keyframes cardRise {
      0%, 2% { opacity: 0; transform: translateY(8px); }
      12%, 86% { opacity: 1; transform: translateY(0); }
      96%, 100% { opacity: 0; transform: translateY(4px); }
    }
  `;

  const body = `
    <g class="pinner">
      <rect x="30" y="28" width="10" height="10" rx="2" fill="${theme.squares[3]}"/>
      <text x="50" y="38" font-size="17" font-weight="700" fill="${theme.text}">${esc(project.name)}</text>
      <circle cx="${w - 110}" cy="33" r="5" fill="${project.languageColor || theme.squares[3]}"/>
      <text x="${w - 98}" y="37" font-size="12" fill="${theme.secondary}">${esc(project.language || "Code")}</text>
      ${lines.map((ln, i) => `<text x="30" y="${74 + i * 22}" font-size="13" fill="${theme.secondary}">${esc(ln)}</text>`).join("")}
      ${tagsSvg}
      <text x="${w - 30}" y="144" text-anchor="end" font-size="12" font-weight="700" fill="${theme.squares[3]}">-&gt;</text>
    </g>
  `;

  return cardWrap({ w, h, theme, css, fontCss, title: project.name, body });
}

async function renderLinkCard(link, index, theme) {
  const w = 306;
  const h = 76;
  const icon = getIcon(link.slug);
  const iconSvg = icon
    ? `<path d="${icon.path}" fill="${theme.squares[3]}"/>`
    : fallbackIconSvg(theme.squares[3]);
  const fontCss = await buildFontCss(link.label);
  const delay = (index * 0.14).toFixed(2);
  const iconW = 24;
  const gap = 12;
  const textW = link.label.length * 9.8;
  const totalW = iconW + gap + textW;
  const startX = Math.round((w - totalW) / 2);
  const css = `
    .linner { animation: linkPop 12s ease-in-out infinite; animation-delay: ${delay}s; }
    @keyframes linkPop {
      0%, 2% { opacity: 0; transform: translateY(6px); }
      10%, 86% { opacity: 1; transform: translateY(0); }
      96%, 100% { opacity: 0; transform: translateY(4px); }
    }
  `;
  const body = `
    <g class="linner">
      <svg x="${startX}" y="26" width="${iconW}" height="${iconW}" viewBox="0 0 24 24">${iconSvg}</svg>
      <text x="${startX + iconW + gap}" y="44" font-size="16" font-weight="700" fill="${theme.text}">${esc(link.label)}</text>
    </g>
  `;
  return cardWrap({ w, h, theme, css, fontCss, title: link.label, body });
}

async function renderFooter(theme) {
  const w = 1280;
  const h = 92;
  const segments = 24;
  const segW = 18;
  const segGap = 6;
  const barX = 290;
  const barY = 39;

  const segs = [];
  for (let i = 0; i < segments; i++) {
    const x = barX + i * (segW + segGap);
    const delay = (0.2 + i * 0.09).toFixed(2);
    const shade = theme.squares[Math.min(4, 1 + Math.floor((i / segments) * 4))];
    segs.push(`<rect x="${x}" y="${barY}" width="${segW}" height="14" rx="3" fill="${theme.squares[0]}"/>`);
    segs.push(`<rect class="seg" style="animation-delay:${delay}s" x="${x}" y="${barY}" width="${segW}" height="14" rx="3" fill="${shade}"/>`);
  }

  const fontCss = await buildFontCss("$ git push origin main Everything up-to-date");
  const css = `
    .seg { animation: progFill 12s ease-in-out infinite; }
    .done { animation: doneFade 12s ease-in-out infinite; }
    @keyframes progFill {
      0%, 2% { opacity: 0; }
      10%, 84% { opacity: 1; }
      94%, 100% { opacity: 0; }
    }
    @keyframes doneFade {
      0%, 20% { opacity: 0; }
      28%, 84% { opacity: 1; }
      94%, 100% { opacity: 0; }
    }
  `;

  const body = `
    <text x="36" y="51" font-size="14" font-weight="700" fill="${theme.squares[3]}">$</text>
    <text x="54" y="51" font-size="14" fill="${theme.text}">git push origin main</text>
    ${segs.join("")}
    <text class="done" x="${w - 36}" y="51" text-anchor="end" font-size="14" font-weight="700" fill="${theme.secondary}">Everything up-to-date</text>
  `;

  return cardWrap({ w, h, theme, css, fontCss, title: "Footer — git push origin main", body });
}

function pictureTag(name, alt, width) {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg" />
  <img alt="${esc(alt)}" src="profile/cards/${name}-dark.svg"${width ? ` width="${width}"` : ""} />
</picture>`;
}

function pictureTagInline(name, alt, width) {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg" /><img alt="${esc(alt)}" src="profile/cards/${name}-dark.svg"${width ? ` width="${width}"` : ""} /></picture>`;
}

function buildReadme(config) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects
      .slice(i, i + 2)
      .map((p, idx) => `<a href="${esc(p.url)}">${pictureTagInline(`project-${i + idx}`, p.name, "49%")}</a>`)
      .join("&nbsp;");
    projectRows.push(`<p align="center">\n${pair}\n</p>`);
  }

  const linkRow = links
    .map((l, idx) => `<a href="${esc(l.url)}">${pictureTagInline(`link-${idx}`, l.label, "24%")}</a>`)
    .join("&nbsp;");

  const rocketInline = `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/icon-rocket-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="profile/cards/icon-rocket-light.svg" /><img alt="About Me icon" src="profile/cards/icon-rocket-dark.svg" width="20" valign="middle" /></picture>`;

  return `<p align="center">
${pictureTag("header", config.name, "100%")}
</p>

<h2>${rocketInline} About Me</h2>

I'm **Arian Ghanooni** — and I'll always consider myself a student of the programming world. I hold a bachelor's degree in **Computer Software Engineering**, and my endless passion for **Machine Learning** and the **Internet of Things (IoT)** has been the driving force behind my studies and work. I'm always eager to connect and collaborate with skilled professionals and experts across the globe.

I love understanding **how things work at a deep level**—especially in tech. Solving problems through code and seeing ideas turn into reality is what excites me the most.

---

<p align="center">
${pictureTag("about", "Recent commits — git log", "100%")}
</p>

<p align="center">
${pictureTag("stack", "Tech stack", "100%")}
</p>

<p align="center">
${pictureTag("stats", "GitHub stats", "49%")}
${pictureTag("languages", "Top languages", "49%")}
</p>

<p align="center">
${pictureTag("projects-header", "Projects", "100%")}
</p>

${projectRows.join("\n\n")}

<p align="center">
${linkRow}
</p>

<p align="center">
${pictureTag("footer", "git push origin main", "100%")}
</p>
`;
}

function buildPreviewHtml(config, isSample) {
  const renderSet = (mode) => `
    <div class="row"><img src="profile/cards/header-${mode}.svg" style="width:100%" alt="header" /></div>

    <div class="md-section">
      <h2><img src="profile/cards/icon-rocket-${mode}.svg" class="inline-icon" alt="" /> About Me</h2>
      <p>I'm a passionate and motivated Computer Engineering student with a focus on <strong>Software Engineering</strong>.<br />
      Currently, I’m building a strong foundation in <strong>backend development with Python</strong>, while also exploring databases and frameworks like <strong>Django</strong>. Alongside coding, I actively share my <strong>personal projects</strong> on GitHub to document my journey.</p>
      <hr />
      <h2><img src="profile/cards/icon-bulb-${mode}.svg" class="inline-icon" alt="" /> What Drives Me</h2>
      <p>I love understanding <strong>how things work at a deep level</strong>—especially in tech. Solving problems through code and seeing ideas turn into reality is what excites me the most.</p>
      <hr />
    </div>

    <div class="row"><img src="profile/cards/about-${mode}.svg" style="width:100%" alt="recent commits" /></div>
    <div class="row"><img src="profile/cards/stack-${mode}.svg" style="width:100%" alt="stack" /></div>
    <div class="row">
      <img src="profile/cards/stats-${mode}.svg" style="width:49%" alt="stats" />
      <img src="profile/cards/languages-${mode}.svg" style="width:49%" alt="languages" />
    </div>
    <div class="row"><img src="profile/cards/projects-header-${mode}.svg" style="width:100%" alt="projects-header" /></div>
    <div class="row">
      <img src="profile/cards/project-0-${mode}.svg" style="width:49%" alt="project-0" />
      <img src="profile/cards/project-1-${mode}.svg" style="width:49%" alt="project-1" />
    </div>
    <div class="row">
      <img src="profile/cards/project-2-${mode}.svg" style="width:49%" alt="project-2" />
      <img src="profile/cards/project-3-${mode}.svg" style="width:49%" alt="project-3" />
    </div>
    <div class="row">
      <img src="profile/cards/link-0-${mode}.svg" style="width:23.5%" alt="link-0" />
      <img src="profile/cards/link-1-${mode}.svg" style="width:23.5%" alt="link-1" />
      <img src="profile/cards/link-2-${mode}.svg" style="width:23.5%" alt="link-2" />
      <img src="profile/cards/link-3-${mode}.svg" style="width:23.5%" alt="link-3" />
    </div>
    <div class="row"><img src="profile/cards/footer-${mode}.svg" style="width:100%" alt="footer" /></div>
  `;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(config.name)} — Custom GitHub README Preview</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif; line-height: 1.5; transition: background 0.2s, color 0.2s; }
    body.dark { background: #0d1117; color: #e6edf3; }
    body.light { background: #ffffff; color: #1f2328; }
    .toolbar { position: sticky; top: 0; z-index: 10; display: flex; gap: 12px; align-items: center; justify-content: center; padding: 12px 16px; border-bottom: 1px solid rgba(128,128,128,0.25); backdrop-filter: blur(8px); }
    body.dark .toolbar { background: rgba(13,17,23,0.9); }
    body.light .toolbar { background: rgba(255,255,255,0.9); }
    button { padding: 7px 14px; border-radius: 8px; border: 1px solid rgba(128,128,128,0.35); background: transparent; color: inherit; cursor: pointer; font-weight: 600; }
    button.active { background: #E1141A; color: #fff; border-color: #E1141A; }
    .wrap { max-width: 896px; margin: 28px auto 64px; padding: 0 16px; }
    .row { display: flex; justify-content: space-between; align-items: stretch; gap: 12px; margin-bottom: 14px; }
    .row img { display: block; height: auto; }
    .md-section { margin: 22px 0; }
    .md-section h2 { display: flex; align-items: center; gap: 8px; font-size: 1.35rem; padding-bottom: 0.3em; border-bottom: 1px solid rgba(128,128,128,0.25); margin: 18px 0 12px; }
    .md-section hr { border: 0; height: 1px; background: rgba(128,128,128,0.25); margin: 20px 0; }
    .inline-icon { width: 20px; height: 20px; display: inline-block; }
    .note { text-align: center; font-size: 13px; opacity: 0.75; margin-bottom: 18px; }
    .pane { display: none; }
    .pane.active { display: block; }
  </style>
</head>
<body class="dark">
  <div class="toolbar">
    <strong>Custom GitHub README Preview (896px)</strong>
    <button id="btnDark" class="active" onclick="setMode('dark')">Dark mode</button>
    <button id="btnLight" onclick="setMode('light')">Light mode</button>
  </div>
  <div class="wrap">
    <p class="note">${isSample ? "Showing <strong>Sample data</strong> (no GitHub token fetched yet). " : ""}Hover-free, JS-free animated SVGs (red palette).</p>
    <div id="paneDark" class="pane active">${renderSet("dark")}</div>
    <div id="paneLight" class="pane">${renderSet("light")}</div>
  </div>
  <script>
    function setMode(mode) {
      document.body.className = mode;
      document.getElementById('paneDark').classList.toggle('active', mode === 'dark');
      document.getElementById('paneLight').classList.toggle('active', mode === 'light');
      document.getElementById('btnDark').classList.toggle('active', mode === 'dark');
      document.getElementById('btnLight').classList.toggle('active', mode === 'light');
    }
  </script>
</body>
</html>
`;
}

async function main() {
  await loadFonts();
  const config = JSON.parse(await fs.readFile(configPath, "utf8"));
  let data;
  if (await exists(dataPath)) {
    data = JSON.parse(await fs.readFile(dataPath, "utf8"));
    data.isSample = false;
  } else {
    data = buildSampleData(config);
  }

  await fs.mkdir(cardsDir, { recursive: true });
  // Remove unused cards/icons from previous drafts if present
  for (const old of ["streak-dark.svg", "streak-light.svg", "icon-bulb-dark.svg", "icon-bulb-light.svg"]) {
    await fs.rm(path.join(cardsDir, old), { force: true });
  }

  const written = [];
  for (const [mode, theme] of Object.entries(THEMES)) {
    const outputs = [
      ["header", renderHeader(config, theme)],
      ["icon-rocket", renderSmallIcon("rocket", theme)],
      ["about", await renderAbout(data, theme)],
      ["stack", await renderStack(config, theme)],
      ["stats", await renderStats(data, theme)],
      ["languages", await renderLanguages(data, theme)],
      ["projects-header", await renderProjectsHeader(theme)],
      ["footer", await renderFooter(theme)],
    ];

    const projects = (config.projects || []).slice(0, 4);
    for (let i = 0; i < projects.length; i++) {
      outputs.push([`project-${i}`, await renderProjectCard(projects[i], i, theme)]);
    }

    const links = (config.links || []).slice(0, 4);
    for (let i = 0; i < links.length; i++) {
      outputs.push([`link-${i}`, await renderLinkCard(links[i], i, theme)]);
    }

    for (const [name, svg] of outputs) {
      const file = path.join(cardsDir, `${name}-${mode}.svg`);
      await fs.writeFile(file, svg, "utf8");
      written.push(file);
    }
  }

  await fs.writeFile(path.join(rootDir, "README.md"), buildReadme(config), "utf8");
  console.log(`Rendered ${written.length} SVG assets (${data.isSample ? "sample data" : "real GitHub data"}) and README.md.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
