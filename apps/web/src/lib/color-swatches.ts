const COLOR_NAME_HEX_MAP: Record<string, string> = {
  black: "#161311",
  obsidian: "#161311",
  jet: "#111111",
  "natural black": "#1C1816",
  "1b": "#1C1816",
  white: "#F7F4EF",
  ivory: "#F0EAE0",
  cream: "#EFE7D6",
  champagne: "#E3D3BA",
  limestone: "#E3DCD0",
  sand: "#D4C2A6",
  beige: "#D8C6AC",
  taupe: "#9A8B7A",
  nude: "#C7A68F",
  stone: "#B8AEA2",
  gray: "#7A7672",
  grey: "#7A7672",
  charcoal: "#3A3735",
  silver: "#BFC2C4",
  brown: "#63412B",
  espresso: "#3B281E",
  chocolate: "#4F3120",
  cocoa: "#5C3D2E",
  chestnut: "#7A482A",
  auburn: "#8A3B24",
  caramel: "#A96E3F",
  honey: "#C38D48",
  blonde: "#D8BD87",
  gold: "#B28F4A",
  brass: "#8E6E3F",
  red: "#9E2A2B",
  cinnabar: "#A83823",
  terracotta: "#B04E35",
  burgundy: "#691E2A",
  wine: "#5E1C28",
  oxblood: "#721D23",
  maroon: "#6A1E24",
  pink: "#D69AA3",
  rose: "#B97375",
  blush: "#DEC1BF",
  coral: "#C96A54",
  orange: "#C9642A",
  rust: "#9E4524",
  yellow: "#D6B24C",
  mustard: "#B58E2B",
  green: "#2F5D46",
  moss: "#2F5D46",
  olive: "#5E633D",
  sage: "#8C9B84",
  emerald: "#1E5945",
  forest: "#234232",
  blue: "#2E4F76",
  navy: "#1F2E46",
  cobalt: "#284B8C",
  slate: "#566370",
  teal: "#2A6264",
  purple: "#5E4370",
  plum: "#542E4C",
  lavender: "#A99AB8",
};

/**
 * Ensures every color variant gets a realistic solid swatch hex even when a supplier
 * omits `colorHex` (e.g., live AliExpress listings).
 */
export function resolveColorHex(colorName: string | null | undefined, explicitHex?: string | null): string {
  const trimmedHex = explicitHex?.trim();
  if (trimmedHex && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmedHex)) {
    return trimmedHex;
  }
  if (!colorName) return "#161311";
  const normalized = colorName.trim().toLowerCase();
  if (COLOR_NAME_HEX_MAP[normalized]) return COLOR_NAME_HEX_MAP[normalized]!;

  for (const [key, hex] of Object.entries(COLOR_NAME_HEX_MAP)) {
    if (normalized.includes(key)) return hex;
  }
  return "#635A52";
}

/**
 * Detects very light swatches so we can add a stronger border for visibility on Alabaster/White backgrounds.
 */
export function isLightSwatch(hex: string): boolean {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : clean;
  if (full.length !== 6) return false;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some((v) => Number.isNaN(v))) return false;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.78;
}
