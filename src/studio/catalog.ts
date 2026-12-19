import type {
  ColorBlendMode,
  DitherAlgorithm,
  DitherPalette,
  FlowGraphState,
  LibraryItem,
  PostFXId,
  PostFXParams,
  RecipePreset,
  RetroTrackState,
  StudioState,
  StyleCategoryId,
  StyleDefinition,
  TextOverlayLayer,
} from "./types";
import { aistudioAssets, videoAssets } from "virtual:aistudio-assets";


export const STYLE_CATEGORIES: { id: StyleCategoryId; label: string }[] = [
  { id: "ascii-text", label: "ASCII & TEXT" },
  { id: "pixel-blocks", label: "PIXEL & BLOCKS" },
  { id: "print-paper", label: "PRINT & PAPER" },
  { id: "geometric", label: "GEOMETRIC" },
  { id: "distort", label: "DISTORT" },
  { id: "blur-focus", label: "BLUR & FOCUS" },
  { id: "glitch-signal", label: "GLITCH & SIGNAL" },
  { id: "light-color", label: "LIGHT & COLOR" },
  { id: "glass", label: "GLASS" },
  { id: "material-texture", label: "MATERIAL & TEXTURE" },
];

export const STYLES_CATALOG: StyleDefinition[] = [
  // ASCII & Text (7)
  { id: "characters", name: "Characters", category: "ascii-text", categoryLabel: "ASCII & Text", engine: "characters", tags: ["ascii", "text", "mono", "type"], glyph: "@#", suggested: true, supportsDepth: true, supportsLights: true, defaults: { characterSetName: "Standard", customChars: "@#S08Xx+=-;:. " } },
  { id: "block-chars", name: "Block", category: "ascii-text", categoryLabel: "ASCII & Text", engine: "characters", tags: ["unicode", "shade", "block"], glyph: "█▓", supportsDepth: true, supportsLights: true, defaults: { characterSetName: "Blocks", customChars: "█▓▒░ " } },
  { id: "dots", name: "Dots", category: "ascii-text", categoryLabel: "ASCII & Text", engine: "characters", tags: ["dots", "circles", "halftone"], glyph: "●◑", supportsDepth: true, supportsLights: true, defaults: { characterSetName: "Dots", customChars: "●◕◑◔○∙· " } },
  { id: "mixed", name: "Mixed", category: "ascii-text", categoryLabel: "ASCII & Text", engine: "characters", tags: ["mixed", "hybrid", "blocks"], glyph: "▤#", supportsDepth: true, supportsLights: true, defaults: { characterSetName: "Quadrants", customChars: "█▛▙▟▜▚▞▘@#x+:. " } },
  { id: "braille", name: "Braille", category: "ascii-text", categoryLabel: "ASCII & Text", engine: "characters", tags: ["braille", "dots", "fine"], glyph: "⣿⣷", supportsDepth: true, supportsLights: true, defaults: { characterSetName: "Braille", customChars: "⣿⣷⣦⣤⣠⣄⡄⠆ " } },
  { id: "asciiStudio", name: "ASCII Studio", category: "ascii-text", categoryLabel: "ASCII & Text", engine: "asciiStudio", tags: ["studio", "pro", "crisp", "detailed"], glyph: "A+", suggested: true, supportsDepth: true, supportsLights: true, defaults: { fontSize: 10, contrast: 24, hideShadows: 36, characterSetName: "Classic ASCII", customChars: "@%#*+=-:. " } },
  { id: "keycap", name: "Keycap ASCII", category: "ascii-text", categoryLabel: "ASCII & Text", engine: "keycap", tags: ["keyboard", "keycap", "3d", "tactile"], glyph: "⌨", isNew: true, supportsDepth: true, supportsLights: true, defaults: { fontSize: 16, customChars: "@#S08Xx+=-;:. " } },

  // Pixel & Blocks (6)
  { id: "pixel", name: "Pixel Art", category: "pixel-blocks", categoryLabel: "Pixel & Blocks", engine: "pixel", tags: ["pixel", "retro", "8bit"], glyph: "▥", supportsDepth: false, supportsLights: true },
  { id: "mosaic", name: "Mosaic", category: "pixel-blocks", categoryLabel: "Pixel & Blocks", engine: "mosaic", tags: ["tile", "mosaic", "grid"], glyph: "◇", supportsDepth: false, supportsLights: true },
  { id: "lego", name: "LEGO", category: "pixel-blocks", categoryLabel: "Pixel & Blocks", engine: "lego", tags: ["bricks", "toy", "studs"], glyph: "▦", suggested: true, supportsDepth: false, supportsLights: true },
  { id: "3d", name: "Voxel", category: "pixel-blocks", categoryLabel: "Pixel & Blocks", engine: "voxel", tags: ["3d", "cube", "isometric"], glyph: "▧", supportsDepth: true, supportsLights: true },
  { id: "hex-mosaic", name: "Hex Mosaic", category: "pixel-blocks", categoryLabel: "Pixel & Blocks", engine: "mosaic", tags: ["hex", "honeycomb", "tile"], glyph: "⬡", supportsDepth: false, supportsLights: true },
  { id: "led-matrix", name: "LED Matrix", category: "pixel-blocks", categoryLabel: "Pixel & Blocks", engine: "pixel", tags: ["led", "screen", "glow"], glyph: "⠿", supportsDepth: false, supportsLights: true },

  // Print & Paper (18)
  { id: "dither", name: "Dither", category: "print-paper", categoryLabel: "Print & Paper", engine: "dither", tags: ["dither", "1bit", "retro", "print"], glyph: "▒", supportsDepth: false, supportsLights: true },
  { id: "retro-bayer", name: "Retro Bayer", category: "print-paper", categoryLabel: "Print & Paper", engine: "retroman", tags: ["retroman", "dither", "ordered", "bayer", "levels", "retro"], glyph: "▦", isNew: true, supportsDepth: false, supportsLights: true, defaults: { retroAlgorithm: "Bayer 8×8", contrast: 10 } },
  { id: "retro-floyd", name: "Retro Floyd–Steinberg", category: "print-paper", categoryLabel: "Print & Paper", engine: "retroman", tags: ["retroman", "dither", "error diffusion", "floyd", "steinberg", "levels"], glyph: "▒", isNew: true, supportsDepth: false, supportsLights: true, defaults: { retroAlgorithm: "Floyd–Steinberg", contrast: 10 } },
  { id: "retro-atkinson", name: "Retro Atkinson", category: "print-paper", categoryLabel: "Print & Paper", engine: "retroman", tags: ["retroman", "dither", "atkinson", "macintosh", "levels"], glyph: "░", isNew: true, supportsDepth: false, supportsLights: true, defaults: { retroAlgorithm: "Atkinson", contrast: 10 } },
  { id: "retro-halftone", name: "Retro Clustered Dot", category: "print-paper", categoryLabel: "Print & Paper", engine: "retroman", tags: ["retroman", "halftone", "clustered dot", "newspaper", "levels"], glyph: "◌", isNew: true, supportsDepth: false, supportsLights: true, defaults: { retroAlgorithm: "Clustered Dot", retroScale: 3, contrast: 10 } },
  { id: "stippling", name: "Stippling", category: "print-paper", categoryLabel: "Print & Paper", engine: "print", tags: ["stipple", "ink", "dots"], glyph: "·", supportsDepth: false, supportsLights: true },
  { id: "risograph", name: "Risograph", category: "print-paper", categoryLabel: "Print & Paper", engine: "print", tags: ["riso", "zine", "duotone"], glyph: "◈", supportsDepth: false, supportsLights: true },
  { id: "comic", name: "Comic", category: "print-paper", categoryLabel: "Print & Paper", engine: "print", tags: ["comic", "halftone", "ink"], glyph: "💥", supportsDepth: false, supportsLights: true },
  { id: "sketch", name: "Sketch", category: "print-paper", categoryLabel: "Print & Paper", engine: "print", tags: ["pencil", "drawing", "edges"], glyph: "✎", supportsDepth: false, supportsLights: true },
  { id: "engraving", name: "Engraving", category: "print-paper", categoryLabel: "Print & Paper", engine: "print", tags: ["etch", "banknote", "lines"], glyph: "≡", supportsDepth: false, supportsLights: true },
  { id: "warhol", name: "Warhol", category: "print-paper", categoryLabel: "Print & Paper", engine: "print", tags: ["popart", "poster", "screenprint"], glyph: "▣", supportsDepth: false, supportsLights: true },
  { id: "blueprint", name: "Blueprint", category: "print-paper", categoryLabel: "Print & Paper", engine: "print", tags: ["cyan", "technical", "draft"], glyph: "⊞", supportsDepth: false, supportsLights: true },
  { id: "halftone", name: "Halftone", category: "print-paper", categoryLabel: "Print & Paper", engine: "print", tags: ["dots", "newspaper", "screen"], glyph: "◌", supportsDepth: false, supportsLights: true },
  { id: "woodblock", name: "Woodblock", category: "print-paper", categoryLabel: "Print & Paper", engine: "print", tags: ["carved", "linocut", "ink"], glyph: "▤", supportsDepth: false, supportsLights: true },
  { id: "posterize", name: "Posterize", category: "print-paper", categoryLabel: "Print & Paper", engine: "print", tags: ["bands", "flat", "poster"], glyph: "◧", supportsDepth: false, supportsLights: true },
  { id: "mezzotint", name: "Mezzotint", category: "print-paper", categoryLabel: "Print & Paper", engine: "print", tags: ["grain", "etching", "dark"], glyph: "░", supportsDepth: false, supportsLights: true },
  { id: "pointillize", name: "Pointillize", category: "print-paper", categoryLabel: "Print & Paper", engine: "print", tags: ["paint", "dots", "impression"], glyph: "⁙", supportsDepth: false, supportsLights: true },
  { id: "crosshatch", name: "Crosshatch", category: "print-paper", categoryLabel: "Print & Paper", engine: "print", tags: ["pen", "hatch", "sketch"], glyph: "╳", supportsDepth: false, supportsLights: true },
  { id: "cmyk-drops", name: "CMYK Drops", category: "print-paper", categoryLabel: "Print & Paper", engine: "print", tags: ["cmyk", "offset", "print"], glyph: "◉", supportsDepth: false, supportsLights: true },
  { id: "cyanotype", name: "Cyanotype", category: "print-paper", categoryLabel: "Print & Paper", engine: "print", tags: ["retro", "mono", "prussian", "blue"], glyph: "◐", isNewThisWeek: true, supportsDepth: false, supportsLights: true },
  { id: "honeycomb-screen", name: "Honeycomb Screen", category: "print-paper", categoryLabel: "Print & Paper", engine: "print", tags: ["screen", "hex", "print"], glyph: "⬢", supportsDepth: false, supportsLights: true },
  { id: "crumpled-print", name: "Crumpled Print", category: "print-paper", categoryLabel: "Print & Paper", engine: "print", tags: ["paper", "fold", "texture"], glyph: "⌗", supportsDepth: false, supportsLights: true },

  // Geometric (15)
  { id: "cross", name: "Cross", category: "geometric", categoryLabel: "Geometric", engine: "geometric", tags: ["plus", "cross", "grid"], glyph: "+", supportsDepth: true, supportsLights: true },
  { id: "diamond", name: "Diamond", category: "geometric", categoryLabel: "Geometric", engine: "geometric", tags: ["rhombus", "facet", "grid"], glyph: "◆", supportsDepth: true, supportsLights: true },
  { id: "lines", name: "Lines", category: "geometric", categoryLabel: "Geometric", engine: "geometric", tags: ["scan", "wave", "stroke"], glyph: "≋", supportsDepth: true, supportsLights: true },
  { id: "diagonal", name: "Diagonal", category: "geometric", categoryLabel: "Geometric", engine: "geometric", tags: ["slash", "stripe", "angle"], glyph: "╱", supportsDepth: true, supportsLights: true },
  { id: "specimen", name: "Specimen", category: "geometric", categoryLabel: "Geometric", engine: "geometric", tags: ["grid", "index", "editorial"], glyph: "⌖", supportsDepth: false, supportsLights: true },
  { id: "low-poly", name: "Low Poly", category: "geometric", categoryLabel: "Geometric", engine: "geometric", tags: ["triangles", "mesh", "faceted"], glyph: "△", supportsDepth: true, supportsLights: true },
  { id: "droste", name: "Droste", category: "geometric", categoryLabel: "Geometric", engine: "geometric", tags: ["recursive", "spiral", "portal"], glyph: "回", supportsDepth: false, supportsLights: true },
  { id: "truchet", name: "Truchet", category: "geometric", categoryLabel: "Geometric", engine: "geometric", tags: ["tiles", "arcs", "maze"], glyph: "╭", supportsDepth: false, supportsLights: true },
  { id: "iso-extrude", name: "Iso Extrude", category: "geometric", categoryLabel: "Geometric", engine: "geometric", tags: ["isometric", "bars", "3d"], glyph: "▟", supportsDepth: true, supportsLights: true },
  { id: "flow-field", name: "Flow Field", category: "geometric", categoryLabel: "Geometric", engine: "geometric", tags: ["streams", "vector", "curves"], glyph: "〰", supportsDepth: false, supportsLights: true },
  { id: "lattice", name: "Lattice", category: "geometric", categoryLabel: "Geometric", engine: "geometric", tags: ["mesh", "grid", "wire"], glyph: "╬", supportsDepth: false, supportsLights: true },
  { id: "topography", name: "Topography", category: "geometric", categoryLabel: "Geometric", engine: "geometric", tags: ["contour", "elevation", "map"], glyph: "◎", supportsDepth: true, supportsLights: true },
  { id: "forms", name: "Forms", category: "geometric", categoryLabel: "Geometric", engine: "geometric", tags: ["bauhaus", "shapes", "blocks"], glyph: "◔", supportsDepth: false, supportsLights: true },
  { id: "schematic", name: "Schematic", category: "geometric", categoryLabel: "Geometric", engine: "geometric", tags: ["circuit", "cad", "blueprint"], glyph: "⊞", supportsDepth: false, supportsLights: true },
  { id: "neon-grid", name: "Neon Grid", category: "geometric", categoryLabel: "Geometric", engine: "geometric", tags: ["synthwave", "wireframe", "glow"], glyph: "⌗", suggested: true, supportsDepth: true, supportsLights: true },

  // Distort (8)
  { id: "smudge", name: "Smudge", category: "distort", categoryLabel: "Distort", engine: "distort", tags: ["smear", "drag", "liquid"], glyph: "〜" },
  { id: "pinch", name: "Pinch", category: "distort", categoryLabel: "Distort", engine: "distort", tags: ["lens", "warp", "inward"], glyph: "⇤" },
  { id: "spherize", name: "Spherize", category: "distort", categoryLabel: "Distort", engine: "distort", tags: ["fisheye", "globe", "bulge"], glyph: "◉" },
  { id: "twirl", name: "Twirl", category: "distort", categoryLabel: "Distort", engine: "distort", tags: ["swirl", "vortex", "spin"], glyph: "🌀" },
  { id: "zigzag", name: "ZigZag", category: "distort", categoryLabel: "Distort", engine: "distort", tags: ["wave", "jagged", "ripple"], glyph: "⚡" },
  { id: "ripple-distort", name: "Ripple", category: "distort", categoryLabel: "Distort", engine: "distort", tags: ["water", "rings", "oscillate"], glyph: "◎" },
  { id: "polar", name: "Polar", category: "distort", categoryLabel: "Distort", engine: "distort", tags: ["planet", "circle", "coordinates"], glyph: "◔" },
  { id: "shear", name: "Shear", category: "distort", categoryLabel: "Distort", engine: "distort", tags: ["skew", "slant", "tilt"], glyph: "▱" },

  // Blur & Focus (4)
  { id: "motion-blur", name: "Motion Blur", category: "blur-focus", categoryLabel: "Blur & Focus", engine: "blur", tags: ["speed", "streak", "pan"], glyph: "⇢" },
  { id: "tilt-shift", name: "Tilt-Shift", category: "blur-focus", categoryLabel: "Blur & Focus", engine: "blur", tags: ["miniature", "focus", "band"], glyph: "⊟" },
  { id: "gaussian-blur", name: "Gaussian Blur", category: "blur-focus", categoryLabel: "Blur & Focus", engine: "blur", tags: ["soft", "dreamy", "blur"], glyph: "◌" },
  { id: "radial-blur", name: "Radial Blur", category: "blur-focus", categoryLabel: "Blur & Focus", engine: "blur", tags: ["zoom", "spin", "focus"], glyph: "✳" },

  // Glitch & Signal (10)
  { id: "crt-screen", name: "CRT Screen", category: "glitch-signal", categoryLabel: "Glitch & Signal", engine: "glitch", tags: ["crt", "phosphor", "scanlines"], glyph: "📺", supportsLights: true },
  { id: "image-track", name: "Image Track", category: "glitch-signal", categoryLabel: "Glitch & Signal", engine: "track", tags: ["blob", "tracking", "boxes", "coordinates", "hud", "vfx", "imagetrack"], glyph: "⌖", isNew: true, supportsDepth: false, supportsLights: false },
  { id: "pixel-sort", name: "Pixel Sort", category: "glitch-signal", categoryLabel: "Glitch & Signal", engine: "glitch", tags: ["sort", "streaks", "melt"], glyph: "⫼" },
  { id: "forensics", name: "Forensics", category: "glitch-signal", categoryLabel: "Glitch & Signal", engine: "glitch", tags: ["edge", "analysis", "ela"], glyph: "⌖" },
  { id: "digital-distortion", name: "Digital Distortion", category: "glitch-signal", categoryLabel: "Glitch & Signal", engine: "glitch", tags: ["corrupt", "blocks", "tear"], glyph: "▓" },
  { id: "datamosh", name: "Datamosh", category: "glitch-signal", categoryLabel: "Glitch & Signal", engine: "glitch", tags: ["mosh", "smear", "codec"], glyph: "≋" },
  { id: "lofi", name: "Lofi", category: "glitch-signal", categoryLabel: "Glitch & Signal", engine: "glitch", tags: ["vhs", "tape", "warm"], glyph: "📼" },
  { id: "rgb-split", name: "RGB Split", category: "glitch-signal", categoryLabel: "Glitch & Signal", engine: "glitch", tags: ["chromatic", "channel", "shift"], glyph: "◫" },
  { id: "scanline", name: "Scanline", category: "glitch-signal", categoryLabel: "Glitch & Signal", engine: "glitch", tags: ["tv", "lines", "retro"], glyph: "☰" },
  { id: "thermal", name: "Thermal", category: "glitch-signal", categoryLabel: "Glitch & Signal", engine: "glitch", tags: ["heat", "infrared", "flir"], glyph: "🔥" },
  { id: "beacon", name: "Beacon", category: "glitch-signal", categoryLabel: "Glitch & Signal", engine: "glitch", tags: ["radar", "pulse", "signal"], glyph: "◈" },

  // Light & Color (11)
  { id: "disco", name: "Disco", category: "light-color", categoryLabel: "Light & Color", engine: "disco", tags: ["neon", "color", "party", "characters"], glyph: "✦", supportsLights: true, defaults: { uniformity: 80, fontSize: 11, blendMode: "Color Dodge" } },
  { id: "anaglyph-3d", name: "Anaglyph 3D", category: "light-color", categoryLabel: "Light & Color", engine: "lightColor", tags: ["3d", "red-cyan", "stereo"], glyph: "◫" },
  { id: "gradient-map", name: "Gradient Map", category: "light-color", categoryLabel: "Light & Color", engine: "lightColor", tags: ["palette", "tone", "color"], glyph: "▤" },
  { id: "prism", name: "Prism", category: "light-color", categoryLabel: "Light & Color", engine: "lightColor", tags: ["spectrum", "refract", "rainbow"], glyph: "△" },
  { id: "dreamdust", name: "Dreamdust", category: "light-color", categoryLabel: "Light & Color", engine: "lightColor", tags: ["sparkle", "bloom", "soft"], glyph: "✧" },
  { id: "light-wind", name: "Light Wind", category: "light-color", categoryLabel: "Light & Color", engine: "lightColor", tags: ["rays", "streak", "glow"], glyph: "≈" },
  { id: "kaleidoscope", name: "Kaleidoscope", category: "light-color", categoryLabel: "Light & Color", engine: "lightColor", tags: ["mirror", "symmetry", "mandala"], glyph: "❋" },
  { id: "warpbloom", name: "Warpbloom", category: "light-color", categoryLabel: "Light & Color", engine: "lightColor", tags: ["glow", "aura", "dream"], glyph: "✺" },
  { id: "duotone", name: "Duotone", category: "light-color", categoryLabel: "Light & Color", engine: "lightColor", tags: ["two-tone", "poster", "contrast"], glyph: "◐" },
  { id: "edge-glow", name: "Edge Glow", category: "light-color", categoryLabel: "Light & Color", engine: "lightColor", tags: ["neon", "outline", "sobel"], glyph: "⬚" },
  { id: "aberration", name: "Aberration", category: "light-color", categoryLabel: "Light & Color", engine: "lightColor", tags: ["lens", "fringe", "rgb"], glyph: "◎" },

  // Glass (16)
  { id: "frosted-glass", name: "Frosted Glass", category: "glass", categoryLabel: "Glass", engine: "glass", tags: ["frost", "matte", "diffusion"], glyph: "░" },
  { id: "tinted-glass", name: "Tinted Glass", category: "glass", categoryLabel: "Glass", engine: "glass", tags: ["stained", "tint", "pane"], glyph: "▓" },
  { id: "shatter", name: "Shatter", category: "glass", categoryLabel: "Glass", engine: "glass", tags: ["shards", "broken", "voronoi"], glyph: "⟁" },
  { id: "vitrine", name: "Vitrine", category: "glass", categoryLabel: "Glass", engine: "glass", tags: ["window", "reflection", "cabinet"], glyph: "▯" },
  { id: "glass-orb", name: "Glass Orb", category: "glass", categoryLabel: "Glass", engine: "glass", tags: ["sphere", "lens", "refract"], glyph: "●" },
  { id: "fluted-glass", name: "Fluted Glass", category: "glass", categoryLabel: "Glass", engine: "glass", tags: ["reeded", "vertical", "ribs"], glyph: "║" },
  { id: "cross-reeded", name: "Cross Reeded", category: "glass", categoryLabel: "Glass", engine: "glass", tags: ["grid", "ribbed", "lens"], glyph: "╬" },
  { id: "hammered", name: "Hammered", category: "glass", categoryLabel: "Glass", engine: "glass", tags: ["dimpled", "antique", "window"], glyph: "◌" },
  { id: "diamond-glass", name: "Diamond Glass", category: "glass", categoryLabel: "Glass", engine: "glass", tags: ["cut", "crystal", "diamond"], glyph: "◇" },
  { id: "hexagon-glass", name: "Hexagon", category: "glass", categoryLabel: "Glass", engine: "glass", tags: ["hex", "lens", "cells"], glyph: "⬡" },
  { id: "ripple-glass", name: "Ripple", category: "glass", categoryLabel: "Glass", engine: "glass", tags: ["water", "glass", "wave"], glyph: "≈" },
  { id: "ice-crackle", name: "Ice Crackle", category: "glass", categoryLabel: "Glass", engine: "glass", tags: ["frost", "cracks", "winter"], glyph: "❄" },
  { id: "chevron-prism", name: "Chevron Prism", category: "glass", categoryLabel: "Glass", engine: "glass", tags: ["zigzag", "prism", "refract"], glyph: "❯" },
  { id: "seedy-bubbles", name: "Seedy Bubbles", category: "glass", categoryLabel: "Glass", engine: "glass", tags: ["bubbles", "blown", "vintage"], glyph: "°" },
  { id: "glass-pixel", name: "Glass Pixel", category: "glass", categoryLabel: "Glass", engine: "glass", tags: ["tiles", "mosaic", "glass"], glyph: "▦" },
  { id: "jello", name: "Jello", category: "glass", categoryLabel: "Glass", engine: "glass", tags: ["wobble", "gel", "gloss"], glyph: "◠" },

  // Material & Texture (11)
  { id: "waves", name: "Waves", category: "material-texture", categoryLabel: "Material & Texture", engine: "material", tags: ["oscilloscope", "lines", "fluid"], glyph: "∿" },
  { id: "oil-paint", name: "Oil Paint", category: "material-texture", categoryLabel: "Material & Texture", engine: "material", tags: ["impasto", "brush", "canvas"], glyph: "🖌" },
  { id: "watercolor", name: "Watercolor", category: "material-texture", categoryLabel: "Material & Texture", engine: "material", tags: ["wash", "pigment", "paper"], glyph: "💧" },
  { id: "chrome", name: "Chrome", category: "material-texture", categoryLabel: "Material & Texture", engine: "material", tags: ["metal", "liquid", "specular"], glyph: "◑" },
  { id: "thin-film", name: "Thin-Film", category: "material-texture", categoryLabel: "Material & Texture", engine: "material", tags: ["iridescent", "soap", "oil"], glyph: "◈" },
  { id: "marble", name: "Marble", category: "material-texture", categoryLabel: "Material & Texture", engine: "material", tags: ["veins", "stone", "swirl"], glyph: "☁" },
  { id: "molten-metal", name: "Molten Metal", category: "material-texture", categoryLabel: "Material & Texture", engine: "material", tags: ["gold", "mercury", "lava"], glyph: "♨" },
  { id: "crystallize", name: "Crystallize", category: "material-texture", categoryLabel: "Material & Texture", engine: "material", tags: ["facets", "mineral", "voronoi"], glyph: "❖" },
  { id: "emboss", name: "Emboss", category: "material-texture", categoryLabel: "Material & Texture", engine: "material", tags: ["relief", "bas-relief", "bevel"], glyph: "▣" },
  { id: "petrol-sheen", name: "Petrol Sheen", category: "material-texture", categoryLabel: "Material & Texture", engine: "material", tags: ["oil", "rainbow", "dark"], glyph: "◐" },
  { id: "heat-tint", name: "Heat Tint", category: "material-texture", categoryLabel: "Material & Texture", engine: "material", tags: ["titanium", "anodized", "warm"], glyph: "◑" },
];

