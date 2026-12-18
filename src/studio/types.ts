export type WorkspaceMode = "stage" | "graph";
export type LeftRailMode = "Realtime" | "Generative";
export type LeftExploreTab = "Explore" | "Favorites" | "Recipes";
export type FlowLeftTab = "Styles" | "Effects";

export type StyleCategoryId =
  | "ascii-text"
  | "pixel-blocks"
  | "print-paper"
  | "geometric"
  | "distort"
  | "blur-focus"
  | "glitch-signal"
  | "light-color"
  | "glass"
  | "material-texture";

export type StyleEngineGroup =
  | "characters"
  | "asciiStudio"
  | "keycap"
  | "dither"
  | "voxel"
  | "mosaic"
  | "lego"
  | "pixel"
  | "disco"
  | "geometric"
  | "print"
  | "distort"
  | "blur"
  | "glitch"
  | "lightColor"
  | "glass"
  | "material"
  | "retroman"
  | "track";

export interface StyleDefinition {
  id: string;
  name: string;
  category: StyleCategoryId;
  categoryLabel: string;
  engine: StyleEngineGroup;
  tags: string[];
  glyph: string;
  isNew?: boolean;
  isNewThisWeek?: boolean;
  suggested?: boolean;
  supportsDepth?: boolean;
  supportsLights?: boolean;
  /** Default overrides when this style is picked */
  defaults?: Partial<StudioState>;
}

export type PropertyTab =
  | "Engine"
  | "Edit"
  | "Depth"
  | "Animation"
  | "Lights"
  | "Color"
  | "PostFX"
  | "Mask"
  | "Text";

export type BackdropMode =
  | "Blurred Image"
  | "Solid Black"
  | "Original Image"
  | "None (Transparent)";

export type CharBlendMode =
  | "Normal"
  | "Overlay"
  | "Color Dodge"
  | "Screen"
  | "Lighter";

export type ColorBlendMode =
  | "Multiply"
  | "Overlay"
  | "Screen"
  | "Color"
  | "Hue"
  | "Saturation"
  | "Luminosity"
  | "Soft Light"
  | "Hard Light"
  | "Color Burn"
  | "Color Dodge";

export type BlurType =
  | "Off"
  | "Gaussian"
  | "Lens"
  | "Tilt-Shift"
  | "Directional"
  | "Radial"
  | "Zoom"
  | "Glassy"
  | "Perspective"
  | "Progressive";

export type AnimationType = "Signature" | "Shimmer";
export type AnimationStyle =
  | "Wave"
  | "Ripple In"
  | "Pulse"
  | "Cascade Left → Right"
  | "Cascade Right → Left"
  | "Cascade Top → Bottom"
  | "Cascade Bottom → Top"
  | "Diagonal ↘"
  | "Diagonal ↗";

export type CharacterColorMode = "Original Palette" | "Ink";

export type DitherAlgorithm =
  | "Bayer 2×2"
  | "Bayer 4×4"
  | "Bayer 8×8"
  | "Bayer 16×16"
  | "Halftone (clustered dot)"
  | "Radial"
  | "Horizontal Lines"
  | "Vertical Lines"
  | "Diagonal Lines"
  | "White Noise"
  | "Blue Noise"
  | "Floyd–Steinberg"
  | "Atkinson"
  | "Stucki"
  | "Sierra Lite";

export type DitherPalette =
  | "Mono 1-bit"
  | "Grey 2-bit"
  | "Grey 3-bit"
  | "Game Boy"
  | "CGA Palette 0"
  | "CGA Palette 1"
  | "Pico-8 (16)"
  | "C64-ish (16)"
  | "NES-ish (16)"
  | "3-bit RGB (8)"
  | "Cyberpunk"
  | "Pastel"
  | "Risograph"
  | "Sepia"
  | "Original colours (preserve)"
  | "Custom palette…";

export type DitherChroma =
  | "Standard"
  | "Luminance only"
  | "Per-channel R/G/B";

