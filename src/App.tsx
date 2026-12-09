import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type PointerEvent as ReactPointerEvent } from "react";
import { BrowserRouter, Link, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import Footer from "./Components/Footer";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  CircleHelp,
  Copy,
  FileText,
  FileImage,
  Layers3,
  ImagePlus,
  Menu,
  Moon,
  Paintbrush,
  Play,
  Plus,
  RotateCcw,
  Save,
  Scissors,
  Search,
  Sparkles,
  Sun,
  Droplet,
  Type,
  Upload,
  WandSparkles,
  Workflow,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import "./App.css";
import TechText from "./Components/TechText.jsx";
import FlowPageComponent from "./pages/FlowPage";

const DEFAULT_IMAGE_URL = `${import.meta.env.BASE_URL}wallpaper.jpg`;
const DEFAULT_IMAGE_NAME = "Edit of wallpaper.jpg";


type StudioTab = "Realtime" | "Generative";
type Panel = "library" | "recipes" | "export" | "help" | null;
type StyleName =
  | "ASCII" | "Dither" | "Blocks" | "Dots" | "Pixel" | "Mosaic" | "Braille" | "Lines" | "Mixed" | "LEGO" | "Voxel" | "Glitch"
  | "Cross" | "Diamond" | "Diagonal" | "Disco"
  | "Keycap" | "Block"
  | "Hex Mosaic" | "LED Matrix"
  | "Stippling" | "Risograph" | "Comic" | "Sketch" | "Engraving" | "Warhol" | "Blueprint" | "Halftone" | "Woodblock" | "Posterize" | "Mezzotint" | "Pointillize" | "Crosshatch" | "CMYK Drops" | "Cyanotype" | "Honeycomb Screen" | "Crumpled Print"
  | "Specimen" | "Low Poly" | "Droste" | "Truchet" | "Iso Extrude" | "Flow Field" | "Lattice" | "Topography" | "Forms" | "Schematic" | "Neon Grid" | "Thin-Film"
  | "Smudge" | "Pinch" | "Spherize" | "Twirl" | "ZigZag" | "Ripple" | "Polar" | "Shear"
  | "Motion Blur" | "Tilt-Shift" | "Gaussian Blur" | "Radial Blur"
  | "CRT Screen" | "Pixel Sort" | "Forensics" | "Digital Distortion" | "Datamosh" | "Lofi" | "RGB Split" | "Scanline" | "Thermal" | "Beacon"
  | "Anaglyph 3D" | "Gradient Map" | "Prism" | "Dreamdust" | "Light Wind" | "Kaleidoscope" | "Warpbloom" | "Duotone" | "Edge Glow" | "Aberration"
  | "Frosted Glass" | "Tinted Glass" | "Shatter" | "Vitrine" | "Glass Orb" | "Fluted Glass" | "Cross Reeded" | "Hammered" | "Diamond Glass" | "Hexagon" | "Ice Crackle" | "Chevron Prism" | "Seedy Bubbles" | "Glass Pixel" | "Jello"
  | "Waves" | "Oil Paint" | "Watercolor" | "Chrome" | "Marble" | "Molten Metal" | "Crystallize" | "Emboss" | "Petrol Sheen" | "Heat Tint";
type CharacterSetName = "Standard" | "Classic" | "Ink" | "Binary" | "Hacker" | "Math" | "Katakana" | "Blocks";
type ColorMode = "Style" | "Ink" | "C64";
type RenderTheme = "Midnight" | "Amber" | "Mint" | "Paper";
type StudioTool = "Characters" | "Depth" | "Animation" | "Lights" | "Color" | "Post FX" | "Mask";
type BackdropMode = "Characters" | "Blurred Image" | "Mixed" | "Pixel Art" | "Mosaic" | "LEGO" | "Cross" | "Diamond";
type BlendMode = "Normal" | "Multiply" | "Screen" | "Overlay" | "Lighten" | "Darken" | "Difference";
type BlurMode = "Off" | "Gaussian" | "Motion" | "Zoom";
type AnimationMode = "Wave" | "Pulse" | "Jitter" | "Scan" | "Glitch";
type MaskMode = "Freehand" | "Rectangle" | "Ellipse";
type StudioEffects = {
  backdropMode: BackdropMode;
  backdropSoftness: number;
  backdropOpacity: number;
  fontSize: number;
  blendMode: BlendMode;
  charOpacity: number;
  randomizeCharacters: boolean;
  coverage: number;
  hideShadows: number;
  blurType: BlurMode;
  blurAmount: number;
  depthEnabled: boolean;
  parallax: number;
  depthSpeed: number;
  fog: number;
  falloff: number;
  animationEnabled: boolean;
  animationType: "Signature" | "Loop" | "Ambient";
  animationSpeed: number;
  animationStyle: AnimationMode;
  animationIntensity: number;
  animationRandomness: number;
  lightsEnabled: boolean;
  lights: { x: number; y: number; radius: number; intensity: number; color: string }[];
  colorPreset: string;
  photoFilter: string;
  tint: string;
  tintOpacity: number;
  colorBlend: BlendMode;
  vibrance: number;
  hue: number;
  gradientMap: string;
  grayscale: number;
  invertImage: boolean;
  postEffects: Record<string, boolean>;
  maskEnabled: boolean;
  maskTool: MaskMode;
  maskBrushSize: number;
  maskOverlay: boolean;
  invertMask: boolean;
};
type RenderOptions = {
  characterSet: CharacterSetName;
  colorMode: ColorMode;
  theme: RenderTheme;
  pixelScale: number;
  brightness: number;
  warp: number;
  jitter: number;
  invert: boolean;
  animate: boolean;
  flicker: boolean;
  dotGrid: boolean;
  glow: number;
};
type WarpPointer = { active: boolean; x: number; y: number };
type MaskPointer = { active: boolean; x: number; y: number };

const STYLES: { name: StyleName; category: string; glyph: string; pro?: boolean }[] = [
  // ASCII & Text
  { name: "ASCII",      category: "ASCII & Text",    glyph: "@" },
  { name: "Block",      category: "ASCII & Text",    glyph: "█" },
  { name: "Dots",       category: "ASCII & Text",    glyph: "⠿" },
  { name: "Mixed",      category: "ASCII & Text",    glyph: "▤" },
  { name: "Braille",    category: "ASCII & Text",    glyph: "⠿" },
  { name: "Keycap",     category: "ASCII & Text",    glyph: "⌨", pro: true },
  // Pixel & Blocks
  { name: "Pixel",      category: "Pixel & Blocks",  glyph: "▥" },
  { name: "Mosaic",     category: "Pixel & Blocks",  glyph: "◇" },
  { name: "LEGO",       category: "Pixel & Blocks",  glyph: "▦" },
  { name: "Voxel",      category: "Pixel & Blocks",  glyph: "▧" },
  { name: "Hex Mosaic", category: "Pixel & Blocks",  glyph: "⬡", pro: true },
  { name: "LED Matrix", category: "Pixel & Blocks",  glyph: "⊞", pro: true },
  // Print & Paper
  { name: "Dither",          category: "Print & Paper", glyph: "▦" },
  { name: "Stippling",       category: "Print & Paper", glyph: "·", pro: true },
  { name: "Risograph",       category: "Print & Paper", glyph: "◈", pro: true },
  { name: "Comic",           category: "Print & Paper", glyph: "✦", pro: true },
  { name: "Sketch",          category: "Print & Paper", glyph: "✏", pro: true },
  { name: "Engraving",       category: "Print & Paper", glyph: "≡", pro: true },
  { name: "Warhol",          category: "Print & Paper", glyph: "⊕", pro: true },
  { name: "Blueprint",       category: "Print & Paper", glyph: "⊞", pro: true },
  { name: "Halftone",        category: "Print & Paper", glyph: "○", pro: true },
  { name: "Woodblock",       category: "Print & Paper", glyph: "▓", pro: true },
  { name: "Posterize",       category: "Print & Paper", glyph: "◼", pro: true },
  { name: "Mezzotint",       category: "Print & Paper", glyph: "▒", pro: true },
  { name: "Pointillize",     category: "Print & Paper", glyph: "●", pro: true },
  { name: "Crosshatch",      category: "Print & Paper", glyph: "⊠", pro: true },
  { name: "CMYK Drops",      category: "Print & Paper", glyph: "⬟", pro: true },
  { name: "Cyanotype",       category: "Print & Paper", glyph: "◉", pro: true },
  { name: "Honeycomb Screen",category: "Print & Paper", glyph: "⬡", pro: true },
  { name: "Crumpled Print",  category: "Print & Paper", glyph: "❋", pro: true },
  // Geometric
  { name: "Blocks",     category: "Geometric",       glyph: "▰" },
  { name: "Cross",      category: "Geometric",       glyph: "+" },
  { name: "Diamond",    category: "Geometric",       glyph: "◇" },
  { name: "Lines",      category: "Geometric",       glyph: "≋" },
  { name: "Diagonal",   category: "Geometric",       glyph: "╱" },
  { name: "Specimen",   category: "Geometric",       glyph: "◆", pro: true },
  { name: "Low Poly",   category: "Geometric",       glyph: "△", pro: true },
  { name: "Droste",     category: "Geometric",       glyph: "◎", pro: true },
  { name: "Truchet",    category: "Geometric",       glyph: "⌒", pro: true },
  { name: "Iso Extrude",category: "Geometric",       glyph: "⬡", pro: true },
  { name: "Flow Field", category: "Geometric",       glyph: "~", pro: true },
  { name: "Lattice",    category: "Geometric",       glyph: "⊞", pro: true },
  { name: "Topography", category: "Geometric",       glyph: "≈", pro: true },
  { name: "Forms",      category: "Geometric",       glyph: "○", pro: true },
  { name: "Schematic",  category: "Geometric",       glyph: "⌗", pro: true },
  { name: "Neon Grid",  category: "Geometric",       glyph: "⊹", pro: true },
  // Distort
  { name: "Smudge",     category: "Distort",         glyph: "~", pro: true },
  { name: "Pinch",      category: "Distort",         glyph: "⊙", pro: true },
  { name: "Spherize",   category: "Distort",         glyph: "●", pro: true },
  { name: "Twirl",      category: "Distort",         glyph: "⌀", pro: true },
  { name: "ZigZag",     category: "Distort",         glyph: "⌇", pro: true },
  { name: "Ripple",     category: "Distort",         glyph: "≈", pro: true },
  { name: "Polar",      category: "Distort",         glyph: "◎", pro: true },
  { name: "Shear",      category: "Distort",         glyph: "⌗", pro: true },
  // Blur & Focus
  { name: "Motion Blur",   category: "Blur & Focus", glyph: "→", pro: true },
  { name: "Tilt-Shift",    category: "Blur & Focus", glyph: "⊟", pro: true },
  { name: "Gaussian Blur", category: "Blur & Focus", glyph: "○", pro: true },
  { name: "Radial Blur",   category: "Blur & Focus", glyph: "◎", pro: true },
  // Glitch & Signal
  { name: "CRT Screen",         category: "Glitch & Signal", glyph: "▬", pro: true },
  { name: "Pixel Sort",         category: "Glitch & Signal", glyph: "▌", pro: true },
  { name: "Forensics",          category: "Glitch & Signal", glyph: "⊹", pro: true },
  { name: "Digital Distortion", category: "Glitch & Signal", glyph: "⌁", pro: true },
  { name: "Datamosh",           category: "Glitch & Signal", glyph: "▓", pro: true },
  { name: "Lofi",               category: "Glitch & Signal", glyph: "⊟", pro: true },
  { name: "RGB Split",          category: "Glitch & Signal", glyph: "⊕", pro: true },
  { name: "Scanline",           category: "Glitch & Signal", glyph: "≡", pro: true },
  { name: "Thermal",            category: "Glitch & Signal", glyph: "◈", pro: true },
  { name: "Beacon",             category: "Glitch & Signal", glyph: "◉", pro: true },
  // Light & Color
  { name: "Disco",          category: "Light & Color", glyph: "✦" },
  { name: "Anaglyph 3D",   category: "Light & Color", glyph: "⊕", pro: true },
  { name: "Gradient Map",  category: "Light & Color", glyph: "▓", pro: true },
  { name: "Prism",         category: "Light & Color", glyph: "◈", pro: true },
  { name: "Dreamdust",     category: "Light & Color", glyph: "✦", pro: true },
  { name: "Light Wind",    category: "Light & Color", glyph: "~", pro: true },
  { name: "Kaleidoscope",  category: "Light & Color", glyph: "◎", pro: true },
  { name: "Warpbloom",     category: "Light & Color", glyph: "✿", pro: true },
  { name: "Duotone",       category: "Light & Color", glyph: "◑", pro: true },
  { name: "Edge Glow",     category: "Light & Color", glyph: "⊹", pro: true },
  { name: "Aberration",    category: "Light & Color", glyph: "⊕", pro: true },
  // Glass
  { name: "Frosted Glass",    category: "Glass", glyph: "◻", pro: true },
  { name: "Tinted Glass",     category: "Glass", glyph: "◼", pro: true },
  { name: "Shatter",          category: "Glass", glyph: "✦", pro: true },
  { name: "Vitrine",          category: "Glass", glyph: "⬜", pro: true },
  { name: "Glass Orb",        category: "Glass", glyph: "●", pro: true },
  { name: "Fluted Glass",     category: "Glass", glyph: "≡", pro: true },
  { name: "Cross Reeded",     category: "Glass", glyph: "+", pro: true },
  { name: "Hammered",         category: "Glass", glyph: "○", pro: true },
  { name: "Diamond Glass",    category: "Glass", glyph: "◇", pro: true },
  { name: "Hexagon",          category: "Glass", glyph: "⬡", pro: true },
  { name: "Ice Crackle",      category: "Glass", glyph: "✦", pro: true },
  { name: "Chevron Prism",    category: "Glass", glyph: "⌒", pro: true },
  { name: "Seedy Bubbles",    category: "Glass", glyph: "●", pro: true },
  { name: "Glass Pixel",      category: "Glass", glyph: "▥", pro: true },
  { name: "Jello",            category: "Glass", glyph: "⌀", pro: true },
  // Material & Texture
  { name: "Waves",        category: "Material & Texture", glyph: "≈", pro: true },
  { name: "Oil Paint",    category: "Material & Texture", glyph: "✦", pro: true },
  { name: "Watercolor",   category: "Material & Texture", glyph: "◈", pro: true },
  { name: "Chrome",       category: "Material & Texture", glyph: "◎", pro: true },
  { name: "Thin-Film",    category: "Material & Texture", glyph: "◉", pro: true },
  { name: "Marble",       category: "Material & Texture", glyph: "⌀", pro: true },
  { name: "Molten Metal", category: "Material & Texture", glyph: "▓", pro: true },
  { name: "Crystallize",  category: "Material & Texture", glyph: "✦", pro: true },
  { name: "Emboss",       category: "Material & Texture", glyph: "▰", pro: true },
  { name: "Petrol Sheen", category: "Material & Texture", glyph: "◈", pro: true },
  { name: "Heat Tint",    category: "Material & Texture", glyph: "⊹", pro: true },
  // Retro (keep for compat)
  { name: "Glitch",   category: "Glitch & Signal", glyph: "⌁" },
];

const RECIPES: { name: string; style: StyleName; color: string; note: string }[] = [
  { name: "After Hours", style: "ASCII", color: "#b8ff65", note: "Terminal green · soft vignette" },
  { name: "Ink & Paper", style: "Dither", color: "#f0d7b2", note: "Warm monochrome · print grain" },
  { name: "Pixel Radio", style: "Pixel", color: "#ed75c8", note: "Arcade pink · chunky pixels" },
  { name: "Blue Hour", style: "Mosaic", color: "#65c7ff", note: "Cool glass · tiled mosaic" },
  { name: "Little Blocks", style: "LEGO", color: "#ffb84d", note: "Bright blocks · toy texture" },
  { name: "Signal Lost", style: "Glitch", color: "#bba2ff", note: "Violet signal · scan lines" },
];

const CATEGORIES = ["All", "ASCII & Text", "Pixel & Blocks", "Print & Paper", "Geometric", "Distort", "Blur & Focus", "Glitch & Signal", "Light & Color", "Glass", "Material & Texture"];
const RAMP = " .,:;irsXA253hMHGS#9B&@";
const CHARACTER_SETS: Record<CharacterSetName, string> = {
  Standard: RAMP,
  Classic: " .'`^\",:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  Ink: " ·•○●",
  Binary: " 01",
  Hacker: " .:+10",
  Math: " ·+×÷=≈∑∫∞",
  Katakana: " ｦｧｨｩｪｫｬｭｮｯｰｱｲｳｴｵｶｷｸｹｺ",
  Blocks: " ░▒▓█",
};
const RENDER_THEMES: Record<RenderTheme, { background: string }> = {
  Midnight: { background: "#020611" },
  Amber: { background: "#1a0f02" },
  Mint: { background: "#04120e" },
  Paper: { background: "#e9e3d6" },
};
const C64_PALETTE = [
  [0, 0, 0], [255, 255, 255], [136, 0, 0], [170, 255, 238],
  [204, 68, 204], [0, 204, 85], [0, 0, 170], [238, 238, 119],
  [221, 136, 85], [102, 68, 0], [255, 119, 119], [51, 51, 51],
  [119, 119, 119], [170, 255, 102], [0, 136, 255], [187, 187, 187],
];
const DEFAULT_RENDER_OPTIONS: RenderOptions = {
  characterSet: "Standard",
  colorMode: "Style",
  theme: "Midnight",
  pixelScale: 5,
  brightness: 0,
  warp: 0,
  jitter: 0,
  invert: false,
  animate: false,
  flicker: false,
  dotGrid: false,
  glow: 0,
};
const DEFAULT_STUDIO_EFFECTS: StudioEffects = {
  backdropMode: "Characters",
  backdropSoftness: 8,
  backdropOpacity: 100,
  fontSize: 11,
  blendMode: "Normal",
  charOpacity: 100,
  randomizeCharacters: false,
  coverage: 100,
  hideShadows: 42,
  blurType: "Off",
  blurAmount: 0,
  depthEnabled: false,
  parallax: 40,
  depthSpeed: 50,
  fog: 0,
  falloff: 0,
  animationEnabled: false,
  animationType: "Signature",
  animationSpeed: 100,
  animationStyle: "Wave",
  animationIntensity: 60,
  animationRandomness: 50,
  lightsEnabled: false,
  lights: [{ x: 0.5, y: 0.5, radius: 30, intensity: 80, color: "#fff2bc" }],
  colorPreset: "None",
  photoFilter: "None",
  tint: "#ffffff",
  tintOpacity: 0,
  colorBlend: "Multiply",
  vibrance: 100,
  hue: 0,
  gradientMap: "None",
  grayscale: 0,
  invertImage: false,
  postEffects: {
    vignette: true, scanLines: false, crtCurvature: false, chromatic: false, levels: false, curves: false,
    bloom: false, characterBloom: false, characterChromatic: false, filmGrain: false,
    glitch: false, rgbSplit: false, pixelate: false, halftone: false, filmDust: false,
    noise: false, sharpen: false, blur: false, ascii: false, diffuse: false,
    threshold: false, reduceNoise: false, pinch: false, spherize: false, twirl: false,
    zigZag: false, ripple: false, polar: false, shear: false, fragment: false,
  },
  maskEnabled: false,
  maskTool: "Freehand",
  maskBrushSize: 30,
  maskOverlay: true,
  invertMask: false,
};
const STUDIO_TOOL_ICONS = {
  Characters: Type,
  Depth: Layers3,
  Animation: Play,
  Lights: Sun,
  Color: Droplet,
  "Post FX": Sparkles,
  Mask: Paintbrush,
} satisfies Record<StudioTool, typeof Type>;
const COLOR_PRESETS: Record<string, string> = {
  None: "none", "B&W": "grayscale(1)", Sepia: "sepia(1)", Warm: "sepia(.38) saturate(1.35)",
  Cool: "hue-rotate(175deg) saturate(.85)", Vintage: "sepia(.28) contrast(.9) saturate(.8)",
  Fade: "contrast(.82) brightness(1.12) saturate(.7)", Cyber: "hue-rotate(245deg) saturate(1.5) contrast(1.12)",
};
const BLEND_OPERATIONS: Record<BlendMode, GlobalCompositeOperation> = {
  Normal: "source-over", Multiply: "multiply", Screen: "screen", Overlay: "overlay",
  Lighten: "lighten", Darken: "darken", Difference: "difference",
};
const POST_EFFECT_LABELS: Record<string, string> = {
  levels: "Levels", curves: "Curves", vignette: "Vignette", scanLines: "Scan Lines", crtCurvature: "CRT Curvature", chromatic: "Chromatic",
  bloom: "Bloom", characterBloom: "Character Bloom", characterChromatic: "Character Chromatic",
  filmGrain: "Film Grain", glitch: "Glitch", rgbSplit: "RGB Split", pixelate: "Pixelate",
  halftone: "Halftone", filmDust: "Film Dust", noise: "Noise", sharpen: "Sharpen", blur: "Blur",
  ascii: "ASCII", diffuse: "Diffuse", threshold: "Threshold", reduceNoise: "Reduce Noise",
  pinch: "Pinch", spherize: "Spherize", twirl: "Twirl", zigZag: "ZigZag",
  ripple: "Ripple", polar: "Polar", shear: "Shear", fragment: "Fragment",
};
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function makeTextCanvas(text: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 600;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.fillStyle = "#020611";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#f8fafc";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const maxWidth = canvas.width - 80;
  const fontFamily = "ui-monospace, SFMono-Regular, Menlo, monospace";
  const sourceLines = text.split(/\r?\n/);
  let fontSize = Math.max(8, Math.min(48, 500 / Math.max(1, sourceLines.length)));
  ctx.font = `500 ${fontSize}px ${fontFamily}`;
  const lines = sourceLines.flatMap((sourceLine) => {
    if (!sourceLine) return [""];
    const wrapped: string[] = [];
    let line = "";
    for (const word of sourceLine.split(/(\s+)/)) {
      if (line && ctx.measureText(line + word).width > maxWidth) {
        wrapped.push(line.trimEnd());
        line = word.trimStart();
      } else {
        line += word;
      }
    }
    wrapped.push(line);
    return wrapped;
  });
  const longestLine = lines.reduce((longest, line) => Math.max(longest, ctx.measureText(line).width), 1);
  if (longestLine > maxWidth) fontSize *= maxWidth / longestLine;
  fontSize = Math.max(4, Math.min(fontSize, canvas.height / Math.max(1, lines.length) * 0.78));
  ctx.font = `500 ${fontSize}px ${fontFamily}`;
  const lineHeight = Math.min(fontSize * 1.3, canvas.height / Math.max(1, lines.length));
  const startY = (canvas.height - lineHeight * lines.length) / 2 + lineHeight / 2;
  lines.forEach((line, index) => ctx.fillText(line, canvas.width / 2, startY + index * lineHeight, maxWidth));
  return canvas;
}

function nearestC64(red: number, green: number, blue: number) {
  let closest = C64_PALETTE[0];
  let closestDistance = Number.POSITIVE_INFINITY;
  for (const color of C64_PALETTE) {
    const distance = (color[0] - red) ** 2 + (color[1] - green) ** 2 + (color[2] - blue) ** 2;
    if (distance < closestDistance) {
      closestDistance = distance;
      closest = color;
    }
  }
  return `rgb(${closest.join(",")})`;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  window.setTimeout(() => { anchor.remove(); URL.revokeObjectURL(url); }, 1000);
}

function makeDemoCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const sky = ctx.createLinearGradient(0, 0, width, height);
  sky.addColorStop(0, "#183d41");
  sky.addColorStop(0.55, "#e07d53");
  sky.addColorStop(1, "#f2c56b");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#ffcf74";
  ctx.beginPath();
  ctx.arc(width * 0.73, height * 0.34, height * 0.13, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#152e36";
  ctx.beginPath();
  ctx.moveTo(0, height * 0.66);
  ctx.lineTo(width * 0.3, height * 0.38);
  ctx.lineTo(width * 0.48, height * 0.64);
  ctx.lineTo(width * 0.7, height * 0.43);
  ctx.lineTo(width, height * 0.68);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#25545a";
  ctx.beginPath();
  ctx.moveTo(0, height * 0.76);
  ctx.lineTo(width * 0.28, height * 0.57);
  ctx.lineTo(width * 0.53, height * 0.83);
  ctx.lineTo(width * 0.78, height * 0.61);
  ctx.lineTo(width, height * 0.78);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(255, 215, 143, .5)";
  for (let i = 0; i < 10; i += 1) {
    ctx.fillRect(width * 0.57 + i * 6, height * 0.75 + i * 3, 32 - i, 2);
  }
  return canvas;
}

function renderArtwork(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | null,
  style: StyleName,
  color: string,
  density: number,
  contrast: number,
  saturation: number,
  effects: { scanlines: boolean; vignette: boolean; glitch: boolean },
  options: RenderOptions = DEFAULT_RENDER_OPTIONS,
  time = 0,
  pointer: WarpPointer = { active: false, x: 0.5, y: 0.5 },
  studio: StudioEffects = DEFAULT_STUDIO_EFFECTS,
  maskCanvas: HTMLCanvasElement | null = null,
  maskPointer: MaskPointer = { active: false, x: 0.5, y: 0.5 },
  customCharacterSet = "",
) {
  const width = 960;
  const height = 600;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;

  const sample = document.createElement("canvas");
  const cols = Math.max(24, Math.round((54 + density * 0.8) * (5 / options.pixelScale)));
  const rows = Math.round(cols * (height / width));
  sample.width = cols;
  sample.height = rows;
  const sampleCtx = sample.getContext("2d", { willReadFrequently: true });
  if (!sampleCtx) return;

  const source = image ?? makeDemoCanvas(480, 300);
  const sourceWidth = "videoWidth" in source ? source.videoWidth : "naturalWidth" in source ? source.naturalWidth : source.width;
  const sourceHeight = "videoHeight" in source ? source.videoHeight : "naturalHeight" in source ? source.naturalHeight : source.height;
  const scale = Math.max(cols / Math.max(1, sourceWidth), rows / Math.max(1, sourceHeight));
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;
  const activeFilters = [
    COLOR_PRESETS[studio.colorPreset] ?? "none",
    studio.photoFilter !== "None" ? studio.photoFilter : "",
    studio.hue ? `hue-rotate(${studio.hue}deg)` : "",
    studio.vibrance !== 100 ? `saturate(${studio.vibrance}%)` : "",
    studio.grayscale ? `grayscale(${studio.grayscale}%)` : "",
    studio.invertImage ? "invert(1)" : "",
  ].filter(Boolean).join(" ");
  sampleCtx.filter = activeFilters || "none";
  sampleCtx.drawImage(source, (cols - drawWidth) / 2, (rows - drawHeight) / 2, drawWidth, drawHeight);
  sampleCtx.filter = "none";
  if (studio.tintOpacity > 0) {
    sampleCtx.save();
    sampleCtx.globalCompositeOperation = BLEND_OPERATIONS[studio.colorBlend];
    sampleCtx.globalAlpha = studio.tintOpacity / 100;
    sampleCtx.fillStyle = studio.tint;
    sampleCtx.fillRect(0, 0, cols, rows);
    sampleCtx.restore();
  }
  const pixels = sampleCtx.getImageData(0, 0, cols, rows).data;
  const cellW = width / cols;
  const cellH = height / rows;
  const monochrome = options.colorMode === "Ink" || (
    options.colorMode === "Style" && ["ASCII", "Dither", "Braille", "Lines"].includes(style)
  );
  const chars = Array.from(customCharacterSet || CHARACTER_SETS[options.characterSet]);
  const gradientColors: Record<string, [[number, number, number], [number, number, number], [number, number, number]]> = {
    "Heat Map": [[22, 11, 59], [227, 62, 99], [255, 227, 138]],
    Ocean: [[7, 26, 82], [22, 138, 173], [217, 247, 255]],
    Sunset: [[49, 16, 75], [237, 106, 69], [255, 216, 137]],
    Monochrome: [[16, 16, 16], [136, 136, 136], [255, 255, 255]],
  };
  const gradient = gradientColors[studio.gradientMap];
  const font = Math.max(4, cellH * (studio.fontSize / 11));

  ctx.fillStyle = RENDER_THEMES[options.theme].background;
  ctx.fillRect(0, 0, width, height);
  if (studio.backdropMode !== "Characters") {
    ctx.save();
    ctx.globalAlpha = studio.backdropOpacity / 100 * (studio.backdropMode === "Mixed" ? 0.55 : 1);
    ctx.filter = studio.backdropMode === "Blurred Image"
      ? `blur(${Math.max(0, studio.backdropSoftness)}px)`
      : studio.backdropMode === "Mixed"
        ? `blur(${Math.max(0, studio.backdropSoftness * 0.25)}px)`
        : studio.backdropMode === "Mosaic" || studio.backdropMode === "Diamond"
          ? "saturate(1.3) contrast(1.1)"
          : studio.backdropMode === "Cross" || studio.backdropMode === "LEGO"
            ? "contrast(1.4) saturate(1.25)"
            : "none";
    if (studio.backdropMode === "Pixel Art") ctx.imageSmoothingEnabled = false;
    ctx.drawImage(source, 0, 0, width, height);
    ctx.restore();
    if (["Mosaic", "LEGO", "Cross", "Diamond"].includes(studio.backdropMode)) {
      ctx.save();
      ctx.globalAlpha = studio.backdropOpacity / 100 * 0.28;
      ctx.fillStyle = "#f4f8ff";
      const stepX = width / Math.max(12, Math.round(cols / 2));
      const stepY = height / Math.max(8, Math.round(rows / 2));
      for (let y = 0; y < height; y += stepY) for (let x = 0; x < width; x += stepX) {
        ctx.beginPath();
        if (studio.backdropMode === "LEGO") {
          ctx.arc(x + stepX / 2, y + stepY / 2, Math.min(stepX, stepY) * 0.12, 0, Math.PI * 2);
          ctx.fill();
        } else if (studio.backdropMode === "Cross") {
          ctx.fillRect(x + stepX * 0.46, y + stepY * 0.2, stepX * 0.08, stepY * 0.6);
          ctx.fillRect(x + stepX * 0.2, y + stepY * 0.46, stepX * 0.6, stepY * 0.08);
        } else {
          ctx.moveTo(x + stepX / 2, y + stepY * 0.16);
          ctx.lineTo(x + stepX * 0.84, y + stepY / 2);
          ctx.lineTo(x + stepX / 2, y + stepY * 0.84);
          ctx.lineTo(x + stepX * 0.16, y + stepY / 2);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${font}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.shadowColor = color;
  ctx.shadowBlur = options.glow;
  ctx.globalCompositeOperation = BLEND_OPERATIONS[studio.blendMode];
  ctx.globalAlpha = studio.charOpacity / 100;

  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const offset = (y * cols + x) * 4;
      const red = pixels[offset];
      const green = pixels[offset + 1];
      const blue = pixels[offset + 2];
      const originalLuma = (red * 0.2126 + green * 0.7152 + blue * 0.0722) / 255;
      const adjustedLuma = Math.max(0, Math.min(1, (originalLuma - 0.5) * (contrast / 50) + 0.5 + options.brightness / 100));
      const luma = options.invert ? 1 - adjustedLuma : adjustedLuma;
      const coverageHash = ((x * 73856093) ^ (y * 19349663)) >>> 0;
      if (coverageHash % 100 >= studio.coverage || (studio.hideShadows > 0 && luma < studio.hideShadows / 100)) continue;
      const adjustedSaturation = saturation / 100;
      const gray = Math.round(luma * 255);
      const sourceRed = options.invert ? 255 - red : red;
      const sourceGreen = options.invert ? 255 - green : green;
      const sourceBlue = options.invert ? 255 - blue : blue;
      const r = sourceRed * adjustedSaturation + gray * (1 - adjustedSaturation);
      const g = sourceGreen * adjustedSaturation + gray * (1 - adjustedSaturation);
      const b = sourceBlue * adjustedSaturation + gray * (1 - adjustedSaturation);
      let fill = monochrome
        ? color
        : options.colorMode === "C64"
          ? nearestC64(r, g, b)
          : `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
      if (studio.gradientMap !== "None") {
        const section = luma < 0.5 ? 0 : 1;
        const progress = section === 0 ? luma * 2 : (luma - 0.5) * 2;
        const from = gradient?.[section] ?? gradientColors.Ocean[section];
        const to = gradient?.[section + 1] ?? gradientColors.Ocean[section + 1];
        fill = `rgb(${from.map((part, index) => Math.round(part + (to[index] - part) * progress)).join(",")})`;
      }
      const pointerOffset = pointer.active
        ? (pointer.x - 0.5) * cols * 0.3 * Math.exp(-((y / rows - pointer.y) ** 2) * 120) * cellW
        : 0;
      const animate = studio.animationEnabled || options.animate;
      const animationTypeScale = studio.animationType === "Ambient" ? 0.35 : studio.animationType === "Loop" ? 1.35 : 1;
      const tick = time * studio.animationSpeed / 100 * animationTypeScale;
      const motion = animate
        ? studio.animationStyle === "Pulse" ? Math.sin(tick * 0.002) * studio.animationIntensity
          : studio.animationStyle === "Scan" ? Math.sin(y * 0.07 - tick * 0.006) * studio.animationIntensity
            : studio.animationStyle === "Glitch" ? (coverageHash % 13 === Math.floor(tick / 30) % 13 ? studio.animationIntensity * 2 : 0)
              : studio.animationStyle === "Jitter" ? Math.sin(tick * 0.01 + coverageHash % 100) * studio.animationIntensity
                : Math.sin(y * 0.25 + tick * 0.003) * studio.animationIntensity
        : 0;
      const depthShift = studio.depthEnabled
        ? Math.sin(tick * 0.001 * studio.depthSpeed / 100 + y * 0.05) * studio.parallax * (1 - luma) * 0.08
        : 0;
      const warpOffset = (Math.sin(y * 0.25 + (options.animate ? time * 0.003 : 0)) * options.warp * 0.015 + motion * 0.015 + depthShift) * cellW + pointerOffset;
      const cellX = x * cellW + warpOffset;
      const cellY = y * cellH + (animate && studio.animationStyle === "Wave" ? Math.sin(x * 0.045 + tick * 0.003) * motion * 0.01 : 0);
      const jitterAmount = Math.max(options.jitter, studio.randomizeCharacters ? 100 : 0, animate && studio.animationStyle === "Jitter" ? studio.animationRandomness : 0);
      const jitterOffset = jitterAmount
        ? (Math.random() - 0.5) * (jitterAmount / 100) * (chars.length - 1)
        : 0;
      const charIndex = Math.max(0, Math.min(chars.length - 1, Math.round(luma * (chars.length - 1) + jitterOffset)));

        if (style === "ASCII" || style === "Mixed" || style === "Block" || style === "Keycap") {
          ctx.fillStyle = fill;
          if (style === "Mixed" && (x + y) % 4 === 0) {
            ctx.fillRect(cellX, cellY, cellW, cellH);
          } else if (style === "Block") {
            ctx.fillRect(cellX, cellY, cellW, cellH);
          } else if (style === "Keycap") {
            ctx.fillStyle = fill;
            ctx.fillRect(cellX + 1, cellY + 1, cellW - 2, cellH - 2);
            ctx.strokeStyle = "rgba(255,255,255,0.15)";
            ctx.lineWidth = 0.5;
            ctx.strokeRect(cellX + 1, cellY + 1, cellW - 2, cellH - 2);
          } else {
            ctx.fillText(chars[charIndex], cellX + cellW / 2, cellY + cellH / 2);
          }
        } else if (style === "Braille") {
          const code = Math.max(0, Math.min(255, Math.round(luma * 255)));
          ctx.fillStyle = fill;
          ctx.fillText(String.fromCharCode(0x2800 + code), cellX + cellW / 2, cellY + cellH / 2);
        } else if (style === "Dither" || style === "Stippling" || style === "Mezzotint") {
          const threshold = BAYER[y % 4][x % 4] / 16;
          if (luma > threshold) {
            ctx.fillStyle = fill;
            ctx.fillRect(cellX, cellY, cellW * 0.88, cellH * 0.88);
          }
        } else if (style === "Dots" || style === "Pointillize" || style === "Halftone") {
          ctx.fillStyle = fill;
          ctx.beginPath();
          ctx.arc(cellX + cellW / 2, cellY + cellH / 2, Math.max(1, luma * cellH * 0.45), 0, Math.PI * 2);
          ctx.fill();
        } else if (style === "Cross" || style === "Crosshatch" || style === "Cross Reeded") {
          if (luma > 0.1) {
            ctx.strokeStyle = fill;
            ctx.lineWidth = Math.max(0.5, cellH * 0.12 * luma);
            const cx = cellX + cellW / 2;
            const cy = cellY + cellH / 2;
            const arm = cellW * 0.42 * luma;
            ctx.beginPath();
            ctx.moveTo(cx - arm, cy); ctx.lineTo(cx + arm, cy);
            ctx.moveTo(cx, cy - arm); ctx.lineTo(cx, cy + arm);
            ctx.stroke();
          }
        } else if (style === "Diamond" || style === "Diamond Glass") {
          if (luma > 0.1) {
            ctx.fillStyle = fill;
            const cx = cellX + cellW / 2;
            const cy = cellY + cellH / 2;
            const r  = cellW * 0.42 * luma;
            ctx.beginPath();
            ctx.moveTo(cx,     cy - r);
            ctx.lineTo(cx + r, cy);
            ctx.lineTo(cx,     cy + r);
            ctx.lineTo(cx - r, cy);
            ctx.closePath();
            ctx.fill();
          }
        } else if (style === "Lines" || style === "Scanline" || style === "Engraving") {
          ctx.strokeStyle = fill;
          ctx.globalAlpha = 0.15 + luma * 0.85;
          ctx.lineWidth = Math.max(1, cellH * 0.09);
          ctx.beginPath();
          ctx.moveTo(cellX, cellY + cellH / 2);
          ctx.lineTo(cellX + cellW, cellY + cellH / 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else if (style === "Diagonal") {
          if (luma > 0.1) {
            ctx.strokeStyle = fill;
            ctx.lineWidth = Math.max(0.5, cellH * 0.1);
            ctx.globalAlpha = luma;
            ctx.beginPath();
            ctx.moveTo(cellX, cellY + cellH);
            ctx.lineTo(cellX + cellW, cellY);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
        } else if (style === "Hexagon" || style === "Honeycomb Screen" || style === "Hex Mosaic") {
          if (luma > 0.1) {
            ctx.fillStyle = fill;
            const cx = cellX + cellW / 2;
            const cy = cellY + cellH / 2;
            const r  = cellW * 0.45 * luma;
            ctx.beginPath();
            for (let k = 0; k < 6; k++) {
              const angle = (Math.PI / 3) * k - Math.PI / 6;
              const px = cx + r * Math.cos(angle);
              const py = cy + r * Math.sin(angle);
              k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
          }
        } else if (style === "Truchet") {
          ctx.strokeStyle = fill;
          ctx.lineWidth = Math.max(0.5, cellH * 0.1);
          ctx.globalAlpha = luma;
          ctx.beginPath();
          if ((x + y) % 2 === 0) {
            ctx.arc(cellX,        cellY + cellH, cellW * 0.5, -Math.PI / 2, 0);
          } else {
            ctx.arc(cellX + cellW, cellY,        cellW * 0.5, Math.PI / 2, Math.PI);
          }
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else if (style === "Disco" || style === "Kaleidoscope" || style === "Warpbloom") {
          ctx.fillStyle = `hsl(${(x * 23 + y * 17) % 360}, 80%, ${40 + luma * 40}%)`;
          ctx.beginPath();
          ctx.arc(cellX + cellW / 2, cellY + cellH / 2, Math.max(1, luma * cellH * 0.45), 0, Math.PI * 2);
          ctx.fill();
        } else if (style === "Duotone" || style === "Gradient Map" || style === "Prism") {
          const t = luma;
          const r2 = Math.round(255 * t);
          const b2 = Math.round(255 * (1 - t));
          ctx.fillStyle = `rgb(${r2},0,${b2})`;
          ctx.fillRect(cellX, cellY, cellW, cellH);
        } else if (style === "Blueprint" || style === "Schematic") {
          ctx.fillStyle = `rgba(30,80,200,${luma * 0.9})`;
          ctx.fillRect(cellX, cellY, cellW, cellH);
          if (luma > 0.5) {
            ctx.strokeStyle = "rgba(100,160,255,0.6)";
            ctx.lineWidth = 0.5;
            ctx.strokeRect(cellX, cellY, cellW, cellH);
          }
        } else if (style === "Thermal") {
          const h = (1 - luma) * 240;
          ctx.fillStyle = `hsl(${h},100%,50%)`;
          ctx.fillRect(cellX, cellY, cellW, cellH);
        } else if (style === "RGB Split" || style === "Aberration" || style === "Anaglyph 3D") {
          ctx.fillStyle = `rgba(255,0,0,${luma * 0.8})`;
          ctx.fillRect(cellX - 2, cellY, cellW, cellH);
          ctx.fillStyle = `rgba(0,0,255,${luma * 0.8})`;
          ctx.fillRect(cellX + 2, cellY, cellW, cellH);
        } else {
          // All other styles — solid rect scaled by luma
          ctx.fillStyle = fill;
          const gap  = cellW * 0.08;
          const size = cellW * (0.25 + luma * 0.72);
          ctx.fillRect(cellX + gap, cellY + gap,
            ["Blocks","Pixel","LED Matrix","Glass Pixel"].includes(style) ? cellW - gap : size,
            ["Blocks","Pixel","LED Matrix","Glass Pixel"].includes(style) ? cellH - gap : size
          );
          if (["Voxel","LEGO","Crystallize","Emboss"].includes(style)) {
            ctx.fillStyle = "rgba(255,255,255,.18)";
            ctx.fillRect(cellX + gap, cellY + gap, Math.max(1, size * 0.16), Math.max(1, size * 0.16));
            if (style === "LEGO" && luma > 0.48) {
              ctx.beginPath();
              ctx.arc(cellX + cellW / 2, cellY + cellH * 0.29, Math.max(1, cellH * 0.11), 0, Math.PI * 2);
              ctx.fill();
            }
          }
          if (["Mosaic","Hex Mosaic","Vitrine"].includes(style)) {
            ctx.save();
            ctx.translate(cellX + cellW / 2, cellY + cellH / 2);
            ctx.rotate((x + y) % 2 ? Math.PI / 4 : 0);
            ctx.fillRect(-size / 2, -size / 2, size, size);
            ctx.restore();
          }
          if (["Glitch","Digital Distortion","Datamosh"].includes(style) && (x * 7 + y * 11) % 37 === 0) {
            ctx.fillStyle = "#ff5d7a";
            ctx.fillRect(cellX - cellW, cellY, cellW * 2, cellH);
          }
        }
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.shadowBlur = 0;
  if (effects.scanlines) {
    ctx.fillStyle = "rgba(0,0,0,.22)";
    for (let y = 0; y < height; y += 5) ctx.fillRect(0, y, width, 1);
  }
  if (effects.glitch) {
    ctx.fillStyle = "rgba(255,55,120,.16)";
    for (let y = 19; y < height; y += 83) {
      const shift = studio.postEffects.glitch ? Math.sin(y * 2 + time * 0.02) * 16 : 0;
      ctx.fillRect(shift, y, width, 3);
    }
  }
  if (effects.vignette) {
    const vignette = ctx.createRadialGradient(width / 2, height / 2, height * 0.2, width / 2, height / 2, width * 0.68);
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(1, "rgba(0,0,0,.68)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  }
  if (studio.postEffects.crtCurvature) {
    const edge = ctx.createRadialGradient(width / 2, height / 2, height * 0.38, width / 2, height / 2, height * 0.9);
    edge.addColorStop(0, "rgba(0,0,0,0)");
    edge.addColorStop(1, "rgba(0,0,0,.72)");
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, width, height);
  }
  if (studio.postEffects.halftone || options.dotGrid) {
    const spacing = studio.postEffects.halftone ? 7 : 12;
    ctx.fillStyle = studio.postEffects.halftone ? "rgba(0,0,0,.28)" : "rgba(125, 211, 252, .2)";
    for (let y = 6; y < height; y += spacing) {
      for (let x = 6; x < width; x += spacing) ctx.fillRect(x, y, 1.5, 1.5);
    }
  }
  if (studio.postEffects.bloom || studio.postEffects.characterBloom || options.glow > 0) {
    const bloomLayer = document.createElement("canvas");
    bloomLayer.width = width;
    bloomLayer.height = height;
    bloomLayer.getContext("2d")?.drawImage(canvas, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = studio.postEffects.bloom || studio.postEffects.characterBloom ? 0.16 : 0.08;
    ctx.filter = `blur(${studio.postEffects.bloom ? 7 : 3}px)`;
    ctx.drawImage(bloomLayer, 0, 0);
    ctx.restore();
  }
  if (studio.postEffects.chromatic || studio.postEffects.rgbSplit || studio.postEffects.characterChromatic) {
    const offset = studio.postEffects.rgbSplit ? 4 : 2;
    const colorLayer = document.createElement("canvas");
    colorLayer.width = width;
    colorLayer.height = height;
    colorLayer.getContext("2d")?.drawImage(canvas, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.22;
    ctx.drawImage(colorLayer, -offset, 0);
    ctx.drawImage(colorLayer, offset, 0);
    ctx.restore();
  }
  if (studio.postEffects.blur || studio.postEffects.diffuse || studio.blurType !== "Off") {
    const amount = Math.max(studio.blurAmount / 20, studio.postEffects.blur ? 1.5 : studio.postEffects.diffuse ? 1 : 0.5);
    const snapshot = document.createElement("canvas");
    snapshot.width = width;
    snapshot.height = height;
    snapshot.getContext("2d")?.drawImage(canvas, 0, 0);
    ctx.save();
    ctx.clearRect(0, 0, width, height);
    ctx.filter = `blur(${amount}px)`;
    ctx.drawImage(snapshot, 0, 0);
    if (studio.blurType === "Motion") {
      ctx.globalAlpha = 0.35;
      ctx.drawImage(snapshot, amount * 3, 0);
    }
    if (studio.blurType === "Zoom") {
      ctx.globalAlpha = 0.3;
      ctx.drawImage(snapshot, -amount, -amount, width + amount * 2, height + amount * 2);
    }
    ctx.restore();
  }
  if (studio.lightsEnabled) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const light of studio.lights) {
      const x = light.x * width;
      const y = light.y * height;
      const radius = Math.max(12, light.radius * 5);
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, `${light.color}${Math.round(light.intensity * 0.6).toString(16).padStart(2, "0")}`);
      gradient.addColorStop(1, `${light.color}00`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
  }
  if (studio.depthEnabled && studio.fog > 0) {
    const fog = ctx.createLinearGradient(0, height * (1 - studio.falloff / 100), 0, height);
    fog.addColorStop(0, "rgba(130,190,220,0)");
    fog.addColorStop(1, `rgba(130,190,220,${studio.fog / 100 * 0.55})`);
    ctx.fillStyle = fog;
    ctx.fillRect(0, 0, width, height);
  }
  if (studio.postEffects.filmGrain || studio.postEffects.noise || studio.postEffects.filmDust) {
    const grain = ctx.getImageData(0, 0, width, height);
    const amount = studio.postEffects.filmGrain ? 22 : 14;
    for (let i = 0; i < grain.data.length; i += 4) {
      const noise = (Math.random() - 0.5) * amount;
      grain.data[i] = Math.max(0, Math.min(255, grain.data[i] + noise));
      grain.data[i + 1] = Math.max(0, Math.min(255, grain.data[i + 1] + noise));
      grain.data[i + 2] = Math.max(0, Math.min(255, grain.data[i + 2] + noise));
    }
    if (studio.postEffects.filmDust) {
      for (let speck = 0; speck < 240; speck += 1) {
        const at = (Math.floor(Math.random() * height) * width + Math.floor(Math.random() * width)) * 4;
        grain.data[at] = grain.data[at + 1] = grain.data[at + 2] = 255;
      }
    }
    ctx.putImageData(grain, 0, 0);
  }
  if (options.dotGrid) {
    ctx.fillStyle = "rgba(125, 211, 252, .2)";
    for (let y = 6; y < height; y += 12) for (let x = 6; x < width; x += 12) ctx.fillRect(x, y, 1, 1);
  }
  if ((options.animate || studio.animationEnabled) && options.flicker) {
    ctx.fillStyle = `rgba(0, 0, 0, ${0.04 + Math.random() * 0.12})`;
    ctx.fillRect(0, 0, width, height);
  }
  if (studio.postEffects.pixelate) {
    const tiny = document.createElement("canvas");
    tiny.width = Math.max(24, Math.round(width / 8));
    tiny.height = Math.max(15, Math.round(height / 8));
    tiny.getContext("2d")?.drawImage(canvas, 0, 0, tiny.width, tiny.height);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(tiny, 0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
  }
  if (studio.postEffects.threshold || studio.postEffects.sharpen || studio.postEffects.reduceNoise || studio.postEffects.levels || studio.postEffects.curves) {
    const pixelsOut = ctx.getImageData(0, 0, width, height);
    const step = studio.postEffects.reduceNoise ? 12 : 4;
    for (let i = 0; i < pixelsOut.data.length; i += 4) {
      const luma = pixelsOut.data[i] * 0.2126 + pixelsOut.data[i + 1] * 0.7152 + pixelsOut.data[i + 2] * 0.0722;
      if (studio.postEffects.threshold) {
        const value = luma > 128 ? 255 : 0;
        pixelsOut.data[i] = pixelsOut.data[i + 1] = pixelsOut.data[i + 2] = value;
      } else if (studio.postEffects.sharpen) {
        const value = Math.max(0, Math.min(255, (luma - 128) * 1.35 + 128));
        pixelsOut.data[i] = pixelsOut.data[i + 1] = pixelsOut.data[i + 2] = value;
      } else if (studio.postEffects.reduceNoise) {
        pixelsOut.data[i] = Math.round(pixelsOut.data[i] / step) * step;
        pixelsOut.data[i + 1] = Math.round(pixelsOut.data[i + 1] / step) * step;
        pixelsOut.data[i + 2] = Math.round(pixelsOut.data[i + 2] / step) * step;
      } else if (studio.postEffects.levels) {
        for (let channel = 0; channel < 3; channel += 1) pixelsOut.data[i + channel] = Math.max(0, Math.min(255, (pixelsOut.data[i + channel] - 24) * 1.22));
      } else if (studio.postEffects.curves) {
        for (let channel = 0; channel < 3; channel += 1) {
          const value = pixelsOut.data[i + channel] / 255;
          pixelsOut.data[i + channel] = Math.round(Math.pow(value, 0.8) * 255);
        }
      }
    }
    ctx.putImageData(pixelsOut, 0, 0);
  }
  if (studio.postEffects.ascii) {
    const asciiPixels = ctx.getImageData(0, 0, width, height).data;
    const asciiCanvas = document.createElement("canvas");
    asciiCanvas.width = width;
    asciiCanvas.height = height;
    const asciiCtx = asciiCanvas.getContext("2d");
    if (asciiCtx) {
      const asciiColumns = 100;
      const asciiRows = 62;
      const asciiCellW = width / asciiColumns;
      const asciiCellH = height / asciiRows;
      asciiCtx.font = `${asciiCellH}px ui-monospace, monospace`;
      asciiCtx.textAlign = "center";
      asciiCtx.textBaseline = "middle";
      asciiCtx.globalAlpha = 0.7;
      for (let y = 0; y < asciiRows; y += 1) for (let x = 0; x < asciiColumns; x += 1) {
        const index = (Math.floor(y * asciiCellH) * width + Math.floor(x * asciiCellW)) * 4;
        const luma = (asciiPixels[index] * 0.2126 + asciiPixels[index + 1] * 0.7152 + asciiPixels[index + 2] * 0.0722) / 255;
        const char = RAMP[Math.round(luma * (RAMP.length - 1))];
        if (char !== " ") {
          asciiCtx.fillStyle = `rgb(${asciiPixels[index]},${asciiPixels[index + 1]},${asciiPixels[index + 2]})`;
          asciiCtx.fillText(char, x * asciiCellW + asciiCellW / 2, y * asciiCellH + asciiCellH / 2);
        }
      }
      ctx.drawImage(asciiCanvas, 0, 0);
    }
  }
  if (studio.postEffects.fragment || studio.postEffects.pinch || studio.postEffects.spherize || studio.postEffects.twirl || studio.postEffects.zigZag || studio.postEffects.ripple || studio.postEffects.polar || studio.postEffects.shear || studio.postEffects.crtCurvature) {
    const original = document.createElement("canvas");
    original.width = width;
    original.height = height;
    original.getContext("2d")?.drawImage(canvas, 0, 0);
    const warped = ctx.getImageData(0, 0, width, height);
    const sourcePixels = original.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, width, height).data;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const nx = (x - width / 2) / (width / 2);
        const ny = (y - height / 2) / (height / 2);
        const radius = Math.sqrt(nx * nx + ny * ny);
        let sx = x;
        let sy = y;
        if (studio.postEffects.crtCurvature) {
          const factor = 1 + radius * radius * 0.06;
          sx = nx * factor * width / 2 + width / 2;
          sy = ny * factor * height / 2 + height / 2;
        } else if (studio.postEffects.twirl && radius < 0.9) {
          const angle = (1 - radius / 0.9) * 1.3;
          sx = Math.cos(angle) * nx * width / 2 - Math.sin(angle) * ny * height / 2 + width / 2;
          sy = Math.sin(angle) * nx * width / 2 + Math.cos(angle) * ny * height / 2 + height / 2;
        } else if (studio.postEffects.ripple) {
          sy += Math.sin(radius * 28 - time * 0.02) * 8;
        } else if (studio.postEffects.shear) {
          sx += ny * 35;
        } else if (studio.postEffects.zigZag) {
          sx += Math.sin(y * 0.07) * 22;
        } else if (studio.postEffects.polar) {
          sx = (Math.atan2(ny, nx) / (Math.PI * 2) + 0.5) * width;
          sy = radius * height / 1.4;
        } else if (studio.postEffects.pinch || studio.postEffects.spherize) {
          const factor = studio.postEffects.pinch ? 1 + radius * 0.25 : 1 - radius * 0.18;
          sx = nx * factor * width / 2 + width / 2;
          sy = ny * factor * height / 2 + height / 2;
        } else if (studio.postEffects.fragment && ((x + y) % 97 < 3)) {
          sx += 18;
        }
        const src = (Math.max(0, Math.min(height - 1, Math.round(sy))) * width + Math.max(0, Math.min(width - 1, Math.round(sx)))) * 4;
        const dest = (y * width + x) * 4;
        warped.data[dest] = sourcePixels[src];
        warped.data[dest + 1] = sourcePixels[src + 1];
        warped.data[dest + 2] = sourcePixels[src + 2];
        warped.data[dest + 3] = sourcePixels[src + 3];
      }
    }
    ctx.putImageData(warped, 0, 0);
  }
  if (studio.maskEnabled && maskCanvas) {
    ctx.save();
    if (studio.invertMask) {
      const inverted = document.createElement("canvas");
      inverted.width = width;
      inverted.height = height;
      const invertedCtx = inverted.getContext("2d");
      if (invertedCtx) {
        invertedCtx.fillStyle = "#fff";
        invertedCtx.fillRect(0, 0, width, height);
        invertedCtx.globalCompositeOperation = "destination-out";
        invertedCtx.drawImage(maskCanvas, 0, 0, width, height);
        ctx.globalCompositeOperation = "destination-in";
        ctx.drawImage(inverted, 0, 0);
      }
    } else {
      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(maskCanvas, 0, 0, width, height);
    }
    ctx.restore();
    if (studio.maskOverlay) {
      ctx.save();
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = "rgba(255,48,84,.34)";
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
    if (maskPointer.active) {
      ctx.beginPath();
      ctx.arc(maskPointer.x * width, maskPointer.y * height, studio.maskBrushSize / 2, 0, Math.PI * 2);
      ctx.strokeStyle = "#ff5570";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.shadowBlur = 0;
}

function Header({ studio = false, flow = false }: { studio?: boolean; flow?: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className={menuOpen ? "topbar menu-open" : "topbar"}>
      <Link to="/" className="brand" aria-label="Glyph Lab home">
        <span>glyph<span className="brand-light">lab</span></span>
      </Link>
      <nav className={menuOpen ? "top-links open" : "top-links"}>
        <Link to="/app" className={studio ? "top-link active" : "top-link"}>Studio</Link>
        <Link to="/flow" className={flow ? "top-link active" : "top-link"}>Flow</Link>
        <Link to="/recipes" className="top-link">Looks</Link>
        <Link to="/community" className="top-link">Gallery</Link>
        <a href="/#how-it-works" className="top-link">How it works</a>
      </nav>
      <div className="top-actions">
        <Link to="/app" className="top-cta">Open studio <ArrowRight size={14} /></Link>
        <button className="icon-button mobile-menu" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><Menu size={18} /></button>
      </div>
    </header>
  );
}

function HomePage() {
  const navigate = useNavigate();
  return (
    <div className="marketing">
      <Header />
      <main>
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow"><span className="status-dot" /> A little more character in every picture</div>
            <h1 className="hero-title">
              <span className="sr-only">Make images speak in pixels.</span>
              <div className="hero-tech-line">
                <TechText
                  text="Make images"
                  fontFamily="Inter, ui-sans-serif, system-ui, sans-serif"
                  fontSize={92}
                  fontWeight={500}
                  letterSpacing={-0.06}
                  color="#edece7"
                  accentColor="#38bdf8"
                  align="left"
                  reveal="letter"
                  dashLength={5}
                  dashGap={3}
                  strokeWidth={1.5}
                  specks={12}
                  intro="assemble"
                  introDuration={1.6}
                  sweep
                  clickKick
                  draggable
                  bounce={0.45}
                  guides={false}
                  labels={false}
                />
              </div>
              <div className="hero-tech-line">
                <TechText
                  text="speak in pixels."
                  fontFamily="Inter, ui-sans-serif, system-ui, sans-serif"
                  fontSize={92}
                  fontWeight={500}
                  letterSpacing={-0.06}
                  color="#edece7"
                  accentColor="#38bdf8"
                  align="left"
                  reveal="letter"
                  dashLength={5}
                  dashGap={3}
                  strokeWidth={1.5}
                  specks={12}
                  intro="assemble"
                  introDuration={2.1}
                  sweep
                  clickKick
                  draggable
                  bounce={0.45}
                  guides={false}
                  labels={false}
                />
              </div>
            </h1>
            <p className="hero-description">
              Turn a photo or a clip into living type, patterns, and playful pixel art. Make it yours, right in your browser.
            </p>
            <div className="hero-actions">
              <button className="button-primary" onClick={() => navigate("/app")}>Make something <ArrowRight size={16} /></button>
              <a className="quiet-link" href="#how-it-works"><Play size={14} /> See how it works</a>
            </div>
            <div className="hero-note"><span className="mini-lock">✳</span> Your media stays on your device <span className="dot-separator">·</span> No account needed</div>
          </div>
          <div className="hero-art-wrap">
            <div className="art-frame">
              <div className="art-topline"><span>LIVE PREVIEW / 01</span><span className="art-live"><i /> LOCAL RENDER</span></div>
              <pre className="hero-ascii" aria-label="Colorful ASCII art preview">{`             .,,;:;;::.
++=-  .:-=+*##@@@@@@@##*+=:.
*#*+=*#@@@@@@@@@@@@@@@@@@@@#=
##*#@@@@@@@@@@@@@@@@@@@@@@@#=.
*@@@@@@@@@@@@@@@@@@@@@@@@@@*:.
*@@@@@@@@@@@@@@@@@@@@@@@@@@%+=-
+*####@@@@@@@@@@@@@@@@@@@@@@#*+=
..-=*#@@@@@@@@@@@@@@@@@@@@@#*-:.
    :=+*##@@@@@@@@@@@@@@##*+=:.
       .::-=+**####**+=-::.
              :==:.`}</pre>
              <div className="art-caption"><span>AFTER HOURS</span><span>ASCII · PHOSPHOR GREEN</span></div>
            </div>
            <div className="floating-chip chip-one"><span className="chip-pip" /> 12 LIVE STYLES</div>
            <div className="floating-chip chip-two"><Sparkles size={14} /> your photo, reimagined</div>
          </div>
        </section>

        <section className="trust-line"><span>MADE FOR CURIOUS EYES</span><span>POSTERS</span><span>PLAYLIST COVERS</span><span>PROFILE ART</span><span>JUST FOR FUN</span></section>

        <section className="feature-section" id="how-it-works">
          <div className="section-heading">
            <span className="eyebrow">THE SMALL STUDIO</span>
            <h2>One image. A whole new <em>language.</em></h2>
            <p>Pick a texture, nudge a few controls, and watch the image change as you do.</p>
          </div>
          <div className="feature-grid">
            <article className="feature-card"><span className="feature-number">01</span><div className="feature-icon"><ImagePlus size={19} /></div><h3>Bring your own</h3><p>Drop in a photo or video. The editor works locally, so your source never needs to leave your browser.</p></article>
            <article className="feature-card"><span className="feature-number">02</span><div className="feature-icon"><WandSparkles size={19} /></div><h3>Find your texture</h3><p>Try expressive character, print, pixel, mosaic, and geometric treatments with live previews.</p></article>
            <article className="feature-card"><span className="feature-number">03</span><div className="feature-icon"><ArrowDownToLine size={19} /></div><h3>Keep the good one</h3><p>Adjust the color and finish, then save an image or copy a text version to your clipboard.</p></article>
          </div>
        </section>

        <section className="looks-band">
          <div><span className="eyebrow">A FEW PLACES TO START</span><h2>Pick a mood, then make it <em>yours.</em></h2></div>
          <Link to="/recipes" className="quiet-link">Browse the looks <ArrowRight size={14} /></Link>
          <div className="look-swatches">
            {RECIPES.slice(0, 4).map((recipe, index) => (
              <button key={recipe.name} className={`look-swatch swatch-${index}`} onClick={() => navigate(`/app?style=${recipe.style}&color=${encodeURIComponent(recipe.color)}`)}>
                <span className="swatch-art">{index === 0 ? "@#%+=:." : index === 1 ? "▦ ░ ▒ ▓" : index === 2 ? "▉ ▉ ▉" : "◇ ◇ ◇"}</span>
                <span className="swatch-name">{recipe.name}</span>
                <span className="swatch-note">{recipe.style} treatment</span>
              </button>
            ))}
          </div>
        </section>
        <section className="bottom-cta" style={{ display: "none" }}>
          <div><span className="eyebrow">YOUR NEXT HAPPY ACCIDENT</span><h2>Go make a little <em>noise.</em></h2></div>
          <button className="button-primary" onClick={() => navigate("/app")}>Open the studio <ArrowRight size={16} /></button>
        </section>
      </main>
      <Footer onOpenStudio={() => navigate("/app")} />
    </div>
  );
}

function StudioPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskPointerRef = useRef<MaskPointer>({ active: false, x: 0.5, y: 0.5 });
  const maskStartRef = useRef<MaskPointer | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const warpPointerRef = useRef<WarpPointer>({ active: false, x: 0.5, y: 0.5 });
  const draggingLightRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textFileInputRef = useRef<HTMLInputElement>(null);
  const styleSearchRef = useRef<HTMLInputElement>(null);
  const [style, setStyle] = useState<StyleName>("ASCII");
  const [tab, setTab] = useState<StudioTab>("Realtime");
  const [activeTool, setActiveTool] = useState<StudioTool>("Characters");
  const [sidebarTab, setSidebarTab] = useState<"Styles" | "Text">("Styles");
  const [category, setCategory] = useState("All");
  const [panel, setPanel] = useState<Panel>(null);
  const [styleSearch, setStyleSearch] = useState("");
  const [promptText, setPromptText] = useState("");
  const [documentText, setDocumentText] = useState('Type here.\nSwitch "Use my text as the image" on the right and these words become the picture.\n\nGLYPH LAB');
  const [findText, setFindText] = useState("");
  const [useTextAsImage, setUseTextAsImage] = useState(false);
  const [color, setColor] = useState("#b8ff65");
  const [density, setDensity] = useState(55);
  const [contrast, setContrast] = useState(58);
  const [saturation, setSaturation] = useState(92);
  const [renderOptions, setRenderOptions] = useState<RenderOptions>(DEFAULT_RENDER_OPTIONS);
  const [studioEffects, setStudioEffects] = useState<StudioEffects>(DEFAULT_STUDIO_EFFECTS);
  const [customCharacters, setCustomCharacters] = useState("");
  const [selectedLight, setSelectedLight] = useState(0);
  const [maskRevision, setMaskRevision] = useState(0);
  const [pointerActive, setPointerActive] = useState(false);
  const [sourceUrl, setSourceUrl] = useState(DEFAULT_IMAGE_URL);
  const [sourceReady, setSourceReady] = useState(false);
  const [isVideo, setIsVideo] = useState(false);
  const [fileName, setFileName] = useState(DEFAULT_IMAGE_NAME);
  const [exportScale, setExportScale] = useState("1× · 960 × 600");
  const [notice, setNotice] = useState("");
  const textCanvas = useMemo(() => useTextAsImage ? makeTextCanvas(documentText) : null, [documentText, useTextAsImage]);
  const textStats = useMemo(() => {
    const letters = (documentText.match(/[a-z]/gi) || []).length;
    const vowels = (documentText.match(/[aeiou]/gi) || []).length;
    return {
      characters: documentText.length,
      words: documentText.trim() ? documentText.trim().split(/\s+/).length : 0,
      lines: documentText.split("\n").length,
      vowels,
      consonants: letters - vowels,
      bytes: new Blob([documentText]).size,
      matches: findText ? documentText.split(findText).length - 1 : 0,
    };
  }, [documentText, findText]);

  const saveTextDocument = () => {
    downloadBlob(new Blob([documentText], { type: "text/plain;charset=utf-8" }), "glyphlab-document.txt");
    setNotice("Text document saved.");
  };

  const updateRenderOptions = (updates: Partial<RenderOptions>) => {
    setRenderOptions((current) => ({ ...current, ...updates }));
  };
  const updateStudioEffects = (updates: Partial<StudioEffects>) => {
    setStudioEffects((current) => ({ ...current, ...updates }));
  };
  const updateLight = (index: number, updates: Partial<StudioEffects["lights"][number]>) => {
    updateStudioEffects({ lights: studioEffects.lights.map((light, lightIndex) => lightIndex === index ? { ...light, ...updates } : light) });
  };
  const studioPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const point = { active: true, x: Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)), y: Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height)) };
    if (activeTool === "Mask" && studioEffects.maskEnabled) {
      if (!maskCanvasRef.current) {
        maskCanvasRef.current = document.createElement("canvas");
        maskCanvasRef.current.width = 960;
        maskCanvasRef.current.height = 600;
      }
      maskStartRef.current = point;
      maskPointerRef.current = point;
      if (studioEffects.maskTool === "Freehand") {
        const context = maskCanvasRef.current.getContext("2d");
        if (context) {
          context.beginPath();
          context.moveTo(point.x * 960, point.y * 600);
          context.lineCap = "round";
          context.lineJoin = "round";
          context.strokeStyle = "#fff";
          context.lineWidth = studioEffects.maskBrushSize;
          context.lineTo(point.x * 960 + 0.1, point.y * 600 + 0.1);
          context.stroke();
        }
      }
      setPointerActive(true);
    } else {
      warpPointerRef.current = point;
      setPointerActive(true);
    }
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const studioPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const point = { active: true, x: Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)), y: Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height)) };
    if (activeTool === "Mask" && studioEffects.maskEnabled && maskStartRef.current) {
      const context = maskCanvasRef.current?.getContext("2d");
      if (context && studioEffects.maskTool === "Freehand") {
        context.beginPath();
        context.moveTo(maskPointerRef.current.x * 960, maskPointerRef.current.y * 600);
        context.lineTo(point.x * 960, point.y * 600);
        context.lineCap = "round";
        context.lineJoin = "round";
        context.strokeStyle = "#fff";
        context.lineWidth = studioEffects.maskBrushSize;
        context.stroke();
      }
      maskPointerRef.current = point;
    } else if (warpPointerRef.current.active) {
      warpPointerRef.current = point;
    } else {
      return;
    }
  };
  const studioPointerUp = () => {
    if (activeTool === "Mask" && studioEffects.maskEnabled && maskStartRef.current) {
      const context = maskCanvasRef.current?.getContext("2d");
      const start = maskStartRef.current;
      const end = maskPointerRef.current;
      if (context && studioEffects.maskTool !== "Freehand") {
        context.fillStyle = "#fff";
        if (studioEffects.maskTool === "Rectangle") {
          context.fillRect(start.x * 960, start.y * 600, (end.x - start.x) * 960, (end.y - start.y) * 600);
        } else {
          context.beginPath();
          context.ellipse(
            (start.x + end.x) * 480,
            (start.y + end.y) * 300,
            Math.abs(end.x - start.x) * 480,
            Math.abs(end.y - start.y) * 300,
            0, 0, Math.PI * 2,
          );
          context.fill();
        }
      }
      maskStartRef.current = null;
      maskPointerRef.current = { ...maskPointerRef.current, active: false };
      setMaskRevision((revision) => revision + 1);
    } else {
      warpPointerRef.current = { ...warpPointerRef.current, active: false };
    }
    setPointerActive(false);
  };

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const urlStyle = params.get("style");
    const urlColor = params.get("color");
    if (STYLES.some((item) => item.name === urlStyle)) setStyle(urlStyle as StyleName);
    if (urlColor && /^#[\da-f]{6}$/i.test(urlColor)) setColor(urlColor);
  }, [location.search]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let frame = 0;
    let lastFrame = 0;
    const shouldAnimate = renderOptions.animate || studioEffects.animationEnabled || studioEffects.depthEnabled || pointerActive || maskPointerRef.current.active || (!useTextAsImage && isVideo && sourceReady && Boolean(sourceUrl));
    const draw = (time = performance.now()) => {
      if (shouldAnimate && time - lastFrame < 1000 / 24) {
        frame = requestAnimationFrame(draw);
        return;
      }
      lastFrame = time;
      let source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | null = null;
      if (useTextAsImage && textCanvas) {
        source = textCanvas;
      } else if (sourceUrl && sourceReady && isVideo && videoRef.current?.readyState && videoRef.current.readyState >= 2) {
        source = videoRef.current;
      } else if (sourceUrl && sourceReady && !isVideo && imageRef.current?.complete && imageRef.current.naturalWidth > 0) {
        source = imageRef.current;
      }
      renderArtwork(canvas, source, style, color, density, contrast, saturation, {
        scanlines: studioEffects.postEffects.scanLines,
        vignette: studioEffects.postEffects.vignette,
        glitch: studioEffects.postEffects.glitch,
      }, renderOptions, time, warpPointerRef.current, studioEffects, maskCanvasRef.current, maskPointerRef.current, customCharacters);
      if (shouldAnimate) frame = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(frame); };
  }, [sourceUrl, sourceReady, isVideo, style, color, density, contrast, saturation, renderOptions, studioEffects, customCharacters, maskRevision, useTextAsImage, textCanvas, pointerActive]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 2600);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(() => () => {
    if (sourceUrl.startsWith("blob:")) URL.revokeObjectURL(sourceUrl);
  }, [sourceUrl]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPanel(null);
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        saveTextDocument();
      }
      if (event.key === "/" && !["INPUT", "TEXTAREA"].includes((event.target as HTMLElement).tagName)) {
        event.preventDefault();
        styleSearchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [documentText]);

  const selectStyle = (nextStyle: StyleName) => {
    setStyle(nextStyle);
    setTab("Realtime");
  };

  const loadFile = useCallback((file: File) => {
    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
      setNotice("Choose an image or video file.");
      return;
    }
    if (sourceUrl.startsWith("blob:")) URL.revokeObjectURL(sourceUrl);
    setSourceUrl(URL.createObjectURL(file));
    setSourceReady(false);
    setIsVideo(file.type.startsWith("video/"));
    setFileName(file.name);
    setUseTextAsImage(false);
    setPanel(null);
  }, [sourceUrl]);

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const file = Array.from(event.clipboardData?.files ?? []).find((item) => item.type.startsWith("image/"));
      if (!file) return;
      event.preventDefault();
      loadFile(file);
    };
    const handleDragOver = (event: DragEvent) => event.preventDefault();
    const handleDrop = (event: DragEvent) => {
      event.preventDefault();
      const file = event.dataTransfer?.files[0];
      if (file) loadFile(file);
    };
    window.addEventListener("paste", handlePaste);
    window.addEventListener("dragover", handleDragOver);
    window.addEventListener("drop", handleDrop);
    return () => {
      window.removeEventListener("paste", handlePaste);
      window.removeEventListener("dragover", handleDragOver);
      window.removeEventListener("drop", handleDrop);
    };
  }, [loadFile]);

  const handleUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) loadFile(file);
    event.target.value = "";
  };

  const handleTextUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    void file.text().then((text) => {
      setDocumentText(text);
      setSidebarTab("Text");
      setNotice(`Opened ${file.name}.`);
    }).catch(() => {
      setNotice(`Could not read ${file.name}.`);
    });
  };

  const chooseRecipe = (recipe: typeof RECIPES[number]) => {
    setStyle(recipe.style);
    setColor(recipe.color);
    updateStudioEffects({ postEffects: { ...studioEffects.postEffects, scanLines: recipe.style === "Glitch", vignette: true, glitch: recipe.style === "Glitch" } });
    setPanel(null);
  };

  const generateLook = () => {
    const term = promptText.toLowerCase();
    const picked = term.includes("pixel") || term.includes("retro") ? "Pixel"
      : term.includes("dot") || term.includes("print") ? "Dither"
      : term.includes("glitch") || term.includes("signal") ? "Glitch"
      : term.includes("block") || term.includes("toy") ? "LEGO"
      : term.includes("line") || term.includes("wave") ? "Lines"
      : term.includes("mosaic") || term.includes("glass") ? "Mosaic"
      : "ASCII";
    setStyle(picked);
    if (term.includes("blue") || term.includes("ice")) setColor("#65c7ff");
    else if (term.includes("pink") || term.includes("neon")) setColor("#ed75c8");
    else if (term.includes("warm") || term.includes("sun")) setColor("#ffb84d");
    else setColor("#b8ff65");
    setTab("Realtime");
    setNotice("Look applied locally. Fine-tune it in the controls.");
  };

  const saveArtwork = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const multiplier = exportScale.startsWith("2") ? 2 : exportScale.startsWith("3") ? 3 : 1;
    const output = document.createElement("canvas");
    output.width = canvas.width * multiplier;
    output.height = canvas.height * multiplier;
    const ctx = output.getContext("2d");
    if (!ctx) {
      setNotice("Could not prepare the image for download.");
      return;
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(canvas, 0, 0, output.width, output.height);
    output.toBlob((blob) => {
      if (!blob) {
        setNotice("Could not create the image file.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `glyphlab-${style.toLowerCase()}.png`;
      document.body.appendChild(anchor);
      anchor.click();
      window.setTimeout(() => { anchor.remove(); URL.revokeObjectURL(url); }, 1000);
      setNotice("Your PNG is ready.");
      setPanel(null);
    }, "image/png");
  };

  const artworkToText = () => {
    const canvas = canvasRef.current;
    if (!canvas) return "";
    const width = 96;
    const height = 40;
    const temp = document.createElement("canvas");
    temp.width = width;
    temp.height = height;
    const tempCtx = temp.getContext("2d", { willReadFrequently: true });
    if (!tempCtx) return "";
    tempCtx.drawImage(canvas, 0, 0, width, height);
    const pixels = tempCtx.getImageData(0, 0, width, height).data;
    const characters = Array.from(CHARACTER_SETS[renderOptions.characterSet]);
    const output: string[] = [];
    for (let y = 0; y < height; y += 1) {
      let line = "";
      for (let x = 0; x < width; x += 1) {
        const at = (y * width + x) * 4;
        const luma = (pixels[at] * 0.2126 + pixels[at + 1] * 0.7152 + pixels[at + 2] * 0.0722) / 255;
        line += characters[Math.round(luma * (characters.length - 1))];
      }
      output.push(line);
    }
    return output.join("\n");
  };

  const copyArtwork = async () => {
    const output = artworkToText();
    if (!output) {
      setNotice("Could not read the artwork for text export.");
      return;
    }
    try {
      await navigator.clipboard.writeText(output);
      setNotice("ASCII text copied to clipboard.");
    } catch {
      setNotice("Clipboard access is unavailable in this browser.");
    }
  };

  const saveArtworkText = () => {
    const output = artworkToText();
    if (!output) {
      setNotice("Could not read the artwork for text export.");
      return;
    }
    downloadBlob(new Blob([output], { type: "text/plain;charset=utf-8" }), "glyphlab-art.txt");
    setNotice("Text artwork saved.");
  };

  const visibleStyles = STYLES.filter((item) =>
    (category === "All" || item.category === category) && item.name.toLowerCase().includes(styleSearch.toLowerCase()),
  );

  return (
    <div className="studio-page">
      <Header studio />
      <main className="studio-wrap">
        <div className="studio-heading">
          <div className="studio-title-block">
            <Link to="/" className="back-link"><ArrowLeft size={14} /> Home</Link>
            <h1>The little image studio</h1>
            <p>Choose a texture. Make some happy accidents.</p>
          </div>
          <div className="studio-tabs" role="tablist" aria-label="Studio mode">
            <button role="tab" aria-selected={tab === "Realtime"} className={tab === "Realtime" ? "selected" : ""} onClick={() => setTab("Realtime")}>Realtime</button>
            <button role="tab" aria-selected={tab === "Generative"} className={tab === "Generative" ? "selected" : ""} onClick={() => setTab("Generative")}>Prompt looks <Sparkles size={13} /></button>
          </div>
        </div>

        {tab === "Generative" && (
          <section className="prompt-bar">
            <div className="prompt-copy"><span className="prompt-icon"><Sparkles size={16} /></span><div><strong>Describe a look</strong><small>Creates a local style-and-color recipe from your words.</small></div></div>
            <input aria-label="Describe an art look" placeholder="e.g. warm retro pixels, neon blue glitch, ink on paper…" value={promptText} onChange={(event) => setPromptText(event.target.value)} onKeyDown={(event) => event.key === "Enter" && generateLook()} />
            <button className="button-primary small" onClick={generateLook}>Make a look <ArrowRight size={14} /></button>
          </section>
        )}

        <div className="editor-grid">
          <aside className="style-rail">
            <div className="panel-title"><span>{sidebarTab === "Styles" ? "01 / TEXTURE" : "01 / TEXT EDITOR"}</span><button className="tiny-action" onClick={() => sidebarTab === "Styles" ? (setCategory("All"), setStyleSearch("")) : setDocumentText("")} aria-label={sidebarTab === "Styles" ? "Reset style filters" : "Clear document"}><RotateCcw size={13} /></button></div>
            <div className="sidebar-tabs" role="tablist" aria-label="Source tools">
              <button role="tab" aria-selected={sidebarTab === "Styles"} className={sidebarTab === "Styles" ? "selected" : ""} onClick={() => setSidebarTab("Styles")}>Styles</button>
              <button role="tab" aria-selected={sidebarTab === "Text"} className={sidebarTab === "Text" ? "selected" : ""} onClick={() => setSidebarTab("Text")}><FileText size={12} /> Text</button>
            </div>
            {sidebarTab === "Styles" ? <>
              <label className="searchbox"><span>⌕</span><input ref={styleSearchRef} aria-label="Search styles" placeholder="Find a style…" value={styleSearch} onChange={(event) => setStyleSearch(event.target.value)} /><kbd>/</kbd></label>
              <div className="category-list" aria-label="Style categories">
                {CATEGORIES.map((item) => <button key={item} className={category === item ? "category active" : "category"} onClick={() => setCategory(item)}>{item}</button>)}
              </div>
              <div className="style-list" role="listbox" aria-label="Art styles">
                {visibleStyles.map((item) => (
                  <button role="option" aria-selected={style === item.name} key={item.name} className={style === item.name ? "style-item active" : "style-item"} onClick={() => selectStyle(item.name)}>
                    <span className="style-glyph">{item.glyph}</span><span>{item.name}</span>{style === item.name && <span className="style-check"><Check size={12} /></span>}
                  </button>
                ))}
                {visibleStyles.length === 0 && <p className="empty-note">No matching textures.</p>}
              </div>
            </> : <div className="document-editor">
              <textarea className="document-textarea" aria-label="Document text" spellCheck={false} value={documentText} onChange={(event) => setDocumentText(event.target.value)} />
              <div className="document-actions">
                <button className="text-button" onClick={() => textFileInputRef.current?.click()}><Upload size={12} /> Open</button>
                <button className="text-button" onClick={saveTextDocument}><Save size={12} /> Save</button>
                <button className="text-button" onClick={() => setDocumentText((text) => text.split(/\r?\n/).map((line) => line.replace(/[ \t]+/g, " ").trim()).join("\n"))}><Scissors size={12} /> Trim</button>
                <button className="text-button" onClick={() => setDocumentText((text) => text.toUpperCase())}>UPPERCASE</button>
              </div>
              <label className="document-find"><Search size={12} /><input aria-label="Find a word" placeholder="Find a word" value={findText} onChange={(event) => setFindText(event.target.value)} /><span>{textStats.matches} found</span></label>
              <div className="document-stats" aria-label="Document statistics">
                {[
                  ["Characters", textStats.characters],
                  ["Words", textStats.words],
                  ["Lines", textStats.lines],
                  ["Vowels", textStats.vowels],
                  ["Consonants", textStats.consonants],
                  ["Bytes", textStats.bytes],
                ].map(([label, value]) => <div key={label}><span>{label}</span><b>{value}</b></div>)}
              </div>
              <label className="text-source-toggle"><input type="checkbox" checked={useTextAsImage} onChange={(event) => setUseTextAsImage(event.target.checked)} /><span>Use my text as the image</span></label>
              <input ref={textFileInputRef} className="hidden-input" type="file" accept=".txt,.md,.js,.html,.css,.json,text/*" aria-label="Open a text document" onChange={handleTextUpload} />
            </div>}
            <div className="local-note"><span className="status-dot" /><span>Rendering happens on your device</span></div>
          </aside>

          <section className="preview-column">
            <div className="preview-toolbar">
              <div className="file-state"><span className="status-dot" /><span>{fileName || "SUNSET STUDY / SAMPLE"}</span></div>
              <div className="preview-actions">
                <button className="text-button" onClick={() => setPanel("library")}><Upload size={14} /> Replace</button>
                <button className="text-button" onClick={() => setPanel("recipes")}><Sparkles size={14} /> Looks</button>
              </div>
            </div>
            <div className="preview-frame">
              <canvas
                ref={canvasRef}
                className="art-canvas"
                aria-label={`${style} artwork preview`}
                onPointerDown={studioPointerDown}
                onPointerMove={studioPointerMove}
                onPointerUp={studioPointerUp}
                onPointerCancel={studioPointerUp}
              />
              {sourceUrl && isVideo && <video ref={videoRef} className="hidden-media" src={sourceUrl} muted loop autoPlay playsInline onLoadedData={() => { setSourceReady(true); setNotice("Video loaded. Preview is animating."); }} />}
              {sourceUrl && !isVideo && <img ref={imageRef} className="hidden-media" src={sourceUrl} alt="" onLoad={() => { setSourceReady(true); setNotice("Image loaded into the studio."); }} />}
              <div className="canvas-badge">{style.toUpperCase()} / LIVE</div>
              <button className="canvas-expand" aria-label="Open export options" onClick={() => setPanel("export")}><ArrowDownToLine size={15} /></button>
            </div>
            <div className="preview-footer"><span>PREVIEW · 960 × 600</span><span>Drag to bend · Drop or paste an image</span></div>
            <div className="action-dock">
              <button onClick={() => setPanel("library")}><Upload size={16} /><span>Upload</span></button>
              <button onClick={() => setPanel("recipes")}><FileImage size={16} /><span>Looks</span></button>
              <button onClick={() => { const next = STYLES[Math.floor(Math.random() * STYLES.length)]; selectStyle(next.name); setNotice(`A little inspiration: ${next.name}.`); }}><WandSparkles size={16} /><span>Surprise me</span></button>
              <span className="dock-divider" />
              <button className="dock-export" onClick={() => setPanel("export")}><ArrowDownToLine size={16} /><span>Export</span></button>
            </div>
          </section>

          <aside className="control-rail">
            <div className="studio-tool-tabs" role="tablist" aria-label="Image effect panels">
              {(Object.keys(STUDIO_TOOL_ICONS) as StudioTool[]).map((tool) => {
                const Icon = STUDIO_TOOL_ICONS[tool];
                return <button key={tool} role="tab" aria-selected={activeTool === tool} className={activeTool === tool ? "active" : ""} onClick={() => setActiveTool(tool)} aria-label={tool} title={tool}><Icon size={16} /><span>{tool}</span></button>;
              })}
            </div>
            <div className="studio-tool-panel">
              <div className="panel-title"><span>/ {activeTool.toUpperCase()}</span><select aria-label="Selected texture" value={style} onChange={(event) => selectStyle(event.target.value as StyleName)}>{STYLES.map((item) => <option key={item.name}>{item.name}</option>)}</select><button className="tiny-action" onClick={() => { setDensity(55); setContrast(58); setSaturation(92); setRenderOptions(DEFAULT_RENDER_OPTIONS); setStudioEffects(DEFAULT_STUDIO_EFFECTS); setCustomCharacters(""); }} aria-label="Reset adjustments"><RotateCcw size={13} /></button></div>

              {activeTool === "Characters" && <>
                <div className="control-section"><div className="control-heading"><span>Backdrop</span></div>
                  <label className="advanced-select"><span>Mode</span><select value={studioEffects.backdropMode} onChange={(event) => updateStudioEffects({ backdropMode: event.target.value as BackdropMode })}>{(["Characters", "Blurred Image", "Mixed", "Pixel Art", "Mosaic", "LEGO", "Cross", "Diamond"] as BackdropMode[]).map((mode) => <option key={mode}>{mode}</option>)}</select></label>
                  <SliderControl label="Softness" value={studioEffects.backdropSoftness} min={0} max={30} suffix="px" onChange={(value) => updateStudioEffects({ backdropSoftness: value })} />
                  <SliderControl label="Opacity" value={studioEffects.backdropOpacity} min={0} max={100} suffix="%" onChange={(value) => updateStudioEffects({ backdropOpacity: value })} />
                </div>
                <div className="control-section"><div className="control-heading"><span>Characters</span></div>
                  <label className="advanced-select"><span>Style</span><select value={style} onChange={(event) => selectStyle(event.target.value as StyleName)}>{STYLES.map((item) => <option key={item.name}>{item.name}</option>)}</select></label>
                  <SliderControl label="Font size" value={studioEffects.fontSize} min={5} max={24} onChange={(value) => updateStudioEffects({ fontSize: value })} />
                  <label className="advanced-select"><span>Character set</span><select value={renderOptions.characterSet} onChange={(event) => updateRenderOptions({ characterSet: event.target.value as CharacterSetName })}>{Object.keys(CHARACTER_SETS).map((name) => <option key={name}>{name}</option>)}</select></label>
                  <label className="advanced-select"><span>Chars</span><input aria-label="Custom characters" placeholder="#$8BOX+=:." value={customCharacters} onChange={(event) => setCustomCharacters(event.target.value)} /></label>
                  <label className="advanced-select"><span>Blend mode</span><select value={studioEffects.blendMode} onChange={(event) => updateStudioEffects({ blendMode: event.target.value as BlendMode })}>{(["Normal", "Multiply", "Screen", "Overlay", "Lighten", "Darken", "Difference"] as BlendMode[]).map((mode) => <option key={mode}>{mode}</option>)}</select></label>
                  <SliderControl label="Char opacity" value={studioEffects.charOpacity} min={0} max={100} suffix="%" onChange={(value) => updateStudioEffects({ charOpacity: value })} />
                  <div className="color-inline"><label htmlFor="ink-color">Ink color</label><input id="ink-color" type="color" value={color} onChange={(event) => setColor(event.target.value)} aria-label="Ink color" /></div>
                  <SliderControl label="Saturation" value={saturation} min={0} max={200} suffix="%" onChange={setSaturation} />
                </div>
                {([
                  ["invert", "Invert mapping", renderOptions.invert, (checked: boolean) => updateRenderOptions({ invert: checked })],
                  ["dotGrid", "Dot grid overlay", renderOptions.dotGrid, (checked: boolean) => updateRenderOptions({ dotGrid: checked })],
                  ["randomizeCharacters", "Randomize characters", studioEffects.randomizeCharacters, (checked: boolean) => updateStudioEffects({ randomizeCharacters: checked })],
                ] as const).map(([key, label, checked, onChange]) => <ToggleControl key={key} label={label} checked={checked} onChange={onChange} />)}
                <div className="control-section"><div className="control-heading"><span>Intensity</span></div>
                  <SliderControl label="Coverage" value={studioEffects.coverage} min={0} max={100} suffix="%" onChange={(value) => updateStudioEffects({ coverage: value })} />
                  <SliderControl label="Hide shadows" value={studioEffects.hideShadows} min={0} max={100} suffix="%" onChange={(value) => updateStudioEffects({ hideShadows: value })} />
                  <SliderControl label="Brightness" value={renderOptions.brightness} min={-50} max={50} onChange={(value) => updateRenderOptions({ brightness: value })} />
                  <SliderControl label="Contrast" value={contrast} min={0} max={100} onChange={setContrast} />
                </div>
                <div className="control-section"><div className="control-heading"><span>Blur</span></div>
                  <label className="advanced-select"><span>Type</span><select value={studioEffects.blurType} onChange={(event) => updateStudioEffects({ blurType: event.target.value as BlurMode })}>{(["Off", "Gaussian", "Motion", "Zoom"] as BlurMode[]).map((mode) => <option key={mode}>{mode}</option>)}</select></label>
                  {studioEffects.blurType !== "Off" && <SliderControl label="Amount" value={studioEffects.blurAmount} min={0} max={40} onChange={(value) => updateStudioEffects({ blurAmount: value })} />}
                </div>
                <details className="advanced-controls"><summary>More render controls</summary>
                  <label className="advanced-select"><span>Color mode</span><select value={renderOptions.colorMode} onChange={(event) => updateRenderOptions({ colorMode: event.target.value as ColorMode })}><option value="Style">Style based</option><option value="Ink">Single ink</option><option value="C64">C64 palette</option></select></label>
                  <label className="advanced-select"><span>Theme</span><select value={renderOptions.theme} onChange={(event) => updateRenderOptions({ theme: event.target.value as RenderTheme })}>{Object.keys(RENDER_THEMES).map((name) => <option key={name}>{name}</option>)}</select></label>
                  <SliderControl label="Texture density" value={density} min={10} max={90} suffix="%" onChange={setDensity} />
                  <SliderControl label="Pixel scale" value={renderOptions.pixelScale} min={2} max={10} onChange={(value) => updateRenderOptions({ pixelScale: value })} />
                  <SliderControl label="Warp" value={renderOptions.warp} min={0} max={12} onChange={(value) => updateRenderOptions({ warp: value })} />
                  <SliderControl label="Jitter" value={renderOptions.jitter} min={0} max={100} onChange={(value) => updateRenderOptions({ jitter: value })} />
                  <SliderControl label="Glow" value={renderOptions.glow} min={0} max={20} onChange={(value) => updateRenderOptions({ glow: value })} />
                </details>
              </>}

              {activeTool === "Depth" && <>
                <ToggleControl label="Depth effects" checked={studioEffects.depthEnabled} onChange={(checked) => updateStudioEffects({ depthEnabled: checked })} />
                <SliderControl label="Parallax" value={studioEffects.parallax} min={0} max={100} suffix="%" onChange={(value) => updateStudioEffects({ parallax: value })} />
                <SliderControl label="Speed" value={studioEffects.depthSpeed} min={0} max={100} suffix="%" onChange={(value) => updateStudioEffects({ depthSpeed: value })} />
                <SliderControl label="Fog" value={studioEffects.fog} min={0} max={100} suffix="%" onChange={(value) => updateStudioEffects({ fog: value })} />
                <SliderControl label="Falloff" value={studioEffects.falloff} min={0} max={100} suffix="%" onChange={(value) => updateStudioEffects({ falloff: value })} />
                <p className="tool-hint">Parallax shifts glyph layers with image brightness; fog fades in from the horizon.</p>
              </>}

              {activeTool === "Animation" && <>
                <ToggleControl label="Animated" checked={studioEffects.animationEnabled} onChange={(checked) => updateStudioEffects({ animationEnabled: checked })} />
                <label className="advanced-select"><span>Type</span><select value={studioEffects.animationType} onChange={(event) => updateStudioEffects({ animationType: event.target.value as StudioEffects["animationType"] })}><option>Signature</option><option>Loop</option><option>Ambient</option></select></label>
                <SliderControl label="Speed" value={studioEffects.animationSpeed} min={10} max={250} suffix="%" onChange={(value) => updateStudioEffects({ animationSpeed: value })} />
                <label className="advanced-select"><span>Style</span><select value={studioEffects.animationStyle} onChange={(event) => updateStudioEffects({ animationStyle: event.target.value as AnimationMode })}>{(["Wave", "Pulse", "Jitter", "Scan", "Glitch"] as AnimationMode[]).map((mode) => <option key={mode}>{mode}</option>)}</select></label>
                <SliderControl label="Intensity" value={studioEffects.animationIntensity} min={0} max={100} suffix="%" onChange={(value) => updateStudioEffects({ animationIntensity: value })} />
                <SliderControl label="Randomness" value={studioEffects.animationRandomness} min={0} max={100} suffix="%" onChange={(value) => updateStudioEffects({ animationRandomness: value })} />
                <ToggleControl label="Flicker" checked={renderOptions.flicker} onChange={(checked) => updateRenderOptions({ flicker: checked })} />
              </>}

              {activeTool === "Lights" && <>
                <ToggleControl label="Enable lights" checked={studioEffects.lightsEnabled} onChange={(checked) => updateStudioEffects({ lightsEnabled: checked })} />
                <div className="light-pad" aria-label="Light placement area" onClick={(event) => {
                  if (studioEffects.lights.length >= 4) { setNotice("You can add up to four lights."); return; }
                  const bounds = (event.currentTarget as HTMLDivElement).getBoundingClientRect();
                  const light = { ...DEFAULT_STUDIO_EFFECTS.lights[0], x: 0.5, y: 0.5 };
                  const nextLights = [...studioEffects.lights, light];
                  setStudioEffects((current) => ({ ...current, lights: nextLights.map((item, index) => index === nextLights.length - 1 ? { ...item, x: (event.clientX - bounds.left) / bounds.width, y: (event.clientY - bounds.top) / bounds.height } : item) }));
                  setSelectedLight(nextLights.length - 1);
                }}>
                  {studioEffects.lights.map((light, index) => <button key={index} className={selectedLight === index ? "light-point selected" : "light-point"} style={{ left: `${light.x * 100}%`, top: `${light.y * 100}%`, backgroundColor: light.color }} aria-label={`Move light ${index + 1}`} onClick={(event) => event.stopPropagation()} onPointerDown={(event) => { event.stopPropagation(); draggingLightRef.current = index; setSelectedLight(index); event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={(event) => {
                    if (draggingLightRef.current !== index) return;
                    const bounds = event.currentTarget.parentElement!.getBoundingClientRect();
                    updateLight(index, { x: Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)), y: Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height)) });
                  }} onPointerUp={() => { draggingLightRef.current = null; }} onPointerCancel={() => { draggingLightRef.current = null; }} />)}
                  <span className="light-pad-count">{studioEffects.lights.length}/4</span>
                </div>
                <p className="tool-hint">Tap to add a light. Drag dots to move. Click a dot to select it.</p>
                {studioEffects.lights[selectedLight] && <>
                  <div className="control-heading"><span>Light {selectedLight + 1} color</span><label className="custom-color"><span>+</span><input type="color" value={studioEffects.lights[selectedLight].color} onChange={(event) => updateLight(selectedLight, { color: event.target.value })} aria-label="Selected light color" /></label></div>
                  <SliderControl label="Radius" value={studioEffects.lights[selectedLight].radius} min={5} max={100} onChange={(value) => updateLight(selectedLight, { radius: value })} />
                  <SliderControl label="Intensity" value={studioEffects.lights[selectedLight].intensity} min={0} max={100} suffix="%" onChange={(value) => updateLight(selectedLight, { intensity: value })} />
                  {studioEffects.lights.length > 1 && <button className="copy-button full-button" onClick={() => { setStudioEffects((current) => ({ ...current, lights: current.lights.filter((_, index) => index !== selectedLight) })); setSelectedLight(0); }}>Remove light</button>}
                </>}
              </>}

              {activeTool === "Color" && <>
                <div className="color-presets">{Object.keys(COLOR_PRESETS).map((preset) => <button key={preset} className={studioEffects.colorPreset === preset ? "selected" : ""} onClick={() => updateStudioEffects({ colorPreset: preset })}>{preset}</button>)}</div>
                <label className="advanced-select"><span>Photo Filter</span><select value={studioEffects.photoFilter} onChange={(event) => updateStudioEffects({ photoFilter: event.target.value })}><option>None</option><option value="saturate(1.4) contrast(1.1)">Vivid</option><option value="sepia(.7)">Sepia</option><option value="hue-rotate(35deg)">Golden</option><option value="hue-rotate(190deg) saturate(.8)">Arctic</option><option value="grayscale(1)">Mono</option></select></label>
                <div className="color-inline"><label htmlFor="studio-tint">Tint</label><input id="studio-tint" type="color" value={studioEffects.tint} onChange={(event) => updateStudioEffects({ tint: event.target.value })} /></div>
                <SliderControl label="Tint opacity" value={studioEffects.tintOpacity} min={0} max={100} suffix="%" onChange={(value) => updateStudioEffects({ tintOpacity: value })} />
                <label className="advanced-select"><span>Blend</span><select value={studioEffects.colorBlend} onChange={(event) => updateStudioEffects({ colorBlend: event.target.value as BlendMode })}>{(["Multiply", "Normal", "Screen", "Overlay", "Lighten", "Darken", "Difference"] as BlendMode[]).map((mode) => <option key={mode}>{mode}</option>)}</select></label>
                <SliderControl label="Saturation" value={saturation} min={0} max={200} suffix="%" onChange={setSaturation} />
                <SliderControl label="Vibrance" value={studioEffects.vibrance} min={0} max={200} onChange={(value) => updateStudioEffects({ vibrance: value })} />
                <SliderControl label="Hue" value={studioEffects.hue} min={0} max={360} suffix="°" onChange={(value) => updateStudioEffects({ hue: value })} />
                <label className="advanced-select"><span>Gradient Map</span><select value={studioEffects.gradientMap} onChange={(event) => updateStudioEffects({ gradientMap: event.target.value })}><option>None</option><option>Heat Map</option><option>Ocean</option><option>Sunset</option><option>Monochrome</option></select></label>
                <SliderControl label="Grayscale" value={studioEffects.grayscale} min={0} max={100} suffix="%" onChange={(value) => updateStudioEffects({ grayscale: value })} />
                <ToggleControl label="Invert image" checked={studioEffects.invertImage} onChange={(checked) => updateStudioEffects({ invertImage: checked })} />
              </>}

              {activeTool === "Post FX" && <div className="post-effect-list">
                {Object.entries(POST_EFFECT_LABELS).map(([key, label]) => <ToggleControl key={key} label={label} checked={Boolean(studioEffects.postEffects[key])} onChange={(checked) => updateStudioEffects({ postEffects: { ...studioEffects.postEffects, [key]: checked } })} />)}
              </div>}

              {activeTool === "Mask" && <>
                <ToggleControl label="Enable mask" checked={studioEffects.maskEnabled} onChange={(checked) => updateStudioEffects({ maskEnabled: checked })} />
                <label className="advanced-select"><span>Tool</span><select value={studioEffects.maskTool} onChange={(event) => updateStudioEffects({ maskTool: event.target.value as MaskMode })}><option>Freehand</option><option>Rectangle</option><option>Ellipse</option></select></label>
                <SliderControl label="Brush size" value={studioEffects.maskBrushSize} min={5} max={120} onChange={(value) => updateStudioEffects({ maskBrushSize: value })} />
                <ToggleControl label="Show overlay" checked={studioEffects.maskOverlay} onChange={(checked) => updateStudioEffects({ maskOverlay: checked })} />
                <ToggleControl label="Invert mask" checked={studioEffects.invertMask} onChange={(checked) => updateStudioEffects({ invertMask: checked })} />
                <button className="copy-button full-button" onClick={() => { maskCanvasRef.current?.getContext("2d")?.clearRect(0, 0, 960, 600); setMaskRevision((revision) => revision + 1); }}>Clear mask</button>
                <p className="tool-hint">Paint on the canvas to reveal the selected area. Choose rectangle or ellipse for geometric masks.</p>
              </>}
            </div>
          </aside>
        </div>
        <input ref={fileInputRef} className="hidden-input" type="file" accept="image/*,video/*" aria-label="Upload an image or video file" onChange={handleUpload} />
      </main>

      {panel && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setPanel(null)}>
        <section className="studio-modal" role="dialog" aria-modal="true" aria-labelledby="modal-heading">
          <div className="modal-head"><div><span className="eyebrow">GLYPHLAB / STUDIO</span><h2 id="modal-heading">{panel === "library" ? "Bring in a picture" : panel === "recipes" ? "A few ready-made looks" : panel === "export" ? "Save your creation" : "A quick note"}</h2></div><button className="icon-button" aria-label="Close dialog" onClick={() => setPanel(null)}><X size={18} /></button></div>
          {panel === "library" && <div className="upload-drop">
            <div className="upload-mark"><ImagePlus size={25} /></div><h3>Drop it right here</h3><p>JPG, PNG, GIF, WEBP, MP4, or WEBM. Your files stay in this browser.</p><button className="button-primary" onClick={() => fileInputRef.current?.click()}>Browse files <ArrowRight size={15} /></button>
            <span className="upload-or">or use the included wallpaper</span>
            <button className="text-button" onClick={() => { setSourceUrl(DEFAULT_IMAGE_URL); setSourceReady(false); setFileName(DEFAULT_IMAGE_NAME); setIsVideo(false); setUseTextAsImage(false); setPanel(null); }}>Use default wallpaper</button>
          </div>}
          {panel === "recipes" && <div className="recipe-grid">{RECIPES.map((recipe, index) => <button className={`recipe-card recipe-${index}`} key={recipe.name} onClick={() => chooseRecipe(recipe)}><span className="recipe-art" style={{ color: recipe.color }}>{recipe.style === "ASCII" ? "@#%+=:." : recipe.style === "Dither" ? "░▒▓▒░" : recipe.style === "Pixel" ? "▉ ▉ ▉" : recipe.style === "Mosaic" ? "◇ ◆ ◇" : recipe.style === "LEGO" ? "▦ ▦ ▦" : "⌁ ╳ ⌁"}</span><span className="recipe-name">{recipe.name}</span><span className="recipe-note">{recipe.note}</span><span className="recipe-use">Use this look <ArrowRight size={12} /></span></button>)}</div>}
          {panel === "export" && <div className="export-body"><div className="export-preview"><canvas ref={(element) => { if (element && canvasRef.current) { element.width = 160; element.height = 100; element.getContext("2d")?.drawImage(canvasRef.current, 0, 0, 160, 100); } }} /></div><div className="export-details"><strong>PNG image</strong><span>Ready to save · {style} finish</span><label className="export-select-label">Image size<select value={exportScale} onChange={(event) => setExportScale(event.target.value)}><option>1× · 960 × 600</option><option>2× · 1920 × 1200</option><option>3× · 2880 × 1800</option></select><ChevronDown size={14} /></label><button className="button-primary full-button" onClick={saveArtwork}><ArrowDownToLine size={15} /> Download PNG</button><button className="copy-button" onClick={copyArtwork}><Copy size={14} /> Copy ASCII text</button><button className="copy-button" onClick={saveArtworkText}><FileText size={14} /> Save text file</button></div></div>}
          {panel === "help" && <div className="help-copy"><CircleHelp size={20} /><p>Pick a texture on the left and use the tool rail on the right for Characters, Depth, Animation, Lights, Color, Post FX, or Mask. Paint a mask directly on the preview; export your result as a PNG or text rendering. Media is processed locally in your browser.</p></div>}
        </section>
      </div>}
      {notice && <div role="status" className="toast-message"><Check size={15} />{notice}<button onClick={() => setNotice("")} aria-label="Dismiss notification"><X size={13} /></button></div>}
      <button className="help-fab" aria-label="Help" onClick={() => setPanel("help")}><CircleHelp size={17} /></button>
    </div>
  );
}

function FlowPage_Legacy() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [style, setStyle] = useState<StyleName>("ASCII");
  const [sourceMode, setSourceMode] = useState<"Image" | "Text">("Image");
  const [sourceText, setSourceText] = useState("GLYPHLAB\nMAKE IMAGES SPEAK IN PIXELS");
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceReady, setSourceReady] = useState(false);
  const [fileName, setFileName] = useState("");
  const [color, setColor] = useState("#38bdf8");
  const [density, setDensity] = useState(55);
  const [contrast, setContrast] = useState(58);
  const [effects, setEffects] = useState({ scanlines: false, vignette: true, glitch: false });
  const [renderOptions, setRenderOptions] = useState<RenderOptions>(DEFAULT_RENDER_OPTIONS);
  const [showFinishNode, setShowFinishNode] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [notice, setNotice] = useState("");
  const textCanvas = useMemo(() => sourceMode === "Text" ? makeTextCanvas(sourceText) : null, [sourceMode, sourceText]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let frame = 0;
    let lastFrame = 0;
    const draw = (time = performance.now()) => {
      if (renderOptions.animate && time - lastFrame < 1000 / 24) {
        frame = requestAnimationFrame(draw);
        return;
      }
      lastFrame = time;
      const source = sourceMode === "Text" && textCanvas
        ? textCanvas
        : sourceUrl && sourceReady && imageRef.current?.complete && imageRef.current.naturalWidth > 0
          ? imageRef.current
          : null;
      renderArtwork(canvas, source, style, color, density, contrast, 100, effects, renderOptions, time);
      if (renderOptions.animate) frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [sourceMode, textCanvas, sourceUrl, sourceReady, style, color, density, contrast, effects, renderOptions]);

  useEffect(() => () => {
    if (sourceUrl.startsWith("blob:")) URL.revokeObjectURL(sourceUrl);
  }, [sourceUrl]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 2600);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const loadImage = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setNotice("Choose an image file for the Flow source.");
      return;
    }
    setSourceUrl(URL.createObjectURL(file));
    setSourceReady(false);
    setFileName(file.name);
    setSourceMode("Image");
  };

  const handleUpload = (event: ChangeEvent<HTMLInputElement>) => {
    loadImage(event.target.files?.[0]);
    event.target.value = "";
  };

  const exportFlow = () => {
    const canvas = canvasRef.current;
    if (!canvas) {
      setNotice("The output is not ready yet.");
      return;
    }
    canvas.toBlob((blob) => {
      if (!blob) {
        setNotice("Could not prepare the Flow output.");
        return;
      }
      downloadBlob(blob, `glyphlab-flow-${style.toLowerCase()}.png`);
      setNotice("Flow output exported.");
    }, "image/png");
  };

  const updateOptions = (updates: Partial<RenderOptions>) => {
    setRenderOptions((current) => ({ ...current, ...updates }));
  };

  return (
    <div className="studio-page flow-page">
      <Header flow />
      <main className="flow-wrap">
        <div className="flow-heading">
          <div>
            <Link to="/app" className="back-link"><ArrowLeft size={14} /> Studio</Link>
            <h1>Flow workspace</h1>
            <p>Connect a source to a style, then shape the output.</p>
          </div>
          <div className="flow-state"><span className="status-dot" /> LOCAL WORKFLOW</div>
        </div>

        <section className="flow-workspace" aria-label="Connected image processing flow">
          <div className="flow-toolbar">
            <div className="flow-toolbar-label"><Workflow size={14} /><span>UNTITLED FLOW</span><i />{showFinishNode ? "4 nodes connected" : "3 nodes connected"}</div>
            <div className="flow-zoom">
              <button aria-label="Zoom out" onClick={() => setZoom((value) => Math.max(60, value - 10))}><ZoomOut size={14} /></button>
              <span>{zoom}%</span>
              <button aria-label="Zoom in" onClick={() => setZoom((value) => Math.min(130, value + 10))}><ZoomIn size={14} /></button>
              <button onClick={() => setZoom(showFinishNode ? 80 : 100)}>Fit content</button>
            </div>
          </div>
          <div className="flow-scroll">
            <div className={`flow-nodes ${showFinishNode ? "has-finish-node" : ""}`} style={{ transform: `scale(${zoom / 100})` }}>
              <article className="flow-node source-node" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); loadImage(event.dataTransfer.files[0]); }}>
                <div className="flow-node-header"><span className="flow-grip">⠿</span><strong>01 / SOURCE</strong><select aria-label="Source type" value={sourceMode} onChange={(event) => setSourceMode(event.target.value as "Image" | "Text")}><option>Image</option><option>Text</option></select></div>
                {sourceMode === "Image" ? <div className="flow-node-content">
                  {sourceUrl ? <img ref={imageRef} className="flow-source-image" src={sourceUrl} alt="Selected flow source" onLoad={() => setSourceReady(true)} onError={() => setNotice("Could not load the selected image.")} /> : <div className="flow-source-placeholder"><ImagePlus size={22} /><span>Drop an image or use the sample</span></div>}
                  <div className="flow-source-actions"><span title={fileName}>{fileName || "SUNSET STUDY / SAMPLE"}</span><button className="text-button" onClick={() => fileInputRef.current?.click()}><Upload size={12} /> Replace</button></div>
                </div> : <div className="flow-node-content"><textarea aria-label="Text source" value={sourceText} onChange={(event) => setSourceText(event.target.value)} /><span className="flow-source-note">Text is rendered locally as the source image.</span></div>}
                <input ref={fileInputRef} className="hidden-input" type="file" accept="image/*" aria-label="Choose a flow source image" onChange={handleUpload} />
              </article>
              <div className="flow-connector" aria-hidden="true"><span /></div>
              <article className="flow-node style-node">
                <div className="flow-node-header"><span className="flow-grip">⠿</span><strong>02 / STYLE</strong><span>LIVE</span></div>
                <div className="flow-node-content">
                  <label className="flow-field"><span>Texture</span><select value={style} onChange={(event) => setStyle(event.target.value as StyleName)}>{STYLES.map((item) => <option key={item.name}>{item.name}</option>)}</select></label>
                  <label className="flow-field"><span>Character set</span><select value={renderOptions.characterSet} onChange={(event) => updateOptions({ characterSet: event.target.value as CharacterSetName })}>{Object.keys(CHARACTER_SETS).map((name) => <option key={name}>{name}</option>)}</select></label>
                  <div className="flow-colors" aria-label="Ink color">
                    {["#38bdf8", "#f472b6", "#fbbf24", "#f8fafc", "#a3e635"].map((swatch) => <button key={swatch} className={color === swatch ? "selected" : ""} style={{ backgroundColor: swatch }} aria-label={`Set flow ink to ${swatch}`} onClick={() => setColor(swatch)} />)}
                  </div>
                  <SliderControl label="Density" value={density} min={10} max={90} suffix="%" onChange={setDensity} />
                  <SliderControl label="Contrast" value={contrast} min={10} max={100} onChange={setContrast} />
                  <label className="flow-field"><span>Color mode</span><select value={renderOptions.colorMode} onChange={(event) => updateOptions({ colorMode: event.target.value as ColorMode })}><option value="Style">Style based</option><option value="Ink">Single ink</option><option value="C64">C64 palette</option></select></label>
                </div>
              </article>
              {showFinishNode && <>
                <div className="flow-connector" aria-hidden="true"><span /></div>
                <article className="flow-node finish-node">
                  <div className="flow-node-header"><span className="flow-grip">⠿</span><strong>03 / FINISH</strong><button className="tiny-action" aria-label="Remove finish node" onClick={() => setShowFinishNode(false)}><X size={12} /></button></div>
                  <div className="flow-node-content">
                    {([
                      ["scanlines", "Scan lines"],
                      ["vignette", "Vignette"],
                      ["glitch", "Signal drift"],
                    ] as const).map(([key, label]) => <label className="toggle-row" key={key}><span>{label}</span><input type="checkbox" checked={effects[key]} onChange={(event) => setEffects((current) => ({ ...current, [key]: event.target.checked }))} /><span className="toggle-ui" /></label>)}
                    <label className="toggle-row"><span>Animate</span><input type="checkbox" checked={renderOptions.animate} onChange={(event) => updateOptions({ animate: event.target.checked })} /><span className="toggle-ui" /></label>
                    <label className="toggle-row"><span>Dot grid overlay</span><input type="checkbox" checked={renderOptions.dotGrid} onChange={(event) => updateOptions({ dotGrid: event.target.checked })} /><span className="toggle-ui" /></label>
                    <SliderControl label="Warp" value={renderOptions.warp} min={0} max={12} onChange={(value) => updateOptions({ warp: value })} />
                  </div>
                </article>
              </>}
              <div className="flow-connector" aria-hidden="true"><span /></div>
              <article className="flow-node output-node">
                <div className="flow-node-header"><span className="flow-grip">⠿</span><strong>{showFinishNode ? "04" : "03"} / OUTPUT</strong><span>960 × 600</span></div>
                <div className="flow-output"><canvas ref={canvasRef} aria-label={`${style} flow output preview`} /></div>
                <div className="flow-output-footer"><span>{style.toUpperCase()} · LIVE</span><button className="button-primary small" onClick={exportFlow}><ArrowDownToLine size={13} /> Export PNG</button></div>
              </article>
            </div>
          </div>
          <div className="flow-bottom-bar">
            <button onClick={() => setShowFinishNode((value) => !value)}><Plus size={13} />{showFinishNode ? "Remove node" : "Add finish node"}</button>
            <span>{showFinishNode ? "4 nodes" : "3 nodes"} · changes render locally</span>
          </div>
        </section>
      </main>
      {notice && <div role="status" className="toast-message"><Check size={15} />{notice}<button onClick={() => setNotice("")} aria-label="Dismiss notification"><X size={13} /></button></div>}
    </div>
  );
}

function ToggleControl({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <label className="toggle-row"><span>{label}</span><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} /><span className="toggle-ui" /></label>;
}

function SliderControl({ label, value, min, max, suffix = "", onChange }: { label: string; value: number; min: number; max: number; suffix?: string; onChange: (value: number) => void }) {
  return <div className="range-control"><div className="control-heading"><label>{label}</label><span className="hex-label">{value}{suffix}</span></div><input type="range" min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} aria-label={label} /></div>;
}

function RecipesPage() {
  const navigate = useNavigate();
  return <div className="marketing"><Header /><main className="directory-page"><Link to="/" className="back-link"><ArrowLeft size={14} /> Home</Link><span className="eyebrow">A STARTING POINT, NOT A RULEBOOK</span><h1>Little recipes for <em>big moods.</em></h1><p>Pick a treatment and open it in the studio. Your own photo will make it yours.</p><div className="directory-grid">{RECIPES.map((recipe, index) => <button key={recipe.name} className={`recipe-card recipe-${index}`} onClick={() => navigate(`/app?style=${recipe.style}&color=${encodeURIComponent(recipe.color)}`)}><span className="recipe-art" style={{ color: recipe.color }}>{recipe.style === "ASCII" ? "@#%+=:." : recipe.style === "Dither" ? "░▒▓▒░" : recipe.style === "Pixel" ? "▉ ▉ ▉" : recipe.style === "Mosaic" ? "◇ ◆ ◇" : recipe.style === "LEGO" ? "▦ ▦ ▦" : "⌁ ╳ ⌁"}</span><span className="recipe-name">{recipe.name}</span><span className="recipe-note">{recipe.note}</span><span className="recipe-use">Open in studio <ArrowRight size={12} /></span></button>)}</div></main><Footer /></div>;
}

function CommunityPage() {
  const navigate = useNavigate();
  const examples = [
    { title: "Terminal flora", style: "ASCII" as StyleName, color: "#b8ff65", glyphs: "@#%+=:." },
    { title: "Ink study", style: "Dither" as StyleName, color: "#f0d7b2", glyphs: "░▒▓▒░" },
    { title: "Arcade haze", style: "Pixel" as StyleName, color: "#ed75c8", glyphs: "▉ ▉ ▉" },
    { title: "Window garden", style: "Mosaic" as StyleName, color: "#65c7ff", glyphs: "◇ ◆ ◇" },
    { title: "Soft geometry", style: "Dots" as StyleName, color: "#ffb84d", glyphs: "⠿ · ⠿" },
    { title: "Lost signal", style: "Glitch" as StyleName, color: "#bba2ff", glyphs: "⌁ ╳ ⌁" },
  ];
  return <div className="marketing"><Header /><main className="directory-page"><Link to="/" className="back-link"><ArrowLeft size={14} /> Home</Link><span className="eyebrow">A GALLERY OF HAPPY ACCIDENTS</span><h1>Made of little <em>pixels.</em></h1><p>A handful of directions to try. Pick one to open its texture in the studio, then bring your own image.</p><div className="directory-grid">{examples.map((example) => <button key={example.title} className="recipe-card" onClick={() => navigate(`/app?style=${example.style}&color=${encodeURIComponent(example.color)}`)}><span className="recipe-art" style={{ color: example.color }}>{example.glyphs}</span><span className="recipe-name">{example.title}</span><span className="recipe-note">{example.style} texture · made in the browser</span><span className="recipe-use">Try this texture <ArrowRight size={12} /></span></button>)}</div></main><Footer /></div>;
}

function AppRoutes() {
  return <Routes><Route path="/" element={<HomePage />} /><Route path="/app" element={<StudioPage />} /><Route path="/flow" element={<FlowPageComponent />} /><Route path="/recipes" element={<RecipesPage />} /><Route path="/community" element={<CommunityPage />} /><Route path="*" element={<HomePage />} /></Routes>;
}

export default function App() {
  return <BrowserRouter><AppRoutes /></BrowserRouter>;
}