export const CHARACTER_SET_GROUPS: {
  label: string;
  sets: { name: string; chars: string }[];
}[] = [
  {
    label: "Classic",
    sets: [
      { name: "Standard", chars: "@#S08Xx+=-;:. " },
      { name: "Classic ASCII", chars: "@%#*+=-:. " },
      { name: "Ink", chars: "@&$%#?*+=:-. " },
      { name: "Minimal", chars: "█▄▀ " },
      { name: "Forensic", chars: "@#*+=-:. " },
    ],
  },
  {
    label: "Blocks",
    sets: [
      { name: "Blocks", chars: "█▓▒░ " },
      { name: "Bars", chars: "█▇▆▅▄▃▂▁ " },
      { name: "Quadrants", chars: "█▛▙▟▜▚▞▘ " },
      { name: "Braille", chars: "⣿⣷⣦⣤⣠⣄⡄⠆ " },
    ],
  },
  {
    label: "Coded",
    sets: [
      { name: "Numeric", chars: "8069453210 " },
      { name: "Binary", chars: "10 " },
      { name: "Hacker", chars: "@#10Xx*+=-:. " },
      { name: "Alpha", chars: "WMBHAXKOCVunxrjft/\\|()1{}[]?-_+~<>i!lI;:,\"^`'. " },
    ],
  },
  {
    label: "Glyphs",
    sets: [
      { name: "Dots", chars: "●◕◑◔○∙· " },
      { name: "Geometric", chars: "█◆◼▲▼◇△▽ " },
      { name: "Math", chars: "#ΣΔΨΩ×÷+=-· " },
      { name: "Katakana", chars: "ﾊﾐﾋﾂｳｼﾅﾓﾆｻﾜｵﾘｱﾎﾃﾏｹﾒｴｶｷﾑﾕﾗｾﾈｽﾀﾇﾍ " },
    ],
  },
];