/** Retroman: the four dithering algorithms (each one is also its own style in the catalog). */
export type RetroAlgorithm = "Bayer 8×8" | "Floyd–Steinberg" | "Atkinson" | "Clustered Dot";

/** ImageTrack (blob tracking) option types */
export type TrackShape = "Rectangle" | "Circle" | "Diamond" | "Cross";
export type TrackRegionStyle = "Outline" | "Filled" | "Corners" | "Pixelate" | "Invert";
export type TrackConnection = "Nearest" | "Chain" | "Random" | "Mesh";
export type TrackLineStyle = "Straight" | "Curved" | "Snake" | "Lightning";
export type TrackTextContent = "Position" | "Random" | "Count";
export type TrackTextPosition = "Center" | "Above" | "Below";
export type TrackFilterMode = "Count" | "Size";

export interface RetroTrackState {
  // Retroman (Brightness / Contrast reuse the shared Intensity group)
  retroAlgorithm: RetroAlgorithm;
  retroLevel: number; // 2..16 tonal levels
  retroScale: number; // 1..32 px per dither cell
  retroColorDark: string;
  retroColorLight: string;
  // ImageTrack
  trackShowSource: boolean;
  trackRangeMin: number; // 0..100 brightness range that counts as a region
  trackRangeMax: number; // 0..100
  trackInvert: boolean;
  trackShape: TrackShape;
  trackRegionStyle: TrackRegionStyle;
  trackFilterMode: TrackFilterMode;
  trackBlobCount: number; // 1..120 (Count mode)
  trackBlobSize: number; // 0..100 (Size mode, minimum region size)
  trackBoundSize: number; // 20..300 %
  trackSameSize: boolean;
  trackStroke: number; // 0.5..6
  trackConnection: TrackConnection;
  trackConnRate: number; // 0..100
  trackHub: boolean;
  trackLineStyle: TrackLineStyle;
  trackDashed: boolean;
  trackDashSize: number; // 1..30
  trackGapSize: number; // 1..30
  trackCrazy: number; // 0..100
  trackText: boolean;
  trackTextContent: TrackTextContent;
  trackTextPosition: TrackTextPosition;
  trackFontSize: number; // 6..40
  trackSeparateColors: boolean;
  trackFrameColor: string;
  trackLineColor: string;
  trackTextColor: string;
}

export type MosaicTileShape = "Square" | "Wide" | "Tall";
export type MaskTool = "Freehand" | "Rectangle" | "Ellipse";

export interface LightSource {
  id: string;
  x: number; // 0..1
  y: number; // 0..1
  radius: number; // 5..100
  intensity: number; // 0..100
  color: string;
}

export type PostFXId =
  | "vignette"
  | "scanLines"
  | "crtCurvature"
  | "chromatic"
  | "bloom"
  | "characterBloom"
  | "characterChromatic"
  | "filmGrain"
  | "glitch"
  | "rgbSplit"
  | "pixelate"
  | "halftone"
  | "filmDust"
  | "noise"
  | "sharpen"
  | "blur"
  | "levels"
  | "curves"
  | "ascii"
  | "diffuse"
  | "threshold"
  | "reduceNoise"
  | "pinch"
  | "spherize"
  | "twirl"
  | "zigZag"
  | "ripple"
  | "polar"
  | "shear"
  | "fragment"
  | "objectTrack"
  | "faceMapping"
  | "splitRender"
  | "segmentedBlur"
  | "datamosh"
  | "flashLight"
  | "receiptTicket"
  | "crt"
  | "oneBitDither"
  | "pinkPhosphor";

