export interface KeyDef {
  label: string;
  subLabel?: string;
  index: number;
  units: number; // standard 1u key = 1
  isKnob?: boolean;
  gapBefore?: number; // gap in key units before this key
}

/**
 * Ajazz AK820 Pro 75% Physical Layout
 * Indices align with the AK820 Pro 144-key per-key RGB matrix mapping.
 */
export const AK820_LAYOUT: KeyDef[][] = [
  [
    { label: "Esc", index: 0, units: 1 },
    { label: "F1", index: 1, units: 1, gapBefore: 0.35 },
    { label: "F2", index: 2, units: 1 },
    { label: "F3", index: 3, units: 1 },
    { label: "F4", index: 4, units: 1 },
    { label: "F5", index: 5, units: 1, gapBefore: 0.25 },
    { label: "F6", index: 6, units: 1 },
    { label: "F7", index: 7, units: 1 },
    { label: "F8", index: 8, units: 1 },
    { label: "F9", index: 9, units: 1, gapBefore: 0.25 },
    { label: "F10", index: 10, units: 1 },
    { label: "F11", index: 11, units: 1 },
    { label: "F12", index: 12, units: 1 },
    { label: "Del", index: 13, units: 1, gapBefore: 0.2 },
    { label: "Knob", index: 14, units: 1.15, isKnob: true, gapBefore: 0.2 },
  ],
  [
    { label: "`", subLabel: "~", index: 15, units: 1 },
    { label: "1", index: 16, units: 1 },
    { label: "2", index: 17, units: 1 },
    { label: "3", index: 18, units: 1 },
    { label: "4", index: 19, units: 1 },
    { label: "5", index: 20, units: 1 },
    { label: "6", index: 21, units: 1 },
    { label: "7", index: 22, units: 1 },
    { label: "8", index: 23, units: 1 },
    { label: "9", index: 24, units: 1 },
    { label: "0", index: 25, units: 1 },
    { label: "-", subLabel: "_", index: 26, units: 1 },
    { label: "=", subLabel: "+", index: 27, units: 1 },
    { label: "Bksp", index: 28, units: 2 },
    { label: "PgUp", index: 29, units: 1.2, gapBefore: 0.2 },
  ],
  [
    { label: "Tab", index: 30, units: 1.5 },
    { label: "Q", index: 31, units: 1 },
    { label: "W", index: 32, units: 1 },
    { label: "E", index: 33, units: 1 },
    { label: "R", index: 34, units: 1 },
    { label: "T", index: 35, units: 1 },
    { label: "Y", index: 36, units: 1 },
    { label: "U", index: 37, units: 1 },
    { label: "I", index: 38, units: 1 },
    { label: "O", index: 39, units: 1 },
    { label: "P", index: 40, units: 1 },
    { label: "[", subLabel: "{", index: 41, units: 1 },
    { label: "]", subLabel: "}", index: 42, units: 1 },
    { label: "\\", subLabel: "|", index: 43, units: 1.5 },
    { label: "PgDn", index: 44, units: 1.2, gapBefore: 0.2 },
  ],
  [
    { label: "Caps", index: 45, units: 1.75 },
    { label: "A", index: 46, units: 1 },
    { label: "S", index: 47, units: 1 },
    { label: "D", index: 48, units: 1 },
    { label: "F", index: 49, units: 1 },
    { label: "G", index: 50, units: 1 },
    { label: "H", index: 51, units: 1 },
    { label: "J", index: 52, units: 1 },
    { label: "K", index: 53, units: 1 },
    { label: "L", index: 54, units: 1 },
    { label: ";", subLabel: ":", index: 55, units: 1 },
    { label: "'", subLabel: '"', index: 56, units: 1 },
    { label: "Enter", index: 57, units: 2.25 },
    { label: "End", index: 58, units: 1.2, gapBefore: 0.2 },
  ],
  [
    { label: "LShift", index: 59, units: 2.25 },
    { label: "Z", index: 60, units: 1 },
    { label: "X", index: 61, units: 1 },
    { label: "C", index: 62, units: 1 },
    { label: "V", index: 63, units: 1 },
    { label: "B", index: 64, units: 1 },
    { label: "N", index: 65, units: 1 },
    { label: "M", index: 66, units: 1 },
    { label: ",", subLabel: "<", index: 67, units: 1 },
    { label: ".", subLabel: ">", index: 68, units: 1 },
    { label: "/", subLabel: "?", index: 69, units: 1 },
    { label: "RShift", index: 70, units: 1.75 },
    { label: "↑", index: 71, units: 1, gapBefore: 0.2 },
  ],
  [
    { label: "Ctrl", index: 72, units: 1.25 },
    { label: "Win", index: 73, units: 1.25 },
    { label: "Alt", index: 74, units: 1.25 },
    { label: "Space", index: 75, units: 6.25 },
    { label: "RAlt", index: 76, units: 1 },
    { label: "Fn", index: 77, units: 1 },
    { label: "←", index: 78, units: 1, gapBefore: 0.2 },
    { label: "↓", index: 79, units: 1 },
    { label: "→", index: 80, units: 1 },
  ],
];

