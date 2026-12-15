import type { CSSProperties } from "react";

export const isHex = (s: string) => /^#[0-9a-f]{6}$/i.test(s);

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const toHex = (c: number[]) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");

/** WCAG relative luminance. */
function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** Mix toward black (amount > 0) or white (amount < 0). */
export function shade(hex: string, amount: number) {
  const target = amount > 0 ? 0 : 255;
  const t = Math.abs(amount);
  return toHex(rgb(hex).map((v) => v + (target - v) * t));
}

/** Dark or white text, whichever reads better on `bg`. */
export function readableText(bg: string) {
  const l = luminance(bg);
  return contrast(l, luminance("#0f172a")) >= contrast(l, 1) ? "#0f172a" : "#ffffff";
}

/** Fill, text and border for an agenda block drawn in a status color. */
export function blockStyle(color: string): CSSProperties {
  return { background: color, color: readableText(color), borderColor: shade(color, 0.22) };
}