export interface PostFXParams {
  vignette: {
    positionX: number;
    positionY: number;
    amount: number;
    size: number;
    feather: number;
    roundness: number;
    shape: "Round" | "Rectangular";
    colour: string;
  };
  scanLines: { intensity: number; spacing: number; thickness: number; colour: string };
  crtCurvature: { curvature: number };
  chromatic: { centerX: number; centerY: number; offset: number; angle: number; radial: number };
  bloom: {
    spotlightX: number;
    spotlightY: number;
    spotlightRadius: number;
    threshold: number;
    intensity: number;
    softness: number;
    spread: number;
    glow: number;
    tint: string;
    tintAmount: number;
    vignette: number;
    vignetteSoftness: number;
  };
  characterBloom: { intensity: number };
  characterChromatic: { offset: number };
  filmGrain: { intensity: number; colour: number };
  glitch: { intensity: number; sliceSize: number; rgbSplit: number };
  rgbSplit: { offset: number };
  pixelate: { size: number };
  halftone: { size: number; shape: "Dots" | "Squares" | "Lines"; colour: "From image" | "Black" | "White" };
  filmDust: { density: number };
  noise: { amount: number; size: number; colour: number };
  sharpen: { amount: number };
  blur: {
    type: Exclude<BlurType, "Off">;
    amount: number;
    focus: number;
    near: number;
    far: number;
    angle: number;
  };
  levels: { blackPoint: number; midtone: number; whitePoint: number };
  curves: { lift: number; gamma: number; gain: number };
  ascii: { density: number; opacity: number };
  diffuse: { amount: number };
  threshold: { level: number };
  reduceNoise: { strength: number };
  pinch: { amount: number };
  spherize: { amount: number };
  twirl: { angle: number };
  zigZag: { amplitude: number; frequency: number };
  ripple: { amplitude: number; wavelength: number };
  polar: { amount: number };
  shear: { amount: number };
  fragment: { offset: number };
  objectTrack: {
    rangeMin: number;
    rangeMax: number;
    maxObjects: number;
    boundSize: number;
    connectionRate: number;
    lineStyle: TrackLineStyle;
    showCoordinates: boolean;
    showTrails: boolean;
    color: string;
    animationSpeed: number;
  };
  faceMapping: { positionX: number; positionY: number; radius: number; amount: number; mesh: number };
  splitRender: { segments: number; offset: number; jitter: number; direction: "Horizontal" | "Vertical" };
  segmentedBlur: { segments: number; amount: number; focus: number; direction: "Horizontal" | "Vertical" };
  datamosh: { blockSize: number; amount: number; drift: number };
  flashLight: { positionX: number; positionY: number; radius: number; intensity: number; color: string };
  receiptTicket: { contrast: number; texture: number; ink: string; paper: string };
  crt: { curvature: number; scanlines: number; glow: number; tint: string };
  oneBitDither: { threshold: number; contrast: number; invert: boolean };
  pinkPhosphor: { glow: number; scanlines: number; contrast: number; tint: string };
}

export interface TextOverlayLayer {
  id: string;
  enabled: boolean;
  text: string;
  font: string;
  weight: "400" | "600" | "800";
  italic: boolean;
  align: "left" | "center" | "right";
  colour: string;
  size: number; // % of canvas height
  tracking: number; // px
  opacity: number; // 0..100
  x: number; // % 0..100
  y: number; // % 0..100
  widthPct: number; // % for resize handles
  shadowEnabled: boolean;
  shadowType: "Realistic" | "Box";
  shadowX: number;
  shadowY: number;
  shadowBlur: number;
  shadowSpread: number;
  shadowColour: string;
  shadowOpacity: number; // 0..100
}

export interface CropState {
  x: number; // 0..1
  y: number; // 0..1
  w: number; // 0..1
  h: number; // 0..1
  rotation: number; // 0, 90, 180, 270
  straighten: number; // -45..45 degrees
  flipX: boolean;
  flipY: boolean;
  ratio: string;
}