export const ALL_CHARACTER_SETS: Record<string, string> = Object.fromEntries(
  CHARACTER_SET_GROUPS.flatMap((g) => g.sets.map((s) => [s.name, s.chars]))
);

export const PHOTO_FILTERS: { name: string; css: string; tint?: [number, number, number, number] }[] = [
  { name: "None", css: "" },
  { name: "Warming (85)", css: "sepia(.32) saturate(1.25)", tint: [236, 138, 0, 0.22] },
  { name: "Warming (81)", css: "sepia(.22) saturate(1.15)", tint: [235, 177, 19, 0.16] },
  { name: "Cooling (80)", css: "hue-rotate(190deg) saturate(.9)", tint: [0, 109, 255, 0.2] },
  { name: "Cooling (82)", css: "hue-rotate(175deg) saturate(.95)", tint: [0, 181, 255, 0.14] },
  { name: "Red", css: "", tint: [234, 26, 26, 0.24] },
  { name: "Orange", css: "", tint: [243, 132, 23, 0.24] },
  { name: "Yellow", css: "", tint: [249, 227, 28, 0.22] },
  { name: "Green", css: "", tint: [25, 201, 25, 0.22] },
  { name: "Cyan", css: "", tint: [29, 203, 234, 0.22] },
  { name: "Blue", css: "", tint: [29, 53, 234, 0.24] },
  { name: "Violet", css: "", tint: [155, 29, 234, 0.24] },
  { name: "Magenta", css: "", tint: [227, 24, 227, 0.24] },
  { name: "Sepia", css: "sepia(.85)", tint: [172, 122, 51, 0.22] },
  { name: "Deep Red", css: "contrast(1.12)", tint: [255, 0, 0, 0.34] },
  { name: "Deep Blue", css: "contrast(1.1)", tint: [0, 34, 255, 0.34] },
  { name: "Deep Emerald", css: "contrast(1.1)", tint: [0, 141, 0, 0.32] },
  { name: "Deep Yellow", css: "contrast(1.08)", tint: [255, 213, 0, 0.3] },
  { name: "Underwater", css: "saturate(1.2)", tint: [0, 194, 177, 0.32] },
];