// Corrected physical key indices for quick-select groups
export const WASD_INDICES = [32, 46, 47, 48]; // W, A, S, D
export const ARROW_INDICES = [71, 78, 79, 80]; // Up, Left, Down, Right
export const FROW_INDICES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
export const NUMROW_INDICES = [15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27];

export interface LightingModeMeta {
  id: number;
  key: string;
  directions?: number[];
}

export const LIGHTING_MODES: LightingModeMeta[] = [
  { id: 0, key: "lm_off" },
  { id: 1, key: "lm_static" },
  { id: 2, key: "lm_single_on" },
  { id: 3, key: "lm_single_off" },
  { id: 4, key: "lm_glittering" },
  { id: 5, key: "lm_falling" },
  { id: 6, key: "lm_colourful" },
  { id: 7, key: "lm_breath" },
  { id: 8, key: "lm_spectrum" },
  { id: 9, key: "lm_outward" },
  { id: 10, key: "lm_scrolling", directions: [2, 1] }, // Up, Down
  { id: 11, key: "lm_rolling", directions: [0, 3] }, // Left, Right
  { id: 12, key: "lm_rotating" },
  { id: 13, key: "lm_explode" },
  { id: 14, key: "lm_launch" },
  { id: 15, key: "lm_ripples" },
  { id: 16, key: "lm_flowing", directions: [0, 3] }, // Left, Right
  { id: 17, key: "lm_pulsating" },
  { id: 18, key: "lm_tilt", directions: [0, 3] }, // Left, Right
  { id: 19, key: "lm_shuttle" },
];

export const SLEEP_OPTIONS = [
  { id: 0, key: "sleep_none" },
  { id: 1, key: "sleep_1m" },
  { id: 2, key: "sleep_5m" },
  { id: 3, key: "sleep_30m" },
];

export const DIRECTION_KEYS: Record<number, string> = {
  0: "dir_left",
  1: "dir_down",
  2: "dir_up",
  3: "dir_right",
};

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  isLight?: boolean;
  bgBase: string;
  bgSidebar: string;
  bgCard: string;
  bgElevated: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  defaultAccent: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "midnight",
    name: "Midnight Neon",
    description: "Deep obsidian slate with crisp cyan luminescence",
    bgBase: "#0a0d14",
    bgSidebar: "#0e121b",
    bgCard: "#131926",
    bgElevated: "#1b2335",
    border: "rgba(148, 163, 184, 0.14)",
    textPrimary: "#f1f5f9",
    textSecondary: "#94a3b8",
    textMuted: "#64748b",
    defaultAccent: "#38bdf8",
  },
  {
    id: "carbon",
    name: "Carbon Studio",
    description: "Matte neutral graphite for distraction-free focus",
    bgBase: "#0e1013",
    bgSidebar: "#13161b",
    bgCard: "#181c22",
    bgElevated: "#222730",
    border: "rgba(255, 255, 255, 0.09)",
    textPrimary: "#f4f4f5",
    textSecondary: "#a1a1aa",
    textMuted: "#71717a",
    defaultAccent: "#a78bfa",
  },
  {
    id: "nord",
    name: "Nordic Frost",
    description: "Arctic blues and soft muted contrast",
    bgBase: "#1b212c",
    bgSidebar: "#202734",
    bgCard: "#262f3e",
    bgElevated: "#2f3a4d",
    border: "rgba(216, 222, 233, 0.12)",
    textPrimary: "#eceff4",
    textSecondary: "#b5c0d0",
    textMuted: "#8190a5",
    defaultAccent: "#88c0d0",
  },
  {
    id: "synthwave",
    name: "Synthwave Dusk",
    description: "Electric twilight violet with magenta glow",
    bgBase: "#100a1c",
    bgSidebar: "#160e26",
    bgCard: "#1d1332",
    bgElevated: "#281b44",
    border: "rgba(217, 70, 239, 0.18)",
    textPrimary: "#faf5ff",
    textSecondary: "#c4b5fd",
    textMuted: "#8b78b8",
    defaultAccent: "#f472b6",
  },
  {
    id: "amoled",
    name: "AMOLED Pitch",
    description: "Pure black canvas engineered for OLED monitors",
    bgBase: "#030305",
    bgSidebar: "#08080c",
    bgCard: "#0f1016",
    bgElevated: "#181924",
    border: "rgba(255, 255, 255, 0.11)",
    textPrimary: "#ffffff",
    textSecondary: "#a1a1aa",
    textMuted: "#686876",
    defaultAccent: "#34d399",
  },
  {
    id: "light",
    name: "Clean Daylight",
    description: "Bright editorial surface with sharp contrast",
    isLight: true,
    bgBase: "#f1f5f9",
    bgSidebar: "#e8eef5",
    bgCard: "#ffffff",
    bgElevated: "#f8fafc",
    border: "rgba(15, 23, 42, 0.11)",
    textPrimary: "#0f172a",
    textSecondary: "#475569",
    textMuted: "#64748b",
    defaultAccent: "#0284c7",
  },
];