export interface StudioState extends RetroTrackState {
  styleId: string;
  // Backdrop
  backdropMode: BackdropMode;
  backdropSoftness: number; // 0..60
  backdropOpacity: number; // 0..100
  // Characters / ASCII Studio / Keycap / Disco
  fontSize: number; // 3..80
  characterSetName: string;
  customChars: string;
  characterColorMode: CharacterColorMode;
  characterInk: string;
  blendMode: CharBlendMode;
  charOpacity: number; // 0..100
  invertMapping: boolean;
  dotGridOverlay: boolean;
  randomizeCharacters: boolean;
  uniformity: number; // 0..100 (Disco)
  // Dither Engine
  ditherAlgorithm: DitherAlgorithm;
  ditherPalette: DitherPalette;
  ditherChroma: DitherChroma;
  ditherPixelSize: number; // 1..24
  ditherStrength: number; // 0..100
  ditherContrast: number; // 0..200
  ditherThreshold: number; // 0..100
  customPaletteHex: string;
  // Pixel / Mosaic / LEGO / Voxel
  cellSize: number; // 3..48
  tileShape: MosaicTileShape;
  hSpacing: number; // 50..150
  vSpacing: number; // 50..150
  topShade: number; // 0.5..2.0
  lightSide: number; // 0.3..1.6
  darkSide: number; // 0.1..1.2
  outline: number; // 0..4
  flipLight: boolean;
  // Intensity
  coverage: number; // 0..100
  hideShadows: number; // 0..60
  brightness: number; // -100..100
  contrast: number; // -100..100
  exposure: number; // -5..5 stops
  highlights: number; // -100..100
  shadows: number; // -100..100
  whites: number; // -100..100
  blacks: number; // -100..100
  texture: number; // -100..100
  clarity: number; // -100..100
  dehaze: number; // -100..100
  // Blur group inside Engine
  blurType: BlurType;
  blurAmount: number; // 0..100
  // Depth
  depthEnabled: boolean;
  depthParallax: number;
  depthFog: number;
  depthFalloff: number;
  // Animation
  animationEnabled: boolean;
  animationType: AnimationType;
  animationSpeed: number; // 0..7
  animationStyle: AnimationStyle;
  animationIntensity: number; // 0..100
  animationRandomness: number; // 0..100
  // Lights
  lightsEnabled: boolean;
  lights: LightSource[];
  // Color
  colorPreset: string;
  photoFilter: string;
  tint: string;
  tintOpacity: number; // 0..100
  colorBlend: ColorBlendMode;
  saturation: number; // 0..200
  vibrance: number; // -100..100
  hue: number; // -180..180
  gradientMap: string;
  grayscale: number; // 0..100
  invertImage: boolean;
  blackAndWhite: boolean;
  bwMix: [number, number, number, number, number, number, number, number];
  // Post FX
  postFXEnabled: Record<PostFXId, boolean>;
  postFXParams: PostFXParams;
  // Mask
  maskEnabled: boolean;
  maskTool: MaskTool;
  maskBrushSize: number; // 5..100
  maskShowOverlay: boolean;
  maskInvert: boolean;
  // Text layers
  textLayers: TextOverlayLayer[];
  activeTextId: string | null;
  // Crop
  crop: CropState;
  // Style-specific extra tuning (used by Distort/Glass/Glitch/Geometric/Material)
  styleIntensity: number; // 0..100
  styleScale: number; // 1..60
  styleDetail: number; // 0..100
  styleSeed: number;
}

export interface RecipePreset {
  id: string;
  name: string;
  styleId: string;
  note: string;
  accent: string;
  patch: Partial<StudioState>;
  postFX?: Partial<Record<PostFXId, boolean>>;
  isUser?: boolean;
}

export interface LibraryItem {
  id: string;
  title: string;
  kind: "photo" | "video";
  author: string;
  width: number;
  height: number;
  palette: [string, string, string];
  recommendedStyleId: string;
  url: string;
  thumbnailUrl?: string;
}

export type ExportFormat = "PNG" | "JPG" | "GIF" | "MP4" | "Text" | "HTML" | "SVG" | "JSON" | "Markdown";
export type ExportDuration = 2 | 4 | 6;
export type ExportScale = 1 | 2 | 3 | 4;