export const COLOR_PRESET_PILLS = [
  "None",
  "B&W",
  "Sepia",
  "Warm",
  "Cool",
  "Vintage",
  "Fade",
  "Cyber",
] as const;

export const COLOR_TINT_SWATCHES = [
  "#FF0000", "#FF6B00", "#FFD600", "#00E676",
  "#00E5FF", "#2979FF", "#7C4DFF", "#FF2E93",
  "#FFFFFF", "#D4D4D8", "#71717A", "#18181B",
  "#FF9E80", "#80D8FF", "#B388FF", "#B9F6CA",
];

export const COLOR_BLEND_MODES: ColorBlendMode[] = [
  "Multiply", "Overlay", "Screen", "Color", "Hue",
  "Saturation", "Luminosity", "Soft Light", "Hard Light", "Color Burn", "Color Dodge",
];

export const GRADIENT_MAP_NAMES = [
  "None", "Mono", "Fire", "Ice", "Sepia", "Viridis", "Magma", "Sunset",
] as const;

export const DITHER_ALGORITHMS: DitherAlgorithm[] = [
  "Bayer 2×2", "Bayer 4×4", "Bayer 8×8", "Bayer 16×16",
  "Halftone (clustered dot)", "Radial", "Horizontal Lines", "Vertical Lines", "Diagonal Lines",
  "White Noise", "Blue Noise", "Floyd–Steinberg", "Atkinson", "Stucki", "Sierra Lite",
];

export const DITHER_PALETTES: DitherPalette[] = [
  "Mono 1-bit", "Grey 2-bit", "Grey 3-bit", "Game Boy",
  "CGA Palette 0", "CGA Palette 1", "Pico-8 (16)", "C64-ish (16)",
  "NES-ish (16)", "3-bit RGB (8)", "Cyberpunk", "Pastel",
  "Risograph", "Sepia", "Original colours (preserve)", "Custom palette…",
];

export const DITHER_PALETTE_COLORS: Record<string, [number, number, number][]> = {
  "Mono 1-bit": [[12, 12, 14], [245, 245, 245]],
  "Grey 2-bit": [[12, 12, 14], [90, 90, 96], [175, 175, 180], [245, 245, 245]],
  "Grey 3-bit": [[10, 10, 12], [45, 45, 48], [82, 82, 86], [118, 118, 122], [154, 154, 158], [190, 190, 194], [224, 224, 228], [250, 250, 252]],
  "Game Boy": [[15, 56, 15], [48, 98, 48], [139, 172, 15], [155, 188, 15]],
  "CGA Palette 0": [[0, 0, 0], [85, 255, 85], [255, 85, 85], [255, 255, 85]],
  "CGA Palette 1": [[0, 0, 0], [85, 255, 255], [255, 85, 255], [255, 255, 255]],
  "Pico-8 (16)": [
    [0, 0, 0], [29, 43, 83], [126, 37, 83], [0, 135, 81],
    [171, 82, 54], [95, 87, 79], [194, 195, 199], [255, 241, 232],
    [255, 0, 77], [255, 163, 0], [255, 236, 39], [0, 228, 54],
    [41, 173, 255], [131, 118, 156], [255, 119, 168], [255, 204, 170],
  ],
  "C64-ish (16)": [
    [0, 0, 0], [255, 255, 255], [136, 0, 0], [170, 255, 238],
    [204, 68, 204], [0, 204, 85], [0, 0, 170], [238, 238, 119],
    [221, 136, 85], [102, 68, 0], [255, 119, 119], [51, 51, 51],
    [119, 119, 119], [170, 255, 102], [0, 136, 255], [187, 187, 187],
  ],
  "NES-ish (16)": [
    [12, 12, 12], [252, 252, 252], [248, 56, 0], [252, 160, 68],
    [248, 184, 0], [0, 168, 0], [0, 232, 216], [0, 120, 248],
    [104, 68, 252], [216, 0, 204], [248, 120, 248], [168, 16, 0],
    [80, 48, 0], [0, 88, 0], [0, 0, 188], [124, 124, 124],
  ],
  "3-bit RGB (8)": [
    [0, 0, 0], [255, 0, 0], [0, 255, 0], [0, 0, 255],
    [255, 255, 0], [255, 0, 255], [0, 255, 255], [255, 255, 255],
  ],
  "Cyberpunk": [[11, 9, 26], [47, 19, 86], [255, 42, 133], [0, 240, 255], [255, 230, 109], [245, 247, 255]],
  "Pastel": [[44, 42, 56], [255, 179, 186], [255, 223, 186], [255, 255, 186], [186, 255, 201], [186, 225, 255]],
  "Risograph": [[20, 20, 32], [0, 120, 191], [255, 72, 176], [255, 232, 0], [246, 243, 235]],
  "Sepia": [[28, 18, 10], [88, 60, 36], [156, 114, 72], [218, 186, 138], [247, 234, 208]],
};

export const FONT_GROUPS: { label: string; fonts: string[] }[] = [
  {
    label: "Sans",
    fonts: [
      "Inter", "Poppins", "Montserrat", "Work Sans", "DM Sans", "Space Grotesk", "Archivo",
      "Manrope", "Plus Jakarta Sans", "Urbanist", "Outfit", "Nunito Sans", "Figtree", "Lexend",
      "Rubik", "Raleway", "Source Sans 3", "Noto Sans", "Open Sans", "Lato",
    ],
  },
  {
    label: "Display",
    fonts: [
      "Bebas Neue", "Anton", "Oswald", "Alfa Slab One", "Righteous", "Bungee",
      "Abril Fatface", "Archivo Black", "Black Ops One", "Bodoni Moda", "Cinzel",
      "League Gothic", "Lilita One", "Monoton", "Passion One", "Russo One",
      "Teko", "Titan One", "Ultra",
    ],
  },
  {
    label: "Serif",
    fonts: [
      "Playfair Display", "Instrument Serif", "DM Serif Display", "Libre Baskerville",
      "Cormorant Garamond", "Lora", "Merriweather", "Noto Serif", "PT Serif",
      "Source Serif 4", "Roboto Serif", "Bitter", "Crimson Pro", "Fraunces",
    ],
  },
  {
    label: "Mono",
    fonts: [
      "JetBrains Mono", "IBM Plex Mono", "Space Mono", "Courier Prime", "Roboto Mono",
      "Fira Code", "Inconsolata", "Ubuntu Mono", "Source Code Pro", "Anonymous Pro",
      "DM Mono", "Red Hat Mono", "Spline Sans Mono", "Victor Mono",
    ],
  },
  {
    label: "Hand",
    fonts: [
      "Caveat", "Permanent Marker", "Shadows Into Light", "Pacifico", "Kalam",
      "Patrick Hand", "Comic Neue", "Indie Flower", "Satisfy", "Kaushan Script",
      "Dancing Script", "Architects Daughter", "Gloria Hallelujah", "Rock Salt",
    ],
  },
];

export const POST_FX_LIST: { id: PostFXId; label: string; category: "Post FX" }[] = [
  { id: "vignette", label: "Vignette", category: "Post FX" },
  { id: "scanLines", label: "Scan Lines", category: "Post FX" },
  { id: "crtCurvature", label: "CRT Curvature", category: "Post FX" },
  { id: "chromatic", label: "Chromatic", category: "Post FX" },
  { id: "bloom", label: "Bloom", category: "Post FX" },
  { id: "characterBloom", label: "Character Bloom", category: "Post FX" },
  { id: "characterChromatic", label: "Character Chromatic", category: "Post FX" },
  { id: "filmGrain", label: "Film Grain", category: "Post FX" },
  { id: "glitch", label: "Glitch", category: "Post FX" },
  { id: "rgbSplit", label: "RGB Split", category: "Post FX" },
  { id: "pixelate", label: "Pixelate", category: "Post FX" },
  { id: "halftone", label: "Halftone", category: "Post FX" },
  { id: "filmDust", label: "Film Dust", category: "Post FX" },
  { id: "noise", label: "Noise", category: "Post FX" },
  { id: "sharpen", label: "Sharpen", category: "Post FX" },
  { id: "blur", label: "Blur", category: "Post FX" },
  { id: "levels", label: "Levels", category: "Post FX" },
  { id: "curves", label: "Curves", category: "Post FX" },
  { id: "ascii", label: "ASCII", category: "Post FX" },
  { id: "diffuse", label: "Diffuse", category: "Post FX" },
  { id: "threshold", label: "Threshold", category: "Post FX" },
  { id: "reduceNoise", label: "Reduce Noise", category: "Post FX" },
  { id: "pinch", label: "Pinch", category: "Post FX" },
  { id: "spherize", label: "Spherize", category: "Post FX" },
  { id: "twirl", label: "Twirl", category: "Post FX" },
  { id: "zigZag", label: "ZigZag", category: "Post FX" },
  { id: "ripple", label: "Ripple", category: "Post FX" },
  { id: "polar", label: "Polar", category: "Post FX" },
  { id: "shear", label: "Shear", category: "Post FX" },
  { id: "fragment", label: "Fragment", category: "Post FX" },
  { id: "objectTrack", label: "Object Track", category: "Post FX" },
  { id: "faceMapping", label: "Face Mapping", category: "Post FX" },
  { id: "splitRender", label: "Split Render", category: "Post FX" },
  { id: "segmentedBlur", label: "Segmented Blur", category: "Post FX" },
  { id: "datamosh", label: "Datamosh", category: "Post FX" },
  { id: "flashLight", label: "Flash Light", category: "Post FX" },
  { id: "receiptTicket", label: "Receipt / Ticket", category: "Post FX" },
  { id: "crt", label: "CRT", category: "Post FX" },
  { id: "oneBitDither", label: "1-Bit Dither", category: "Post FX" },
  { id: "pinkPhosphor", label: "Pink Phosphor", category: "Post FX" },
];

export const DEFAULT_POST_FX_ENABLED: Record<PostFXId, boolean> = {
  vignette: false, scanLines: false, crtCurvature: false, chromatic: false,
  bloom: false, characterBloom: false, characterChromatic: false, filmGrain: false,
  glitch: false, rgbSplit: false, pixelate: false, halftone: false,
  filmDust: false, noise: false, sharpen: false, blur: false,
  levels: false, curves: false, ascii: false, diffuse: false,
  threshold: false, reduceNoise: false, pinch: false, spherize: false,
  twirl: false, zigZag: false, ripple: false, polar: false, shear: false, fragment: false,
  objectTrack: false, faceMapping: false, splitRender: false, segmentedBlur: false,
  datamosh: false, flashLight: false, receiptTicket: false, crt: false,
  oneBitDither: false, pinkPhosphor: false,
};

export const DEFAULT_POST_FX_PARAMS: PostFXParams = {
  vignette: { positionX: 50, positionY: 50, amount: 50, size: 50, feather: 50, roundness: 50, shape: "Round", colour: "#000000" },
  scanLines: { intensity: 40, spacing: 3, thickness: 1, colour: "#000000" },
  crtCurvature: { curvature: 30 },
  chromatic: { centerX: 50, centerY: 50, offset: 3, angle: 0, radial: 0 },
  bloom: { spotlightX: 50, spotlightY: 50, spotlightRadius: 100, threshold: 60, intensity: 40, softness: 50, spread: 30, glow: 0, tint: "#FFFFFF", tintAmount: 0, vignette: 0, vignetteSoftness: 50 },
  characterBloom: { intensity: 60 },
  characterChromatic: { offset: 3 },
  filmGrain: { intensity: 30, colour: 0 },
  glitch: { intensity: 20, sliceSize: 20, rgbSplit: 0 },
  rgbSplit: { offset: 2 },
  pixelate: { size: 4 },
  halftone: { size: 4, shape: "Dots", colour: "From image" },
  filmDust: { density: 20 },
  noise: { amount: 40, size: 2, colour: 0 },
  sharpen: { amount: 40 },
  blur: { type: "Gaussian", amount: 35, focus: 50, near: 0, far: 60, angle: 0 },
  levels: { blackPoint: 15, midtone: 1.0, whitePoint: 240 },
  curves: { lift: 0, gamma: 1.15, gain: 1.05 },
  ascii: { density: 50, opacity: 75 },
  diffuse: { amount: 35 },
  threshold: { level: 50 },
  reduceNoise: { strength: 40 },
  pinch: { amount: 35 },
  spherize: { amount: 35 },
  twirl: { angle: 45 },
  zigZag: { amplitude: 25, frequency: 35 },
  ripple: { amplitude: 25, wavelength: 35 },
  polar: { amount: 100 },
  shear: { amount: 30 },
  fragment: { offset: 25 },
  objectTrack: {
    rangeMin: 55,
    rangeMax: 100,
    maxObjects: 18,
    boundSize: 100,
    connectionRate: 65,
    lineStyle: "Curved",
    showCoordinates: true,
    showTrails: true,
    color: "#FACC15",
    animationSpeed: 1,
  },
  faceMapping: { positionX: 50, positionY: 50, radius: 42, amount: 35, mesh: 50 },
  splitRender: { segments: 6, offset: 18, jitter: 20, direction: "Horizontal" },
  segmentedBlur: { segments: 6, amount: 30, focus: 50, direction: "Horizontal" },
  datamosh: { blockSize: 24, amount: 45, drift: 35 },
  flashLight: { positionX: 50, positionY: 50, radius: 45, intensity: 60, color: "#ffffff" },
  receiptTicket: { contrast: 35, texture: 20, ink: "#17130f", paper: "#f3ead7" },
  crt: { curvature: 25, scanlines: 45, glow: 35, tint: "#ff67d4" },
  oneBitDither: { threshold: 128, contrast: 35, invert: false },
  pinkPhosphor: { glow: 45, scanlines: 35, contrast: 30, tint: "#ff2e93" },
};

export const RETRO_TRACK_DEFAULTS: RetroTrackState = {
  retroAlgorithm: "Floyd–Steinberg",
  retroLevel: 4,
  retroScale: 3,
  retroColorDark: "#0b0b0f",
  retroColorLight: "#f2efe6",
  trackShowSource: true,
  trackRangeMin: 55,
  trackRangeMax: 100,
  trackInvert: false,
  trackShape: "Rectangle",
  trackRegionStyle: "Outline",
  trackFilterMode: "Count",
  trackBlobCount: 18,
  trackBlobSize: 10,
  trackBoundSize: 100,
  trackSameSize: false,
  trackStroke: 1.5,
  trackConnection: "Nearest",
  trackConnRate: 60,
  trackHub: false,
  trackLineStyle: "Curved",
  trackDashed: true,
  trackDashSize: 6,
  trackGapSize: 5,
  trackCrazy: 0,
  trackText: true,
  trackTextContent: "Position",
  trackTextPosition: "Above",
  trackFontSize: 12,
  trackSeparateColors: true,
  trackFrameColor: "#3b82f6",
  trackLineColor: "#ffffff",
  trackTextColor: "#facc15",
};

export const DEFAULT_STUDIO_STATE: StudioState = {
  ...RETRO_TRACK_DEFAULTS,
  styleId: "characters",
  backdropMode: "Blurred Image",
  backdropSoftness: 8,
  backdropOpacity: 100,
  fontSize: 11,
  characterSetName: "Standard",
  customChars: "@#S08Xx+=-;:. ",
  characterColorMode: "Original Palette",
  characterInk: "#ffffff",
  blendMode: "Normal",
  charOpacity: 100,
  invertMapping: false,
  dotGridOverlay: false,
  randomizeCharacters: false,
  uniformity: 80,
  ditherAlgorithm: "Floyd–Steinberg",
  ditherPalette: "Mono 1-bit",
  ditherChroma: "Standard",
  ditherPixelSize: 2,
  ditherStrength: 100,
  ditherContrast: 110,
  ditherThreshold: 50,
  customPaletteHex: "#0f0f14,#22d3ee,#f472b6,#f8fafc",
  cellSize: 11,
  tileShape: "Square",
  hSpacing: 100,
  vSpacing: 100,
  topShade: 1.35,
  lightSide: 1.0,
  darkSide: 0.55,
  outline: 0,
  flipLight: false,
  coverage: 100,
  hideShadows: 42,
  brightness: 0,
  contrast: 20,
  exposure: 0,
  highlights: 0,
  shadows: 0,
  whites: 0,
  blacks: 0,
  texture: 0,
  clarity: 0,
  dehaze: 0,
  blurType: "Off",
  blurAmount: 35,
  depthEnabled: false,
  depthParallax: 45,
  depthFog: 20,
  depthFalloff: 50,
  animationEnabled: false,
  animationType: "Signature",
  animationSpeed: 3,
  animationStyle: "Wave",
  animationIntensity: 60,
  animationRandomness: 50,
  lightsEnabled: false,
  lights: [],
  colorPreset: "None",
  photoFilter: "None",
  tint: "#FF0000",
  tintOpacity: 0,
  colorBlend: "Multiply",
  saturation: 100,
  vibrance: 0,
  hue: 0,
  gradientMap: "None",
  grayscale: 0,
  invertImage: false,
  blackAndWhite: false,
  bwMix: [0, 0, 0, 0, 0, 0, 0, 0],
  postFXEnabled: { ...DEFAULT_POST_FX_ENABLED },
  postFXParams: structuredClone(DEFAULT_POST_FX_PARAMS),
  maskEnabled: false,
  maskTool: "Freehand",
  maskBrushSize: 30,
  maskShowOverlay: false,
  maskInvert: false,
  textLayers: [],
  activeTextId: null,
  crop: { x: 0, y: 0, w: 1, h: 1, rotation: 0, straighten: 0, flipX: false, flipY: false, ratio: "Free" },
  styleIntensity: 60,
  styleScale: 14,
  styleDetail: 65,
  styleSeed: 1,
};

export function createTextLayer(id: string): TextOverlayLayer {
  return {
    id,
    enabled: true,
    text: "GLYPHLAB",
    font: "Space Grotesk",
    weight: "800",
    italic: false,
    align: "center",
    colour: "#FFFFFF",
    size: 8,
    tracking: 0,
    opacity: 100,
    x: 50,
    y: 50,
    widthPct: 58,
    shadowEnabled: true,
    shadowType: "Realistic",
    shadowX: 0,
    shadowY: 8,
    shadowBlur: 16,
    shadowSpread: 0,
    shadowColour: "#000000",
    shadowOpacity: 45,
  };
}