// Flow Workspace types
export type FlowNodeKind = "source" | "style" | "effect" | "mask" | "mix" | "multiMix" | "maskMath" | "output";
export type FlowPortType = "image" | "mask" | "source";
export type FlowStyleLayerMode = "replace" | "overlay" | "source-sample";
export type FlowMaskType = "luminance" | "edge" | "chroma" | "voronoi" | "radial" | "linear" | "noise" | "checker" | "subject";
export type FlowMultiMixDriver = "bands" | "radial" | "linear" | "voronoi" | "checker" | "mask";
export type FlowMixOperation =
  | "mix"
  | "add"
  | "multiply"
  | "screen"
  | "overlay"
  | "difference"
  | "darken"
  | "lighten"
  | "color-dodge";
export type FlowMaskMathOp = "invert" | "multiply" | "max" | "subtract" | "ramp" | "feather";

export interface FlowMaskConfig {
  min?: number;
  max?: number;
  feather?: number;
  angle?: number;
  offset?: number;
  scale?: number;
  invert?: boolean;
  centerX?: number;
  centerY?: number;
  radius?: number;
  colorHex?: string;
  tolerance?: number;
}
export type FlowSourceType = "Image" | "Video" | "Gradient";
export type FlowSourceBlendMode = "Normal" | "Multiply" | "Screen" | "Overlay" | "Color Dodge";
export type FlowSourceImageFit = "Fill" | "Fit";

export interface FlowEffectNodeData {
  effectId:
    | PostFXId
    | "grayscale"
    | "saturation"
    | "colorAdjust"
    | "exposure"
    | "tone"
    | "clarity"
    | "faceMapping"
    | "splitRender"
    | "segmentedBlur"
    | "datamosh"
    | "flashLight"
    | "receiptTicket"
    | "crt"
    | "oneBitDither"
    | "pinkPhosphor"
    | BlurType;
  label: string;
  category: "Colour" | "Blur & Lens" | "Post FX";
  enabled: boolean;
  params: Record<string, number | string | boolean>;
}

export interface FlowNode {
  /** Strength of the node result over its input, from 0 to 100. */
  mix?: number;
  mixBlend?: GlobalCompositeOperation;
  /** Blend mode used when multiple incoming branches are composited. */
  mergeBlend?: GlobalCompositeOperation;
  id: string;
  kind: FlowNodeKind;
  x: number;
  y: number;
  width?: number;
  height?: number;
  optionsOpen: boolean;
  // source node
  sourceType?: FlowSourceType;
  sourceName?: string;
  sourceItemId?: string;
  sourceUrl?: string;
  sourceBlendMode?: FlowSourceBlendMode;
  sourceImageFit?: FlowSourceImageFit;
  sourceOpacity?: number;
  sourceScale?: number;
  sourcePositionX?: number;
  sourcePositionY?: number;
  gradientColors?: [string, string];
  // style node
  styleId?: string;
  styleTab?: "Backdrop" | "Characters" | "Depth" | "Intensity" | "Animation";
  styleEnabled?: boolean;
  styleLayerMode?: FlowStyleLayerMode;
  styleConfig?: Partial<StudioState>;
  // effect node
  effect?: FlowEffectNodeData;
  // mask / field node
  maskType?: FlowMaskType;
  maskConfig?: FlowMaskConfig;
  // mix / compositor node
  mixOperation?: FlowMixOperation;
  // multi-mix / region router node
  multiMixMode?: FlowMultiMixDriver;
  multiMixFeather?: number;
  multiMixSeed?: number;
  // mask math node
  maskMathOp?: FlowMaskMathOp;
  maskMathValue?: number;
  // node mute/bypass
  muted?: boolean;
  // output node
  outputRatio?: string;
  outputWidth?: number;
  outputHeight?: number;
}

export interface FlowEdge {
  id: string;
  source: string;
  sourcePort?: string;
  target: string;
  targetPort?: string;
}

export interface FlowGraphState {
  nodes: FlowNode[];
  edges: FlowEdge[];
}