export const DEFAULT_RECIPES: RecipePreset[] = [
  { id: "matrix", name: "Matrix", styleId: "characters", note: "Phosphor green terminal rain", accent: "#22c55e", patch: { backdropMode: "Solid Black", fontSize: 10, characterSetName: "Katakana", customChars: "ﾊﾐﾋﾂｳｼﾅﾓﾆ01 ", tint: "#00FF66", tintOpacity: 68, colorBlend: "Color", saturation: 120, contrast: 32 }, postFX: { scanLines: true, characterBloom: true } },
  { id: "noir", name: "Noir", styleId: "asciiStudio", note: "High-contrast monochrome ink", accent: "#e4e4e7", patch: { colorPreset: "B&W", grayscale: 100, contrast: 45, hideShadows: 48, backdropMode: "Solid Black" }, postFX: { vignette: true, filmGrain: true } },
  { id: "vaporwave", name: "Vaporwave", styleId: "neon-grid", note: "Magenta & cyan synth haze", accent: "#ec4899", patch: { colorPreset: "Cyber", tint: "#FF2E93", tintOpacity: 32, hue: 28, saturation: 145 }, postFX: { chromatic: true, scanLines: true, bloom: true } },
  { id: "bonsai", name: "Bonsai", styleId: "stippling", note: "Warm organic ink dots", accent: "#84cc16", patch: { colorPreset: "Warm", tint: "#84CC16", tintOpacity: 18, contrast: 25 }, postFX: { filmGrain: true } },
  { id: "memento", name: "Memento", styleId: "dither", note: "1-bit polaroid print", accent: "#f59e0b", patch: { ditherAlgorithm: "Atkinson", ditherPalette: "Sepia", ditherPixelSize: 2, colorPreset: "Vintage" }, postFX: { vignette: true, filmDust: true } },
  { id: "cumulus", name: "Cumulus", styleId: "dots", note: "Airy soft halftone clouds", accent: "#93c5fd", patch: { backdropMode: "Blurred Image", backdropSoftness: 18, fontSize: 12, customChars: "●◕◑◔○∙· " }, postFX: { bloom: true } },
  { id: "daybreak", name: "Daybreak", styleId: "risograph", note: "Warm peach & indigo print", accent: "#fb923c", patch: { colorPreset: "Warm", saturation: 130, contrast: 22 }, postFX: { halftone: true } },
  { id: "blueprint", name: "Blueprint", styleId: "blueprint", note: "Cyanotype CAD drafting", accent: "#38bdf8", patch: { tint: "#0066FF", tintOpacity: 50, colorBlend: "Color", contrast: 35 } },
  { id: "retro-crt", name: "Retro CRT", styleId: "crt-screen", note: "Curved phosphor monitor", accent: "#4ade80", patch: { contrast: 30, saturation: 115 }, postFX: { crtCurvature: true, scanLines: true, rgbSplit: true, vignette: true } },
  { id: "newsprint", name: "Newsprint", styleId: "halftone", note: "Classic offset dot screen", accent: "#d4d4d8", patch: { grayscale: 100, contrast: 38 }, postFX: { halftone: true, filmGrain: true } },
  { id: "pixel-pop", name: "Pixel Pop", styleId: "pixel", note: "Chunky 8-bit arcade color", accent: "#f43f5e", patch: { cellSize: 14, saturation: 150, contrast: 28 } },
  { id: "mosaic", name: "Mosaic", styleId: "mosaic", note: "Stained tile geometry", accent: "#fbbf24", patch: { cellSize: 12, saturation: 135 }, postFX: { vignette: true } },
  { id: "inferno", name: "Inferno", styleId: "thermal", note: "Volcanic fire gradient map", accent: "#ef4444", patch: { gradientMap: "Fire", contrast: 38, saturation: 135 }, postFX: { bloom: true } },
  { id: "acid", name: "Acid", styleId: "disco", note: "Neon color-dodge characters", accent: "#a3e635", patch: { uniformity: 85, blendMode: "Color Dodge", saturation: 165, hue: 55 }, postFX: { characterChromatic: true } },
  { id: "golden-hour", name: "Golden Hour", styleId: "dreamdust", note: "Warm amber film bloom", accent: "#f59e0b", patch: { photoFilter: "Warming (85)", colorPreset: "Warm", saturation: 125 }, postFX: { bloom: true, vignette: true } },
  { id: "botanica", name: "Botanica", styleId: "cyanotype", note: "Prussian blue herbarium", accent: "#60a5fa", patch: { gradientMap: "Ice", contrast: 28 }, postFX: { filmGrain: true } },
  { id: "dream", name: "Dream", styleId: "frosted-glass", note: "Soft frosted aura", accent: "#c084fc", patch: { colorPreset: "Fade", blurType: "Lens", blurAmount: 24 }, postFX: { bloom: true } },
  { id: "blue-hour", name: "Blue Hour", styleId: "characters", note: "Deep cobalt dusk ASCII", accent: "#38bdf8", patch: { photoFilter: "Cooling (80)", fontSize: 11, backdropMode: "Blurred Image", backdropSoftness: 12 }, postFX: { vignette: true } },
  { id: "lost-signal", name: "Lost Signal", styleId: "pixel-sort", note: "VHS dropout & RGB tear", accent: "#a78bfa", patch: { contrast: 32, saturation: 120 }, postFX: { glitch: true, scanLines: true, rgbSplit: true } },
];

const RAW_CURATED_LIBRARY_ITEMS: LibraryItem[] = [
  { id: "ville-kaisla-garage", title: "Garage Audi R8", kind: "photo", author: "Ville Kaisla", width: 3519, height: 5281, palette: ["#0d1117", "#e2e8f0", "#38bdf8"], recommendedStyleId: "asciiStudio", url: `${import.meta.env.BASE_URL}assets/aistudio/ville-kaisla-HNCSCpWrVJA-unsplash_fe71e6ef.jpg` },
  { id: "bastien-towers", title: "Skyline Towers & Jet", kind: "photo", author: "Bastien Nvs", width: 2098, height: 3038, palette: ["#1e293b", "#14b8a6", "#f8fafc"], recommendedStyleId: "characters", url: `${import.meta.env.BASE_URL}assets/aistudio/bastien-nvs-8WMK8cTY_z0-unsplash_e1bfd3e4.jpg` },
  { id: "samuel-headlight", title: "Burnt Orange Headlight", kind: "photo", author: "Samuel Elias Nadler", width: 4608, height: 3456, palette: ["#1c0f08", "#f97316", "#fbbf24"], recommendedStyleId: "dither", url: `${import.meta.env.BASE_URL}assets/aistudio/samuel-elias-nadler-w8RT-3E61Ys-unsplash_3b7a2231.jpg` },
  { id: "teodor-camera", title: "Flexaret TLR & Spread", kind: "photo", author: "Teodor Skrebnev", width: 3207, height: 3207, palette: ["#1f1c18", "#d6d3d1", "#eab308"], recommendedStyleId: "halftone", url: `${import.meta.env.BASE_URL}assets/aistudio/teodor-skrebnev-rQw2ZwhdV74-unsplash_037bd985.jpg` },
  { id: "cesar-portrait", title: "Monochrome Profile", kind: "photo", author: "Cesar Rincon", width: 3220, height: 3220, palette: ["#09090b", "#71717a", "#f4f4f5"], recommendedStyleId: "stippling", url: `${import.meta.env.BASE_URL}assets/aistudio/cesar-rincon-XHVpWcr5grQ-unsplash_0d59cc39.jpg` },
  { id: "roberto-forest", title: "Autumn Forest R8", kind: "photo", author: "Roberto Nickson", width: 3648, height: 5472, palette: ["#1c140d", "#ea580c", "#fed7aa"], recommendedStyleId: "risograph", url: `${import.meta.env.BASE_URL}assets/aistudio/roberto-nickson-Yp9FdEqaCdk-unsplash_fbc20b54.jpg` },
  { id: "van-jellyfish", title: "Deep Sea Jellyfish", kind: "photo", author: "Van Tien Le", width: 4000, height: 6000, palette: ["#050a14", "#f59e0b", "#fde68a"], recommendedStyleId: "neon-grid", url: `${import.meta.env.BASE_URL}assets/aistudio/van-tien-le-SJyyLecBE8k-unsplash_dd90cd1e.jpg` },
  { id: "arlind-carnival", title: "Night Fairground", kind: "photo", author: "Arlind Photography", width: 5472, height: 3648, palette: ["#0f0b18", "#fb7185", "#fde047"], recommendedStyleId: "disco", url: `${import.meta.env.BASE_URL}assets/aistudio/arlind-photography-xjtnPbpfXIw-unsplash_c3a1d11b.jpg` },
  { id: "paris-veil", title: "Olive Veil Study", kind: "photo", author: "Paris Bilal", width: 4000, height: 6000, palette: ["#1a2417", "#65a30d", "#f8fafc"], recommendedStyleId: "braille", url: `${import.meta.env.BASE_URL}assets/aistudio/paris-bilal-yxRf1BqAb00-unsplash_76373149.jpg` },
  { id: "vitalii-columns", title: "Neoclassical Facade", kind: "photo", author: "Vitalii Onyshchuk", width: 4672, height: 7008, palette: ["#27221d", "#d6cbbd", "#fef3c7"], recommendedStyleId: "engraving", url: `${import.meta.env.BASE_URL}assets/aistudio/vitalii-onyshchuk-YLZg5hE8wtA-unsplash_9f571977.jpg` },
  { id: "kenny-challenger", title: "Forest Road Challenger", kind: "photo", author: "Kenny Gaines", width: 5172, height: 7241, palette: ["#141918", "#94a3b8", "#ef4444"], recommendedStyleId: "crt-screen", url: `${import.meta.env.BASE_URL}assets/aistudio/kenny-gaines-TbCNH5D3W0c-unsplash_98688a11.jpg` },
  { id: "miguel-mini", title: "Classic Mini Grille", kind: "photo", author: "Miguel Sousa", width: 4160, height: 6240, palette: ["#082419", "#10b981", "#e2e8f0"], recommendedStyleId: "chrome", url: `${import.meta.env.BASE_URL}assets/aistudio/miguel-sousa-WxrdnNIJcoE-unsplash_003f01a8.jpg` },
  { id: "sou-portrait", title: "Neon Hair Portrait", kind: "photo", author: "Sou Jest", width: 5504, height: 8256, palette: ["#18181b", "#f97316", "#facc15"], recommendedStyleId: "lego", url: `${import.meta.env.BASE_URL}assets/aistudio/sou-jest-bJUsUrrMqqQ-unsplash_ed85b726.jpg` },
];

const assetUrl = (relativePath: string) =>
  `${import.meta.env.BASE_URL}assets/aistudio/${relativePath.split("/").map(encodeURIComponent).join("/")}`;

const stemOf = (fileName: string) => fileName.replace(/\.[^.]+$/, "").toLowerCase();

const AUTO_STYLES = ["asciiStudio", "characters", "dither", "halftone", "stippling", "pixel", "risograph", "neon-grid"];

function titleFromFileName(fileName: string): { title: string; author: string } {
  const base = fileName.replace(/\.[^.]+$/, "").replace(/_[0-9a-f]{8}$/i, "");
  if (/-unsplash$/i.test(base)) {
    const parts = base.replace(/-unsplash$/i, "").split("-");
    // last segment before "-unsplash" is the photo id slug
    const nameParts = parts.slice(0, -1).filter((p) => !/^[A-Za-z0-9_]{10,}$/.test(p) && !/^\d+$/.test(p));
    const author = (nameParts.length ? nameParts : parts.slice(0, 2))
      .join(" ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
    return { title: `${author} Photo`, author };
  }
  const words = base
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return { title: words || "AI Studio Photo", author: "AI Studio" };
}

/**
 * The library is built from whatever image files exist in
 * public/assets/aistudio/thumbnails (scanned by the `aistudio-assets` Vite
 * plugin, see vite.config.ts). Curated entries above only supply nicer titles /
 * recommended styles for thumbnails whose file name matches; they are listed
 * first, in curated order. Everything else is added automatically.
 */
const thumbsByStem = new Map(aistudioAssets.map((asset) => [stemOf(asset.thumb), asset]));

const toItem = (asset: (typeof aistudioAssets)[number], base: Partial<LibraryItem>, idx: number): LibraryItem => {
  const { title, author } = titleFromFileName(asset.thumb);
  return {
    id: `auto-${stemOf(asset.thumb).replace(/[^a-z0-9]+/g, "-")}`,
    title,
    kind: "photo",
    author,
    width: asset.width || 1600,
    height: asset.height || 2000,
    palette: ["#18181b", "#71717a", "#e4e4e7"],
    recommendedStyleId: AUTO_STYLES[idx % AUTO_STYLES.length],
    ...base,
    url: assetUrl(asset.file),
    thumbnailUrl: assetUrl(`thumbnails/${asset.thumb}`),
  };
};

const usedStems = new Set<string>();

export const CURATED_LIBRARY_ITEMS: LibraryItem[] = RAW_CURATED_LIBRARY_ITEMS.flatMap((item, idx) => {
  const stem = stemOf(decodeURIComponent(item.url.split("/").pop() ?? ""));
  const asset = thumbsByStem.get(stem);
  if (!asset) return [];
  usedStems.add(stem);
  return [toItem(asset, { ...item, width: asset.width || item.width, height: asset.height || item.height }, idx)];
});

const autoItems: LibraryItem[] = aistudioAssets
  .filter((asset) => !usedStems.has(stemOf(asset.thumb)))
  .map((asset, idx) => toItem(asset, {}, idx));

export const LIBRARY_ITEMS: LibraryItem[] = [...CURATED_LIBRARY_ITEMS, ...autoItems];

const videoLibraryItems: LibraryItem[] = videoAssets.map((asset) => {
  const fileName = asset.file.split("/").pop() ?? asset.file;
  const baseName = fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_-](?:hd|uhd)_\d{3,5}[_x]\d{3,5}(?:[_-]\d+fps)?$/i, "")
    .replace(/[_-]+/g, " ")
    .trim();
  const title = /^\d+$/.test(baseName)
    ? `Video ${baseName}`
    : baseName.replace(/\b\w/g, (letter) => letter.toUpperCase()) || "Video";
  const encodedPath = asset.file.split("/").map(encodeURIComponent).join("/");
  return {
    id: `video-${asset.file.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    title,
    kind: "video",
    author: "Local Video",
    width: asset.width,
    height: asset.height,
    palette: ["#18181b", "#71717a", "#e4e4e7"],
    recommendedStyleId: "characters",
    url: `${import.meta.env.BASE_URL}assets/video/${encodedPath}`,
  };
});

export const MEDIA_LIBRARY_ITEMS: LibraryItem[] = [...LIBRARY_ITEMS, ...videoLibraryItems];

export const GENERATIVE_CATEGORIES = [
  "All",
  "Retro digital",
  "Print & zine",
  "Photo & film",
  "Art & craft",
  "Objects & toys",
  "Street & glam",
  "Materials",
  "Manufacturing",
  "Science & imaging",
  "Nature",
] as const;

export const GENERATIVE_EFFECTS: { id: string; name: string; group: string; styleId: string; tint: string }[] = [
  { id: "01-bit-press", name: "01 Bit Press", group: "Retro digital", styleId: "dither", tint: "#f5f5f5" },
  { id: "vhs-dream", name: "VHS Dream", group: "Retro digital", styleId: "lofi", tint: "#ff2e93" },
  { id: "terminal-ansi", name: "Terminal ANSI", group: "Retro digital", styleId: "asciiStudio", tint: "#22c55e" },
  { id: "risograph-ink", name: "Risograph Ink", group: "Print & zine", styleId: "risograph", tint: "#fb923c" },
  { id: "zine-halftone", name: "Zine Halftone", group: "Print & zine", styleId: "halftone", tint: "#e4e4e7" },
  { id: "kodak-grain", name: "Kodak Grain", group: "Photo & film", styleId: "dreamdust", tint: "#fbbf24" },
  { id: "cyan-study", name: "Cyan Study", group: "Photo & film", styleId: "cyanotype", tint: "#38bdf8" },
  { id: "linocut-carve", name: "Linocut Carve", group: "Art & craft", styleId: "woodblock", tint: "#f4f4f5" },
  { id: "brick-studio", name: "Brick Studio", group: "Objects & toys", styleId: "lego", tint: "#ef4444" },
  { id: "keycap-deck", name: "Keycap Deck", group: "Objects & toys", styleId: "keycap", tint: "#60a5fa" },
  { id: "chrome-glam", name: "Chrome Glam", group: "Street & glam", styleId: "chrome", tint: "#e2e8f0" },
  { id: "molten-gold", name: "Molten Gold", group: "Materials", styleId: "molten-metal", tint: "#f59e0b" },
  { id: "fluted-pane", name: "Fluted Pane", group: "Manufacturing", styleId: "fluted-glass", tint: "#a5f3fc" },
  { id: "thermal-scan", name: "Thermal Scan", group: "Science & imaging", styleId: "thermal", tint: "#f43f5e" },
  { id: "topo-ridge", name: "Topo Ridge", group: "Nature", styleId: "topography", tint: "#4ade80" },
  { id: "prism-bloom", name: "Prism Bloom", group: "Street & glam", styleId: "prism", tint: "#c084fc" },
];

type FlowEffectGroup = {
  group: "Colour" | "Blur & Lens" | "Post FX";
  items: { id: string; label: string; category: "Colour" | "Blur & Lens" | "Post FX"; defaults: Record<string, number | string | boolean> }[];
};

const FLOW_EFFECT_GROUPS_BASE: FlowEffectGroup[] = [
  {
    group: "Colour",
    items: [
      { id: "exposure", label: "Exposure", category: "Colour", defaults: { stops: 0.5 } },
      { id: "tone", label: "Tone", category: "Colour", defaults: { shadows: 20, highlights: -10, temperature: 0 } },
      { id: "clarity", label: "Clarity / Texture", category: "Colour", defaults: { clarity: 35 } },
      { id: "grayscale", label: "Grayscale", category: "Colour", defaults: { amount: 100 } },
      { id: "saturation", label: "Saturation", category: "Colour", defaults: { saturation: 140, vibrance: 20 } },
      { id: "colorAdjust", label: "Color", category: "Colour", defaults: { hue: 0, tintOpacity: 25, tint: "#38BDF8" } },
    ],
  },
  {
    group: "Blur & Lens",
    items: [
      { id: "Gaussian", label: "Gaussian Blur", category: "Blur & Lens", defaults: { amount: 35 } },
      { id: "Lens", label: "Lens Blur", category: "Blur & Lens", defaults: { amount: 40 } },
      { id: "Tilt-Shift", label: "Tilt-Shift", category: "Blur & Lens", defaults: { amount: 45, focus: 50 } },
      { id: "Directional", label: "Directional", category: "Blur & Lens", defaults: { amount: 35, angle: 0 } },
      { id: "Radial", label: "Radial Blur", category: "Blur & Lens", defaults: { amount: 35, centerX: 50, centerY: 50 } },
      { id: "Zoom", label: "Zoom Blur", category: "Blur & Lens", defaults: { amount: 35, focusX: 50, focusY: 50 } },
      { id: "Glassy", label: "Glassy", category: "Blur & Lens", defaults: { amount: 35 } },
      { id: "Perspective", label: "Perspective", category: "Blur & Lens", defaults: { amount: 35, focus: 48 } },
    ],
  },
  {
    group: "Post FX",
    items: [
      { id: "levels", label: "Levels", category: "Post FX", defaults: { blackPoint: 15, midtone: 1.0, whitePoint: 240 } },
      { id: "curves", label: "Curves", category: "Post FX", defaults: { lift: 0, gamma: 1.15, gain: 1.05 } },
      { id: "vignette", label: "Vignette", category: "Post FX", defaults: { positionX: 50, positionY: 50, amount: 50, size: 50, feather: 50, roundness: 50, shape: "Round", colour: "#000000" } },
      { id: "scanLines", label: "Scan Lines", category: "Post FX", defaults: { intensity: 40, spacing: 3, thickness: 1, colour: "#000000" } },
      { id: "crtCurvature", label: "CRT Curvature", category: "Post FX", defaults: { curvature: 30 } },
      { id: "chromatic", label: "Chromatic", category: "Post FX", defaults: { centerX: 50, centerY: 50, offset: 3, angle: 0, radial: 0 } },
      { id: "bloom", label: "Bloom", category: "Post FX", defaults: { threshold: 60, intensity: 40, softness: 50 } },
      { id: "filmGrain", label: "Film Grain", category: "Post FX", defaults: { intensity: 30, colour: 0 } },
      { id: "glitch", label: "Glitch", category: "Post FX", defaults: { intensity: 20, sliceSize: 20, rgbSplit: 0 } },
      { id: "rgbSplit", label: "RGB Split", category: "Post FX", defaults: { offset: 2 } },
      { id: "pixelate", label: "Pixelate", category: "Post FX", defaults: { size: 4 } },
      { id: "halftone", label: "Halftone", category: "Post FX", defaults: { size: 4, shape: "Dots", colour: "From image" } },
      { id: "objectTrack", label: "Object Track", category: "Post FX", defaults: { rangeMin: 55, rangeMax: 100, maxObjects: 18, boundSize: 100, connectionRate: 65, lineStyle: "Curved", showCoordinates: true, showTrails: true, color: "#FACC15", animationSpeed: 1 } },
      { id: "filmDust", label: "Film Dust", category: "Post FX", defaults: { density: 20 } },
      { id: "noise", label: "Noise", category: "Post FX", defaults: { amount: 40, size: 2, colour: 0 } },
      { id: "sharpen", label: "Sharpen", category: "Post FX", defaults: { amount: 40 } },
      { id: "faceMapping", label: "Face Mapping", category: "Post FX", defaults: { positionX: 50, positionY: 50, radius: 42, amount: 35, mesh: 50 } },
      { id: "splitRender", label: "Split Render", category: "Post FX", defaults: { segments: 6, offset: 18, jitter: 20, direction: "Horizontal" } },
      { id: "segmentedBlur", label: "Segmented Blur", category: "Post FX", defaults: { segments: 6, amount: 30, focus: 50, direction: "Horizontal" } },
      { id: "datamosh", label: "Datamosh", category: "Post FX", defaults: { blockSize: 24, amount: 45, drift: 35 } },
      { id: "flashLight", label: "Flash Light", category: "Post FX", defaults: { positionX: 50, positionY: 50, radius: 45, intensity: 60, color: "#ffffff" } },
      { id: "receiptTicket", label: "Receipt / Ticket", category: "Post FX", defaults: { contrast: 35, texture: 20, ink: "#17130f", paper: "#f3ead7" } },
      { id: "crt", label: "CRT", category: "Post FX", defaults: { curvature: 25, scanlines: 45, glow: 35, tint: "#ff67d4" } },
      { id: "oneBitDither", label: "1-Bit Dither", category: "Post FX", defaults: { threshold: 128, contrast: 35, invert: false } },
      { id: "pinkPhosphor", label: "Pink Phosphor", category: "Post FX", defaults: { glow: 45, scanlines: 35, contrast: 30, tint: "#ff2e93" } },
    ],
  },
];

export const FLOW_EFFECT_GROUPS: FlowEffectGroup[] = FLOW_EFFECT_GROUPS_BASE.map((group) => ({
  ...group,
  items: group.items.map((item) => ({
    ...item,
    defaults: {
      ...(item.id in DEFAULT_POST_FX_PARAMS
        ? DEFAULT_POST_FX_PARAMS[item.id as keyof PostFXParams]
        : {}),
      ...item.defaults,
    },
  })),
}));

export const FLOW_OUTPUT_RATIOS = {
  top: [
    { label: "Fill", ratio: "Fill", w: 1200, h: 900 },
    { label: "Square", ratio: "1:1", w: 1000, h: 1000 },
  ],
  landscape: [
    { label: "6:5", ratio: "6:5", w: 1200, h: 1000 },
    { label: "5:4", ratio: "5:4", w: 1250, h: 1000 },
    { label: "4:3", ratio: "4:3", w: 1200, h: 900 },
    { label: "3:2", ratio: "3:2", w: 1500, h: 1000 },
    { label: "16:9", ratio: "16:9", w: 1600, h: 900 },
    { label: "2:1", ratio: "2:1", w: 1600, h: 800 },
  ],
  portrait: [
    { label: "5:6", ratio: "5:6", w: 1000, h: 1200 },
    { label: "4:5", ratio: "4:5", w: 1000, h: 1250 },
    { label: "3:4", ratio: "3:4", w: 900, h: 1200 },
    { id: "2:3", label: "2:3", ratio: "2:3", w: 1000, h: 1500 },
    { label: "9:16", ratio: "9:16", w: 900, h: 1600 },
    { label: "1:2", ratio: "1:2", w: 800, h: 1600 },
  ],
};

export const DEFAULT_FLOW_GRAPH: FlowGraphState = {
  nodes: [
    {
      id: "source-1",
      kind: "source",
      x: 110,
      y: 160,
      optionsOpen: true,
      sourceType: "Image",
      sourceName: "Garage Audi R8",
      gradientColors: ["#183d41", "#e07d53"],
    },
    {
      id: "style-1",
      kind: "style",
      x: 500,
      y: 100,
      optionsOpen: true,
      styleId: "characters",
      styleTab: "Characters",
      styleEnabled: true,
      styleConfig: {
        fontSize: 11,
        characterSetName: "Standard",
        customChars: "@#S08Xx+=-;:. ",
        blendMode: "Normal",
        charOpacity: 100,
        invertMapping: false,
        dotGridOverlay: false,
        randomizeCharacters: false,
        coverage: 100,
        hideShadows: 42,
        brightness: 0,
        contrast: 20,
      },
    },
    {
      id: "output-1",
      kind: "output",
      x: 920,
      y: 160,
      optionsOpen: false,
      outputRatio: "1:1",
      outputWidth: 1000,
      outputHeight: 1000,
    },
  ],
  edges: [
    { id: "e-source-style", source: "source-1", target: "style-1" },
    { id: "e-style-output", source: "style-1", target: "output-1" },
  ],
};

export function getStyleById(id: string): StyleDefinition {
  return STYLES_CATALOG.find((s) => s.id === id) ?? STYLES_CATALOG[0];
}

export function applyStyleDefaults(current: StudioState, styleId: string): StudioState {
  const def = getStyleById(styleId);
  return {
    ...current,
    styleId: def.id,
    ...(def.defaults ?? {}),
  };
}

export function encodeShareState(state: StudioState): string {
  const payload = {
    v: 1,
    renderMode: state.styleId,
    fontSize: state.fontSize,
    cellSize: state.cellSize,
    characterSetName: state.characterSetName,
    customChars: state.customChars,
    backdropMode: state.backdropMode,
    blendMode: state.blendMode,
    brightness: state.brightness,
    contrast: state.contrast,
    exposure: state.exposure,
    highlights: state.highlights,
    shadows: state.shadows,
    whites: state.whites,
    blacks: state.blacks,
    texture: state.texture,
    clarity: state.clarity,
    dehaze: state.dehaze,
    saturation: state.saturation,
    photoFilter: state.photoFilter,
    gradientMap: state.gradientMap,
    ditherPalette: state.ditherPalette,
    vibrance: state.vibrance,
    blackAndWhite: state.blackAndWhite,
    bwMix: state.bwMix,
    colorPreset: state.colorPreset,
    invertMapping: state.invertMapping,
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin);
}

export function decodeShareState(encoded: string | null): Partial<StudioState> | null {
  if (!encoded || encoded.length > 16_384) return null;
  try {
    const bin = atob(encoded);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Record<string, unknown>;
    const patch: Partial<StudioState> = {};
    if (typeof parsed.renderMode === "string") {
      const matched = STYLES_CATALOG.find(
        (s) => s.id === parsed.renderMode || s.name.toLowerCase() === (parsed.renderMode as string).toLowerCase()
      );
      if (matched) patch.styleId = matched.id;
    }
    const clampFinite = (value: unknown, min: number, max: number): number | undefined =>
      typeof value === "number" && Number.isFinite(value)
        ? Math.max(min, Math.min(max, value))
        : undefined;
    const numberRanges = {
      fontSize: [3, 80],
      cellSize: [3, 48],
      brightness: [-100, 100],
      contrast: [-100, 100],
      exposure: [-5, 5],
      highlights: [-100, 100],
      shadows: [-100, 100],
      whites: [-100, 100],
      blacks: [-100, 100],
      texture: [-100, 100],
      clarity: [-100, 100],
      dehaze: [-100, 100],
      saturation: [0, 200],
      vibrance: [-100, 100],
    } as const;
    for (const [key, [min, max]] of Object.entries(numberRanges)) {
      const value = clampFinite(parsed[key], min, max);
      if (value !== undefined) {
        Object.assign(patch, { [key]: value });
      }
    }
    if (typeof parsed.characterSetName === "string" && ALL_CHARACTER_SETS[parsed.characterSetName]) {
      patch.characterSetName = parsed.characterSetName;
    }
    if (typeof parsed.customChars === "string" && Array.from(parsed.customChars).length <= 256) {
      patch.customChars = parsed.customChars;
    }
    if (typeof parsed.photoFilter === "string" && PHOTO_FILTERS.some((filter) => filter.name === parsed.photoFilter)) {
      patch.photoFilter = parsed.photoFilter;
    }
    if (typeof parsed.gradientMap === "string" && GRADIENT_MAP_NAMES.includes(parsed.gradientMap as (typeof GRADIENT_MAP_NAMES)[number])) {
      patch.gradientMap = parsed.gradientMap;
    }
    if (typeof parsed.ditherPalette === "string" && DITHER_PALETTES.includes(parsed.ditherPalette as DitherPalette)) {
      patch.ditherPalette = parsed.ditherPalette as DitherPalette;
    }
    if (typeof parsed.blackAndWhite === "boolean") patch.blackAndWhite = parsed.blackAndWhite;
    if (Array.isArray(parsed.bwMix) && parsed.bwMix.length === 8 && parsed.bwMix.every((n) => typeof n === "number")) {
      patch.bwMix = parsed.bwMix.map((value) =>
        Number.isFinite(value) ? Math.max(-100, Math.min(100, value)) : 0
      ) as [number, number, number, number, number, number, number, number];
    }
    if (typeof parsed.invertMapping === "boolean") patch.invertMapping = parsed.invertMapping;
    if (typeof parsed.colorPreset === "string" && COLOR_PRESET_PILLS.includes(parsed.colorPreset as (typeof COLOR_PRESET_PILLS)[number])) {
      patch.colorPreset = parsed.colorPreset;
    }
    return patch;
  } catch {
    return null;
  }
}
