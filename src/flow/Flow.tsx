import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  ChevronLeft,
  ChevronRight,
  Download,
  GripVertical,
  Maximize2,
  Menu,
  Minimize2,
  Plus,
  Redo2,
  Search,
  Share2,
  SlidersHorizontal,
  Undo2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  ALL_CHARACTER_SETS,
  applyStyleDefaults,
  CHARACTER_SET_GROUPS,
  DEFAULT_FLOW_GRAPH,
  DEFAULT_STUDIO_STATE,
  FLOW_EFFECT_GROUPS,
  FLOW_OUTPUT_RATIOS,
  LIBRARY_ITEMS,
  STYLE_CATEGORIES,
  STYLES_CATALOG,
  getStyleById,
} from "../studio/catalog";
import {
  applySingleFlowEffect,
  drawCoverImage,
  drawContainImage,
  encodeGif,
  exportStudioOutput,
  GIF_EXPORT_FPS,
  loadLibrarySource,
  recordRenderedVideo,
  renderStudioCanvas,
} from "../studio/renderer";
import { ColorPickerField, SelectField, SliderField, ToggleField, XYPadField } from "../studio/StudioControls";
import { ImageTrackControls, RetromanControls } from "../studio/RetroTrackControls";
import { validateImageUpload } from "../studio/validateImageUpload";
import {
  FLOW_NODE_DEFINITIONS,
  FlowGraphRuntime,
  getDefaultInputPortId,
  getDefaultOutputPortId,
  getFlowConnectionError,
  getFlowExecutionPlan,
  validateFlowGraph,
} from "./engine";
import { evaluateFlowGraphV2 } from "./renderEngine";
import type {
  ExportDuration,
  ExportFormat,
  ExportScale,
  FlowEdge,
  FlowEffectNodeData,
  FlowGraphState,
  FlowMaskMathOp,
  FlowMaskType,
  FlowMixOperation,
  FlowMultiMixDriver,
  FlowNode,
  FlowPortType,
  FlowSourceBlendMode,
  FlowSourceImageFit,
  FlowSourceType,
  FlowStyleLayerMode,
  LibraryItem,
  PostFXId,
  StudioState,
} from "../studio/types";

const NODE_WIDTH = 316;
const NODE_APPROX_HEIGHT = 320;
const FLOW_PREVIEW_CACHE_LIMIT = 24;
const FLOW_PREVIEW_DEBOUNCE_MS = 80;
const FLOW_MIX_MODES: GlobalCompositeOperation[] = ["source-over", "multiply", "screen", "overlay", "soft-light", "difference", "color-dodge", "luminosity", "color"];
const FLOW_SOURCE_BLEND_MODES: FlowSourceBlendMode[] = [
  "Normal",
  "Multiply",
  "Screen",
  "Overlay",
  "Color Dodge",
];
const FLOW_STYLE_GROUPS = STYLE_CATEGORIES.map((category) => ({
  ...category,
  items: STYLES_CATALOG.filter((style) => style.category === category.id),
})).filter((category) => category.items.length > 0);

const FLOW_EFFECT_RANGES: Record<
  string,
  { min: number; max: number; step?: number; suffix?: string }
> = {
  amount: { min: 0, max: 100, suffix: "%" },
  intensity: { min: 0, max: 100, suffix: "%" },
  opacity: { min: 0, max: 100, suffix: "%" },
  tintOpacity: { min: 0, max: 100, suffix: "%" },
  tintAmount: { min: 0, max: 100, suffix: "%" },
  softness: { min: 0, max: 100, suffix: "%" },
  spread: { min: 0, max: 100, suffix: "%" },
  glow: { min: 0, max: 100, suffix: "%" },
  vignette: { min: 0, max: 100, suffix: "%" },
  vignetteSoftness: { min: 0, max: 100, suffix: "%" },
  feather: { min: 0, max: 100, suffix: "%" },
  roundness: { min: 0, max: 100, suffix: "%" },
  curvature: { min: 0, max: 100, suffix: "%" },
  contrast: { min: 0, max: 100, suffix: "%" },
  saturation: { min: 0, max: 200, suffix: "%" },
  texture: { min: 0, max: 100, suffix: "%" },
  focus: { min: 0, max: 100, suffix: "%" },
  near: { min: 0, max: 100, suffix: "%" },
  far: { min: 0, max: 100, suffix: "%" },
  radial: { min: 0, max: 100, suffix: "%" },
  threshold: { min: 0, max: 255 },
  whitePoint: { min: 0, max: 255 },
  blackPoint: { min: 0, max: 255 },
  spacing: { min: 1, max: 32 },
  thickness: { min: 1, max: 8 },
  segments: { min: 2, max: 32 },
  maxObjects: { min: 1, max: 120 },
  boundSize: { min: 20, max: 300, suffix: "%" },
  animationSpeed: { min: 0, max: 3, step: 0.1 },
  spotlightRadius: { min: 1, max: 200 },
  radius: { min: 1, max: 100, suffix: "%" },
  blockSize: { min: 1, max: 128, suffix: " px" },
  sliceSize: { min: 1, max: 100, suffix: " px" },
  lift: { min: -40, max: 40 },
  stops: { min: -3, max: 3, step: 0.1, suffix: " EV" },
  shadows: { min: -100, max: 100 },
  highlights: { min: -100, max: 100 },
  temperature: { min: -100, max: 100 },
  clarity: { min: -100, max: 100 },
  vibrance: { min: -100, max: 100 },
  hue: { min: -180, max: 180, suffix: "°" },
  angle: { min: -180, max: 180, suffix: "°" },
  midtone: { min: 0.4, max: 2.2, step: 0.05 },
  gamma: { min: 0.4, max: 2.2, step: 0.05 },
  gain: { min: 0.4, max: 2.2, step: 0.05 },
};

const FLOW_EFFECT_SELECT_OPTIONS: Record<string, string[]> = {
  direction: ["Horizontal", "Vertical"],
  lineStyle: ["Straight", "Curved", "Snake", "Lightning"],
  type: ["Gaussian", "Lens", "Tilt-Shift", "Directional", "Radial", "Zoom"],
  colour: ["From image", "Black", "White"],
};

function getFlowEffectRange(
  effect: FlowEffectNodeData,
  key: string
): { min: number; max: number; step: number; suffix: string } {
  if (key === "size" && ["pixelate", "halftone"].includes(effect.effectId)) {
    return { min: 1, max: 32, step: 1, suffix: " px" };
  }
  if (key === "offset" && effect.effectId === "splitRender") {
    return { min: 0, max: 100, step: 1, suffix: "%" };
  }
  const range = FLOW_EFFECT_RANGES[key] ?? { min: 0, max: 100 };
  return { ...range, step: range.step ?? 1, suffix: range.suffix ?? "" };
}

function FlowEffectSettings({
  effect,
  previewDataUrl,
  onChange,
}: {
  effect: FlowEffectNodeData;
  previewDataUrl: string;
  onChange: (key: string, value: number | string | boolean) => void;
}) {
  const pairedControls = [
    { x: "positionX", y: "positionY", label: "Position" },
    { x: "centerX", y: "centerY", label: "Center" },
    { x: "spotlightX", y: "spotlightY", label: "Spotlight" },
    { x: "focusX", y: "focusY", label: "Focus" },
  ].filter(({ x, y }) => x in effect.params && y in effect.params);
  const pairedKeys = new Set(pairedControls.flatMap(({ x, y }) => [x, y]));

  return (
    <>
      <div className="fl-effect-settings__meta">
        <span>{effect.category}</span>
        <span>{Object.keys(effect.params).length} settings</span>
      </div>
      {pairedControls.map(({ x, y, label }) => (
        <XYPadField
          key={x}
          label={label}
          x={Number(effect.params[x])}
          y={Number(effect.params[y])}
          previewDataUrl={previewDataUrl}
          onChange={(nextX, nextY) => {
            onChange(x, nextX);
            onChange(y, nextY);
          }}
        />
      ))}
      {Object.entries(effect.params).map(([key, value]) => {
        if (pairedKeys.has(key)) return null;
        const label = key.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase());
        if (typeof value === "number") {
          const range = getFlowEffectRange(effect, key);
          return (
            <SliderField
              key={key}
              label={label}
              value={value}
              min={range.min}
              max={range.max}
              step={range.step}
              suffix={range.suffix}
              onChange={(nextValue) => onChange(key, nextValue)}
            />
          );
        }
        if (typeof value === "boolean") {
          return (
            <ToggleField
              key={key}
              label={label}
              checked={value}
              onChange={(nextValue) => onChange(key, nextValue)}
            />
          );
        }
        if (value.startsWith("#")) {
          return (
            <ColorPickerField
              key={key}
              label={label}
              value={value}
              onChange={(nextValue) => onChange(key, nextValue)}
            />
          );
        }
        const options =
          key === "colour" && effect.effectId === "halftone"
            ? FLOW_EFFECT_SELECT_OPTIONS.colour
            : key === "shape" && effect.effectId === "halftone"
              ? ["Dots", "Squares", "Lines"]
              : key === "shape"
                ? ["Round", "Rectangular"]
                : FLOW_EFFECT_SELECT_OPTIONS[key];
        if (options) {
          return (
            <SelectField
              key={key}
              label={label}
              value={value}
              options={options}
              onChange={(nextValue) => onChange(key, nextValue)}
            />
          );
        }
        return (
          <div className="gl-inline-field" key={key}>
            <span className="gl-label">{label}</span>
            <input
              className="gl-text-input nodrag"
              value={value}
              aria-label={label}
              onChange={(event) => onChange(key, event.target.value)}
            />
          </div>
        );
      })}
    </>
  );
}

function createFlowId(prefix: string): string {
  const randomId =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  return `${prefix}-${randomId}`;
}

function hashFlowValue(value: string): string {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function getFlowChainHash(
  runtime: FlowGraphRuntime,
  targetNodeId: string,
  sourceVersion: number,
  graph: FlowGraphState
): string {
  const chain = runtime.getExecutionPlan(targetNodeId);
  const chainIds = new Set(chain.map((node) => node.id));
  const edges = graph.edges
    .filter((edge) => chainIds.has(edge.source) && chainIds.has(edge.target))
    .map(({ source, sourcePort, target, targetPort }) => ({
      source,
      sourcePort,
      target,
      targetPort,
      y: graph.nodes.find((node) => node.id === source)?.y,
    }))
    .sort((a, b) => (a.y ?? 0) - (b.y ?? 0));
  const content = chain.map((node) => ({
    id: node.id,
    kind: node.kind,
    muted: node.muted,
    sourceType: node.sourceType,
    sourceName: node.sourceName,
    sourceItemId: node.sourceItemId,
    sourceUrl: node.sourceUrl,
    sourceBlendMode: node.sourceBlendMode,
    sourceImageFit: node.sourceImageFit,
    sourceOpacity: node.sourceOpacity,
    sourceScale: node.sourceScale,
    sourcePositionX: node.sourcePositionX,
    sourcePositionY: node.sourcePositionY,
    gradientColors: node.gradientColors,
    styleId: node.styleId,
    styleEnabled: node.styleEnabled,
    styleLayerMode: node.styleLayerMode,
    styleConfig: node.styleConfig,
    effect: node.effect,
    maskType: node.maskType,
    maskConfig: node.maskConfig,
    mixOperation: node.mixOperation,
    multiMixMode: node.multiMixMode,
    multiMixFeather: node.multiMixFeather,
    multiMixSeed: node.multiMixSeed,
    maskMathOp: node.maskMathOp,
    maskMathValue: node.maskMathValue,
    mix: node.mix,
    mixBlend: node.mixBlend,
    mergeBlend: node.mergeBlend,
    outputRatio: node.outputRatio,
    outputWidth: node.outputWidth,
    outputHeight: node.outputHeight,
  }));
  return hashFlowValue(JSON.stringify({ content, edges, sourceVersion }));
}

function compositeSourceCanvas(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  node: FlowNode,
  outW: number,
  outH: number
) {
  const opacity = Math.max(0, Math.min(100, node.sourceOpacity ?? 100)) / 100;
  const scale = Math.max(10, Math.min(200, node.sourceScale ?? 100)) / 100;
  const positionX = Math.max(0, Math.min(100, node.sourcePositionX ?? 50)) / 100;
  const positionY = Math.max(0, Math.min(100, node.sourcePositionY ?? 50)) / 100;
  const drawW = outW * scale;
  const drawH = outH * scale;
  const x = (outW - drawW) * positionX;
  const y = (outH - drawH) * positionY;

  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.globalCompositeOperation =
    node.sourceBlendMode === "Multiply"
      ? "multiply"
      : node.sourceBlendMode === "Screen"
        ? "screen"
        : node.sourceBlendMode === "Overlay"
          ? "overlay"
          : node.sourceBlendMode === "Color Dodge"
            ? "color-dodge"
            : "source-over";
  ctx.drawImage(sourceCanvas, x, y, drawW, drawH);
  ctx.restore();
}

export function Flow({
  studioState,
  activeLibraryItem,
  uploadedUrl,
  onSwitchToStudio,
  onApplyStyleToStudio,
}: {
  studioState: StudioState;
  activeLibraryItem: LibraryItem;
  uploadedUrl: string | null;
  onSwitchToStudio: (graph: FlowGraphState) => void;
  onApplyStyleToStudio: (styleId: string) => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const carriedGraph = (location.state as { flowGraph?: unknown } | null)?.flowGraph;

  const [graph, setGraph] = useState<FlowGraphState>(() => {
    if (
      typeof carriedGraph === "object" &&
      carriedGraph !== null &&
      "nodes" in carriedGraph &&
      Array.isArray(carriedGraph.nodes) &&
      "edges" in carriedGraph &&
      Array.isArray(carriedGraph.edges)
    ) {
      return carriedGraph as FlowGraphState;
    }
    return {
      nodes: DEFAULT_FLOW_GRAPH.nodes.map((n) =>
        n.kind === "style"
          ? {
              ...n,
              styleId: DEFAULT_STUDIO_STATE.styleId,
              styleConfig: { ...DEFAULT_STUDIO_STATE },
            }
          : n.kind === "source"
            ? {
                ...n,
                sourceName: activeLibraryItem.title,
                sourceItemId: activeLibraryItem.id,
                sourceUrl: uploadedUrl ?? undefined,
              }
            : { ...n }
      ),
      edges: [...DEFAULT_FLOW_GRAPH.edges],
    };
  });
  const runtimeRef = useRef<FlowGraphRuntime | null>(null);
  if (!runtimeRef.current) runtimeRef.current = new FlowGraphRuntime(graph);

  const [history, setHistory] = useState<FlowGraphState[]>([]);
  const [redoStack, setRedoStack] = useState<FlowGraphState[]>([]);
  const mixEditRef = useRef<{ nodeId: string; pointerActive: boolean; recorded: boolean } | null>(null);
  const pushGraph = useCallback((updater: (prev: FlowGraphState) => FlowGraphState, record = true) => {
    setGraph((prev) => {
      const next = updater(prev);
      if (record) {
        setHistory((h) => (h[h.length - 1] === prev ? h : [...h.slice(-39), prev]));
        setRedoStack([]);
      }
      return next;
    });
  }, []);

  const undo = useCallback(() => {
    if (!history.length) return;
    setRedoStack((redo) => [...redo, graph]);
    setGraph(history[history.length - 1]);
    setHistory((items) => items.slice(0, -1));
  }, [history, graph]);

  const redo = useCallback(() => {
    if (!redoStack.length) return;
    setHistory((items) => [...items, graph]);
    setGraph(redoStack[redoStack.length - 1]);
    setRedoStack((items) => items.slice(0, -1));
  }, [redoStack, graph]);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [leftPanel, setLeftPanel] = useState<"effects" | "styles">("effects");
  const [effectSearch, setEffectSearch] = useState("");
  const [styleSearch, setStyleSearch] = useState("");
  const [expandedPreviewNodeId, setExpandedPreviewNodeId] = useState<string | null>(null);
  const expandedPreviewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Pan & Zoom
  const [zoom, setZoom] = useState(91);
  const [pan, setPan] = useState({ x: 30, y: 20 });
  const stageRef = useRef<HTMLDivElement>(null);

  // Port wiring preview
  const [wiringFrom, setWiringFrom] = useState<{
    nodeId: string;
    portId: string;
    portType: FlowPortType;
    x: number;
    y: number;
  } | null>(null);
  const [wireCursor, setWireCursor] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Output ratio popover & Export popover
  const [ratioPopNodeId, setRatioPopNodeId] = useState<string | null>(null);
  const [customW, setCustomW] = useState("1000");
  const [customH, setCustomH] = useState("1000");
  const [exportOpen, setExportOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>("PNG");
  const [exportScale, setExportScale] = useState<ExportScale>(2);
  const [exportDuration, setExportDuration] = useState<ExportDuration>(4);
  const [exportBusy, setExportBusy] = useState(false);
  const [addNodeMenuOpen, setAddNodeMenuOpen] = useState(false);
  const exportAbortRef = useRef<AbortController | null>(null);
  const [sourcePickerNodeId, setSourcePickerNodeId] = useState<string | null>(null);
  const [localSourceItem, setLocalSourceItem] = useState<LibraryItem>(activeLibraryItem);
  const ownedUploadUrlsRef = useRef(new Map<string, string>());
  const sourceImageCacheRef = useRef(new Map<string, HTMLImageElement>());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [sourceVersion, setSourceVersion] = useState(0);
  const handleSourceLoaded = useCallback(() => setSourceVersion((v) => v + 1), []);
  const [leftWidth, setLeftWidth] = useState(304);
  const [leftExpanded, setLeftExpanded] = useState(false);
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [mobileEffectsOpen, setMobileEffectsOpen] = useState(false);
  const [toast, setToast] = useState("");
  const handleSourceError = useCallback(() => setToast("A library image could not be loaded."), []);

  useEffect(() => {
    const runtime = runtimeRef.current!;
    const errors = runtime.startExecution();
    if (errors.length > 0) {
      setToast(`Graph node startup failed: ${errors[0].error.message}`);
    }
    return () => {
      const stopErrors = runtime.stopExecution();
      const disableErrors = runtime.disableExecution();
      const error = stopErrors[0] ?? disableErrors[0];
      if (error) console.error(`Graph node ${error.nodeId} ${error.phase} failed.`, error.error);
    };
  }, []);

  useEffect(() => {
    try {
      const errors = runtimeRef.current!.setGraph(graph);
      if (errors.length > 0) {
        setToast(`Graph node ${errors[0].nodeId} ${errors[0].phase} failed: ${errors[0].error.message}`);
      }
    } catch (error) {
      setToast(error instanceof Error ? error.message : "The Graph is invalid.");
    }
  }, [graph]);

  useEffect(() => {
    return () => {
      ownedUploadUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  const filteredEffectGroups = useMemo(() => {
    const query = effectSearch.trim().toLowerCase();
    return FLOW_EFFECT_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((effect) =>
        !query || `${effect.label} ${effect.id} ${group.group}`.toLowerCase().includes(query)
      ),
    })).filter((group) => group.items.length > 0);
  }, [effectSearch]);

  const filteredStyleGroups = useMemo(() => {
    const query = styleSearch.trim().toLowerCase();
    return FLOW_STYLE_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((style) =>
        !query ||
        `${style.name} ${style.id} ${group.label} ${style.tags.join(" ")}`.toLowerCase().includes(query)
      ),
    })).filter((group) => group.items.length > 0);
  }, [styleSearch]);

  const getSourceImage = useCallback(
    (node?: FlowNode): HTMLCanvasElement | HTMLImageElement => {
      if (node?.sourceType === "Gradient") {
        const c = document.createElement("canvas");
        c.width = 640;
        c.height = 640;
        const ctx = c.getContext("2d")!;
        const [c0, c1] = node.gradientColors ?? ["#183d41", "#e07d53"];
        const g = ctx.createLinearGradient(0, 0, 640, 640);
        g.addColorStop(0, c0);
        g.addColorStop(1, c1);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 640, 640);
        return c;
      }
      if (node?.sourceUrl) {
        let img = sourceImageCacheRef.current.get(node.sourceUrl);
        if (!img) {
          img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = handleSourceLoaded;
          img.onerror = handleSourceError;
          img.src = node.sourceUrl;
          sourceImageCacheRef.current.set(node.sourceUrl, img);
        }
        if (img.complete && img.naturalWidth > 0) return img;
      }
      const nodeLibraryItem =
        (node?.sourceItemId && LIBRARY_ITEMS.find((item) => item.id === node.sourceItemId)) ||
        localSourceItem;
      return loadLibrarySource(nodeLibraryItem, handleSourceLoaded, handleSourceError);
    },
    [localSourceItem, handleSourceLoaded, handleSourceError]
  );

  const sourceThumbUrls = useMemo(() => {
    const map: Record<string, string> = {};
    graph.nodes
      .filter((node) => node.kind === "source")
      .forEach((node) => {
        const src = getSourceImage(node);
        const c = document.createElement("canvas");
        c.width = 220;
        c.height = 150;
        const ctx = c.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#0b0a09";
          ctx.fillRect(0, 0, c.width, c.height);
          if (node.sourceImageFit === "Fit") drawContainImage(ctx, src, c.width, c.height);
          else drawCoverImage(ctx, src, c.width, c.height);
        }
        map[node.id] = c.toDataURL("image/jpeg", 0.7);
      });
    return map;
  }, [graph.nodes, getSourceImage, sourceVersion]);

  const duplicateSelectedNode = useCallback(() => {
    if (!selectedNodeId) return;
    const selected = graph.nodes.find((node) => node.id === selectedNodeId);
    if (!selected) return;
    const duplicate: FlowNode = {
      ...selected,
      id: createFlowId(selected.kind),
      x: selected.x + 42,
      y: selected.y + 42,
      optionsOpen: true,
      gradientColors: selected.gradientColors ? [...selected.gradientColors] : undefined,
      styleConfig: selected.styleConfig ? { ...selected.styleConfig } : undefined,
      effect: selected.effect
        ? { ...selected.effect, params: { ...selected.effect.params } }
        : undefined,
    };
    pushGraph((prev) => ({ ...prev, nodes: [...prev.nodes, duplicate] }));
    setSelectedNodeId(duplicate.id);
    setSelectedEdgeId(null);
    setToast(`Duplicated ${selected.kind} node.`);
  }, [selectedNodeId, graph.nodes, pushGraph]);

  // Keyboard Delete/Backspace, undo/redo, and node duplication.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (expandedPreviewNodeId) setExpandedPreviewNodeId(null);
        if (addNodeMenuOpen) setAddNodeMenuOpen(false);
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable)
      ) return;
      if (e.shiftKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === "a") {
        e.preventDefault();
        setAddNodeMenuOpen((o) => !o);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicateSelectedNode();
      } else if ((e.key === "Backspace" || e.key === "Delete") && (selectedNodeId || selectedEdgeId)) {
        e.preventDefault();
        if (selectedNodeId) {
          pushGraph((prev) => {
            const incoming = prev.edges.filter((edge) => edge.target === selectedNodeId);
            const outgoing = prev.edges.filter((edge) => edge.source === selectedNodeId);
            const edges = prev.edges.filter((edge) => edge.source !== selectedNodeId && edge.target !== selectedNodeId);
            if (incoming.length === 1) {
              for (const edge of outgoing) {
                if (!edges.some((candidate) => candidate.source === incoming[0].source && candidate.target === edge.target && candidate.targetPort === edge.targetPort)) {
                  edges.push({
                    id: createFlowId("edge"),
                    source: incoming[0].source,
                    sourcePort: incoming[0].sourcePort,
                    target: edge.target,
                    targetPort: edge.targetPort,
                  });
                }
              }
            }
            return {
              nodes: prev.nodes.filter((node) => node.id !== selectedNodeId),
              edges,
            };
          });
          setSelectedNodeId(null);
        } else if (selectedEdgeId) {
          pushGraph((prev) => ({
            ...prev,
            edges: prev.edges.filter((ed) => ed.id !== selectedEdgeId),
          }));
          setSelectedEdgeId(null);
        }
      } else if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === "m" && selectedNodeId) {
        pushGraph((prev) => ({
          ...prev,
          nodes: prev.nodes.map((node) =>
            node.id === selectedNodeId && node.kind !== "source" && node.kind !== "output"
              ? { ...node, muted: !node.muted }
              : node
          ),
        }));
      } else if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === "b" && selectedNodeId) {
        pushGraph((prev) => ({
          ...prev,
          nodes: prev.nodes.map((node) =>
            node.id !== selectedNodeId
              ? node
              : node.kind === "style"
                ? { ...node, styleEnabled: node.styleEnabled === false }
                : node.effect
                  ? { ...node, effect: { ...node.effect, enabled: !node.effect.enabled } }
                  : node
          ),
        }));
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedNodeId, selectedEdgeId, expandedPreviewNodeId, addNodeMenuOpen, pushGraph, undo, redo, duplicateSelectedNode]);

  // Evaluate graph from any node back to its Source chain using the multi-channel v2 render engine
  const evaluateNodeChain = useCallback(
    (targetNodeId: string, outW: number, outH: number, timeMs = performance.now()): HTMLCanvasElement => {
      const plan = getFlowExecutionPlan(graph, targetNodeId);
      if (!plan.some((node) => node.kind === "source")) {
        return document.createElement("canvas");
      }
      return evaluateFlowGraphV2(runtimeRef.current!, graph, targetNodeId, outW, outH, timeMs, {
        getSourceImage,
        drawCoverImage,
        drawContainImage,
        compositeSourceCanvas,
      });
    },
    [graph, getSourceImage]
  );

  useEffect(() => {
    if (!expandedPreviewNodeId) return;
    const node = graph.nodes.find((item) => item.id === expandedPreviewNodeId);
    const canvas = expandedPreviewCanvasRef.current;
    if (!node || !canvas) {
      if (!node) setExpandedPreviewNodeId(null);
      return;
    }

    let width: number;
    let height: number;
    if (node.kind === "source") {
      const source = getSourceImage(node);
      width = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
      height = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
      if (width <= 0 || height <= 0) return;
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = "#0b0a09";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(source, 0, 0, width, height);
      return;
    }

    if (node.kind !== "output") return;
    width = node.outputWidth ?? 1000;
    height = node.outputHeight ?? 1000;
    const rendered = evaluateNodeChain(node.id, width, height, 0);
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#0b0a09";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(rendered, 0, 0, width, height);
    }
  }, [expandedPreviewNodeId, graph, getSourceImage, evaluateNodeChain, sourceVersion]);

  const outputCanvasRefs = useRef<Record<string, HTMLCanvasElement | null>>({});
  const sourceCanvasRefs = useRef<Record<string, HTMLCanvasElement | null>>({});
  const previewCacheRef = useRef(new Map<string, HTMLCanvasElement>());

  // Render all Source & Output previews at a lightweight preview size.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      graph.nodes.forEach((n) => {
        if (n.kind === "source") {
          const el = sourceCanvasRefs.current[n.id];
          if (el) {
            const src = getSourceImage(n);
            const sourceWidth = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
            const sourceHeight = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
            el.width = 320;
            el.height =
              sourceWidth > 0 && sourceHeight > 0
                ? Math.max(1, Math.round((el.width * sourceHeight) / sourceWidth))
                : 240;
            const ctx = el.getContext("2d");
            if (ctx) {
              ctx.fillStyle = "#0b0a09";
              ctx.fillRect(0, 0, el.width, el.height);
              if (n.sourceImageFit === "Fit") drawContainImage(ctx, src, el.width, el.height);
              else drawCoverImage(ctx, src, el.width, el.height);
            }
          }
        } else if (
          n.kind === "output" ||
          n.kind === "mask" ||
          n.kind === "mix" ||
          n.kind === "multiMix" ||
          n.kind === "maskMath"
        ) {
          const el = outputCanvasRefs.current[n.id];
          if (el) {
            const outW = n.outputWidth ?? 1000;
            const outH = n.outputHeight ?? 1000;
            const sourceNode = getFlowExecutionPlan(graph, n.id).find(
              (node) => node.kind === "source"
            );
            let aspectWidth = outW;
            let aspectHeight = outH;
            if (sourceNode) {
              const source = getSourceImage(sourceNode);
              const sourceWidth = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
              const sourceHeight = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
              if (sourceWidth > 0 && sourceHeight > 0) {
                aspectWidth = sourceWidth;
                aspectHeight = sourceHeight;
              }
            }
            const w = n.kind === "output" ? outW : 240;
            const h = n.kind === "output"
              ? outH
              : Math.max(1, Math.round(w * (aspectHeight / Math.max(1, aspectWidth))));
            const chainHash = getFlowChainHash(runtimeRef.current!, n.id, sourceVersion, graph);
            const cacheKey = `${chainHash}:${w}x${h}`;
            let rendered = previewCacheRef.current.get(cacheKey);
            if (!rendered) {
              rendered = evaluateNodeChain(n.id, w, h, 0);
              previewCacheRef.current.set(cacheKey, rendered);
              if (previewCacheRef.current.size > FLOW_PREVIEW_CACHE_LIMIT) {
                const oldestKey = previewCacheRef.current.keys().next().value;
                if (oldestKey) previewCacheRef.current.delete(oldestKey);
              }
            }
            el.width = w;
            el.height = h;
            const ctx = el.getContext("2d");
            if (ctx) {
              ctx.fillStyle = "#0b0a09";
              ctx.fillRect(0, 0, w, h);
              ctx.imageSmoothingEnabled = true;
              ctx.drawImage(rendered, 0, 0, w, h);
            }
          }
        }
      });
    }, FLOW_PREVIEW_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [graph, getSourceImage, evaluateNodeChain, sourceVersion]);

  // Dragging node
  const dragNode = (nodeId: string, e: ReactPointerEvent) => {
    if ((e.target as HTMLElement).closest(".nodrag")) return;
    e.stopPropagation();
    setSelectedNodeId(nodeId);
    setSelectedEdgeId(null);
    const node = graph.nodes.find((n) => n.id === nodeId);
    if (!node) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = node.x;
    const origY = node.y;
    const scale = zoom / 100;
    let moved = false;

    const onMove = (ev: PointerEvent) => {
      moved = true;
      const dx = (ev.clientX - startX) / scale;
      const dy = (ev.clientY - startY) / scale;
      setGraph((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, x: origX + dx, y: origY + dy } : n)),
      }));
    };
    const onUp = () => {
      if (moved) {
        setHistory((items) => [...items.slice(-39), graph]);
        setRedoStack([]);
      }
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const resizeNode = (nodeId: string, e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const node = graph.nodes.find((item) => item.id === nodeId);
    if (!node) return;

    const nodeElement = e.currentTarget.closest(".fl-node");
    const bounds = nodeElement?.getBoundingClientRect();
    const scale = zoom / 100;
    const startWidth = node.width ?? (bounds ? bounds.width / scale : NODE_WIDTH);
    const startHeight = node.height ?? (bounds ? bounds.height / scale : NODE_APPROX_HEIGHT);
    const startX = e.clientX;
    const startY = e.clientY;
    let historyRecorded = false;

    const onMove = (event: PointerEvent) => {
      const width = Math.max(240, Math.min(760, startWidth + (event.clientX - startX) / scale));
      const height = Math.max(220, Math.min(1200, startHeight + (event.clientY - startY) / scale));
      if (!historyRecorded) {
        setHistory((items) => [...items.slice(-39), graph]);
        setRedoStack([]);
        historyRecorded = true;
      }
      setGraph((current) => ({
        ...current,
        nodes: current.nodes.map((item) =>
          item.id === nodeId
            ? { ...item, width: Math.round(width), height: Math.round(height) }
            : item
        ),
      }));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };

    setSelectedNodeId(nodeId);
    setSelectedEdgeId(null);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  // Fit Content
  const handleFitContent = () => {
    const stage = stageRef.current;
    if (!stage || graph.nodes.length === 0) return;
    const rect = stage.getBoundingClientRect();
    const minX = Math.min(...graph.nodes.map((n) => n.x));
    const minY = Math.min(...graph.nodes.map((n) => n.y));
    const maxX = Math.max(...graph.nodes.map((n) => n.x + (n.width ?? NODE_WIDTH)));
    const maxY = Math.max(...graph.nodes.map((n) => n.y + (n.height ?? NODE_APPROX_HEIGHT)));
    const bw = Math.max(200, maxX - minX);
    const bh = Math.max(200, maxY - minY);
    const fitZoom = Math.max(40, Math.min(115, Math.floor(Math.min((rect.width - 100) / bw, (rect.height - 120) / bh) * 100)));
    const s = fitZoom / 100;
    setZoom(fitZoom);
    setPan({
      x: (rect.width - bw * s) / 2 - minX * s,
      y: (rect.height - bh * s) / 2 - minY * s,
    });
  };

  // Drop Effect or Style from Left Rail onto Flow Graph
  const handleGraphDrop = (e: ReactDragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const s = zoom / 100;
    const gx = (e.clientX - rect.left - pan.x) / s - NODE_WIDTH / 2;
    const gy = (e.clientY - rect.top - pan.y) / s - 40;

    const effectPayload = e.dataTransfer.getData("application/x-gl-effect");
    const stylePayload = e.dataTransfer.getData("application/x-gl-style");

    if (effectPayload) {
      let parsed: {
        id: string;
        label: string;
        category: "Colour" | "Blur & Lens" | "Post FX";
        defaults: Record<string, number | string | boolean>;
      };
      try {
        parsed = JSON.parse(effectPayload);
        if (!parsed.id || !parsed.label || !parsed.defaults) throw new Error("Invalid effect payload");
      } catch {
        setToast("Could not add this effect. Please drag it again.");
        return;
      }
      const newNode: FlowNode = {
        id: createFlowId("fx"),
        kind: "effect",
        x: gx,
        y: gy,
        optionsOpen: true,
        effect: {
          effectId: parsed.id as PostFXId,
          label: parsed.label,
          category: parsed.category,
          enabled: true,
          params: { ...parsed.defaults },
        },
      };
      pushGraph((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }));
      setSelectedNodeId(newNode.id);
      setToast(`Added ${parsed.label} node — wire its ports to apply`);
    } else if (stylePayload) {
      const newNode: FlowNode = {
        id: createFlowId("style"),
        kind: "style",
        x: gx,
        y: gy,
        optionsOpen: true,
        styleId: stylePayload,
        styleTab: "Characters",
        styleEnabled: true,
        styleConfig: { ...applyStyleDefaults(DEFAULT_STUDIO_STATE, stylePayload) },
      };
      pushGraph((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }));
      setSelectedNodeId(newNode.id);
    }
  };

  const getVisibleSpawnPos = useCallback(() => {
    const stage = stageRef.current;
    const s = zoom / 100;
    const stagger = (graph.nodes.length % 5) * 28;
    if (!stage) return { x: 420 + stagger, y: 380 + stagger };
    const rect = stage.getBoundingClientRect();
    return {
      x: Math.round((rect.width * 0.45 - pan.x) / s - NODE_WIDTH / 2 + stagger),
      y: Math.round((rect.height * 0.45 - pan.y) / s - 90 + stagger),
    };
  }, [zoom, pan, graph.nodes.length]);

  const addEffectNode = useCallback(
    (fx: { id: string; label: string; category: "Colour" | "Blur & Lens" | "Post FX"; defaults: Record<string, number | string | boolean> }) => {
      const output = graph.nodes.find((node) => node.kind === "output");
      const selectedNode = graph.nodes.find((node) => node.id === selectedNodeId);
      let anchor =
        selectedNode?.kind !== "output" ? selectedNode : undefined;
      if (!anchor && output) {
        const plan = getFlowExecutionPlan(graph, output.id);
        anchor = plan.length > 1 ? plan[plan.length - 2] : undefined;
      }
      if (!anchor) {
        anchor = [...graph.nodes]
          .reverse()
          .find(
            (node) =>
              node.kind !== "output" &&
              !graph.edges.some((edge) => edge.source === node.id)
          );
      }

      const pos = anchor
        ? { x: anchor.x + (anchor.width ?? NODE_WIDTH) + 80, y: anchor.y }
        : getVisibleSpawnPos();
      const newNode: FlowNode = {
        id: createFlowId("fx"),
        kind: "effect",
        x: pos.x,
        y: pos.y,
        optionsOpen: true,
        effect: {
          effectId: fx.id as PostFXId,
          label: fx.label,
          category: fx.category,
          enabled: true,
          params: { ...fx.defaults },
        },
      };
      const outgoing = anchor && graph.edges.find((edge) => edge.source === anchor?.id);
      const shiftedNodeIds = new Set<string>();
      let downstreamId = outgoing?.target;
      while (downstreamId && !shiftedNodeIds.has(downstreamId)) {
        shiftedNodeIds.add(downstreamId);
        downstreamId = graph.edges.find((edge) => edge.source === downstreamId)?.target;
      }
      const insertedEdges: FlowEdge[] = anchor
        ? [
            { id: createFlowId("edge"), source: anchor.id, target: newNode.id },
            ...(outgoing
              ? [{ id: createFlowId("edge"), source: newNode.id, target: outgoing.target }]
              : []),
          ]
        : [];
      pushGraph((prev) => ({
        nodes: [
          ...prev.nodes.map((node) =>
            shiftedNodeIds.has(node.id)
              ? { ...node, x: node.x + NODE_WIDTH + 80 }
              : node
          ),
          newNode,
        ],
        edges: [
          ...prev.edges.filter((edge) => edge.id !== outgoing?.id),
          ...insertedEdges,
        ],
      }));
      setSelectedNodeId(newNode.id);
      setMobileEffectsOpen(false);
      setToast(
        anchor
          ? `Stacked ${fx.label} after ${anchor.effect?.label ?? anchor.kind}.`
          : `Added ${fx.label} node — wire its ports to apply.`
      );
    },
    [graph, selectedNodeId, getVisibleSpawnPos, pushGraph]
  );

  // Spawn Style node via Add node button
  const handleAddNode = (styleId = "characters") => {
    const position = getVisibleSpawnPos();
    const newNode: FlowNode = {
      id: createFlowId("style"),
      kind: "style",
      x: position.x,
      y: position.y,
      optionsOpen: true,
      styleId,
      styleTab: "Characters",
      styleEnabled: true,
      styleLayerMode: "replace",
      styleConfig: { ...applyStyleDefaults(DEFAULT_STUDIO_STATE, styleId) },
    };
    pushGraph((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }));
    setSelectedNodeId(newNode.id);
    setMobileEffectsOpen(false);
    setToast(`Added ${getStyleById(styleId).name} style node.`);
  };

  // Spawn Compositor / Mask / Field / Multi-Mix / IO nodes
  const handleAddUtilityNode = (
    kind: "source" | "mask" | "mix" | "multiMix" | "maskMath" | "output",
    maskType: FlowMaskType = "luminance"
  ) => {
    const position = getVisibleSpawnPos();
    let newNode: FlowNode;
    if (kind === "source") {
      newNode = {
        id: createFlowId("source"),
        kind: "source",
        x: position.x,
        y: position.y,
        optionsOpen: true,
        sourceType: "Image",
        sourceItemId: "face-profile",
      };
    } else if (kind === "output") {
      newNode = {
        id: createFlowId("output"),
        kind: "output",
        x: position.x,
        y: position.y,
        optionsOpen: true,
        outputRatio: "1:1",
        outputWidth: 1000,
        outputHeight: 1000,
      };
    } else if (kind === "mask") {
      newNode = {
        id: createFlowId("mask"),
        kind: "mask",
        x: position.x,
        y: position.y,
        optionsOpen: true,
        maskType,
        maskConfig: {
          min: 40,
          max: 100,
          feather: 18,
          scale: 6,
          angle: 0,
          offset: 50,
          centerX: 50,
          centerY: 50,
          radius: 45,
          colorHex: "#c9a45c",
          tolerance: 35,
          invert: false,
        },
      };
    } else if (kind === "mix") {
      newNode = {
        id: createFlowId("mix"),
        kind: "mix",
        x: position.x,
        y: position.y,
        optionsOpen: true,
        mixOperation: "mix",
        mix: 100,
      };
    } else if (kind === "multiMix") {
      newNode = {
        id: createFlowId("multimix"),
        kind: "multiMix",
        x: position.x,
        y: position.y,
        optionsOpen: true,
        multiMixMode: "bands",
        multiMixFeather: 25,
        multiMixSeed: 1,
      };
    } else {
      newNode = {
        id: createFlowId("maskmath"),
        kind: "maskMath",
        x: position.x,
        y: position.y,
        optionsOpen: true,
        maskMathOp: "invert",
        maskMathValue: 50,
      };
    }
    pushGraph((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }));
    setSelectedNodeId(newNode.id);
    setAddNodeMenuOpen(false);
    const labelMap: Record<typeof kind, string> = {
      source: "Source",
      mask: `${maskType} Mask Field`,
      mix: "Mix / Composite (A + B + Mask)",
      multiMix: "Multi-Zone Router (4 Slots)",
      maskMath: "Mask Math",
      output: "Output",
    };
    setToast(`Added ${labelMap[kind]} node.`);
  };

  const viewRef = useRef({ zoom, pan });
  viewRef.current = { zoom, pan };
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (event: WheelEvent) => {
      const zooming = event.ctrlKey || event.metaKey;
      if (!zooming && (event.target as HTMLElement).closest(".fl-node")) return;
      event.preventDefault();
      const view = viewRef.current;
      if (zooming) {
        const nextZoom = Math.max(35, Math.min(180, view.zoom - Math.sign(event.deltaY) * 8));
        const rect = stage.getBoundingClientRect();
        const cursorX = event.clientX - rect.left;
        const cursorY = event.clientY - rect.top;
        const scale = nextZoom / view.zoom;
        viewRef.current = {
          zoom: nextZoom,
          pan: {
            x: cursorX - (cursorX - view.pan.x) * scale,
            y: cursorY - (cursorY - view.pan.y) * scale,
          },
        };
      } else {
        viewRef.current = {
          zoom: view.zoom,
          pan: { x: view.pan.x - event.deltaX, y: view.pan.y - event.deltaY },
        };
      }
      setZoom(viewRef.current.zoom);
      setPan(viewRef.current.pan);
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, []);

  // Port screen-coordinate helper (in graph coordinates)
  const getPortPos = (node: FlowNode, side: "in" | "out", portId?: string) => {
    const defs = FLOW_NODE_DEFINITIONS[node.kind];
    const ports = side === "in" ? defs.inputs : defs.outputs;
    const idx = portId ? Math.max(0, ports.findIndex((p) => p.id === portId)) : 0;
    const baseY = 92;
    const stepY = 44;
    return {
      x:
        side === "in"
          ? node.x - 14
          : node.x + (node.width ?? NODE_WIDTH) + 14,
      y: node.y + baseY + idx * stepY,
    };
  };

  const connectNodes = (
    sourceId: string,
    targetId: string,
    sourcePort?: string,
    targetPort?: string
  ) => {
    const srcNode = graph.nodes.find((n) => n.id === sourceId);
    const tgtNode = graph.nodes.find((n) => n.id === targetId);
    const resolvedSourcePort = sourcePort ?? (srcNode ? getDefaultOutputPortId(srcNode.kind) : "image");
    const resolvedTargetPort = targetPort ?? (tgtNode ? getDefaultInputPortId(tgtNode.kind) : "image");
    const connectionError = getFlowConnectionError(
      graph,
      sourceId,
      targetId,
      resolvedSourcePort,
      resolvedTargetPort
    );
    if (connectionError) {
      setToast(connectionError);
      return;
    }
    const newEdge: FlowEdge = {
      id: createFlowId("edge"),
      source: sourceId,
      sourcePort: resolvedSourcePort,
      target: targetId,
      targetPort: resolvedTargetPort,
    };
    const nextGraph = { ...graph, edges: [...graph.edges, newEdge] };
    try {
      validateFlowGraph(nextGraph);
    } catch (error) {
      setToast(error instanceof Error ? error.message : "The graph connection is invalid.");
      return;
    }
    pushGraph((prev) => ({
      ...prev,
      edges: [...prev.edges, newEdge],
    }));
  };

  const primaryOutputNode = graph.nodes.find((n) => n.kind === "output");
  const primarySourceThumbUrl =
    sourceThumbUrls[graph.nodes.find((node) => node.kind === "source")?.id ?? ""];

  return (
    <div className="gl-app">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="gl-sr-hidden"
        onChange={async (e) => {
          const input = e.currentTarget;
          const f = input.files?.[0];
          if (f) {
            const validationError = await validateImageUpload(f);
            if (validationError) {
              setToast(validationError);
              input.value = "";
              return;
            }
            const url = URL.createObjectURL(f);
            const targetNodeId =
              sourcePickerNodeId ??
              graph.nodes.find((node) => node.kind === "source")?.id ??
              null;
            if (!targetNodeId) {
              URL.revokeObjectURL(url);
              setToast("Add a source node before uploading.");
              e.target.value = "";
              return;
            }
            const previousUrl = ownedUploadUrlsRef.current.get(targetNodeId);
            if (previousUrl) URL.revokeObjectURL(previousUrl);
            ownedUploadUrlsRef.current.set(targetNodeId, url);
            setSourceVersion((v) => v + 1);
            pushGraph((prev) => ({
              ...prev,
              nodes: prev.nodes.map((n) =>
                n.id === targetNodeId
                  ? {
                      ...n,
                      sourceName: f.name,
                      sourceUrl: url,
                      sourceItemId: undefined,
                    }
                  : n
              ),
            }));
          }
          input.value = "";
        }}
      />

      {/* FLOW TOP NAVBAR */}
      <header className="spatial-navbar">
        <div className="gl-nav-left">
          <button type="button" className="gl-brand" onClick={() => navigate("/")}>
            <span>GlyphLab</span>
          </button>
          <div className="gl-mode-tabs" role="tablist" aria-label="Workspace">
            <button type="button" role="tab" aria-selected={false} className="gl-mode-tab" onClick={() => onSwitchToStudio(graph)}>
              Stage
            </button>
            <button type="button" role="tab" aria-selected className="gl-mode-tab active">
              Graph
            </button>
          </div>
        </div>

        <div className="gl-nav-center">
          <div className="gl-tool-group">
            <button type="button" className="gl-nav-btn" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(35, z - 15))}>
              <ZoomOut size={14} />
            </button>
            <button type="button" className="gl-nav-zoom-readout" onClick={() => setZoom(91)}>
              {zoom}%
            </button>
            <button type="button" className="gl-nav-btn" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(180, z + 15))}>
              <ZoomIn size={14} />
            </button>
          </div>
          <span className="gl-nav-sep" />
          <div className="gl-tool-group">
            <button type="button" className="gl-nav-btn" aria-label="Undo" disabled={history.length === 0} onClick={undo}>
              <Undo2 size={14} />
            </button>
            <button type="button" className="gl-nav-btn" aria-label="Redo" disabled={redoStack.length === 0} onClick={redo}>
              <Redo2 size={14} />
            </button>
            <button
              type="button"
              className="gl-nav-btn"
              aria-label="Duplicate selected node"
              title="Duplicate node (Ctrl/Cmd + D)"
              disabled={!selectedNodeId}
              onClick={duplicateSelectedNode}
            >
              <Copy size={14} />
            </button>
          </div>
        </div>

        <div className="gl-nav-right">
          <button type="button" className="gl-cta-btn" onClick={() => setToast("Graph ready locally.")}>
            <Share2 size={13} />
            <span>Share</span>
          </button>
          <button type="button" className="gl-nav-btn" aria-label="Menu" onClick={() => onSwitchToStudio(graph)}>
            <Menu size={15} />
          </button>
        </div>
      </header>

      <div className="gl-workspace">
        {/* FLOW LEFT EFFECTS PANEL */}
        {leftCollapsed ? (
          <div className="gl-rail-collapsed-bar">
            <button
              type="button"
              className="gl-icon-btn"
              title={`Show ${leftPanel === "effects" ? "Effects" : "Styles"} panel`}
              aria-label={`Show ${leftPanel === "effects" ? "Effects" : "Styles"} panel`}
              onClick={() => setLeftCollapsed(false)}
            >
              <ChevronRight size={15} />
            </button>
          </div>
        ) : (
          <aside
            className={`gl-left-rail fl-effects-rail ${leftExpanded ? "is-expanded" : ""} ${mobileEffectsOpen ? "is-mobile-open" : ""}`}
            style={leftExpanded ? undefined : { width: `min(${leftWidth}px, max(240px, 30vw))` }}
            aria-label="Graph effects and styles"
          >
            <div
              className="gl-rail-resizer"
              onPointerDown={(e) => {
                if (leftExpanded) return;
                const startX = e.clientX;
                const startW = leftWidth;
                const onMove = (ev: PointerEvent) => {
                  setLeftWidth(Math.max(240, Math.min(440, startW + (ev.clientX - startX))));
                };
                const onUp = () => {
                  window.removeEventListener("pointermove", onMove);
                  window.removeEventListener("pointerup", onUp);
                };
                window.addEventListener("pointermove", onMove);
                window.addEventListener("pointerup", onUp);
              }}
            />

            <div className="gl-rail-header">
              <div className="fl-panel-tabs" role="tablist" aria-label="Graph library">
                <button
                  type="button"
                  role="tab"
                  aria-selected={leftPanel === "effects"}
                  className={`fl-panel-tab ${leftPanel === "effects" ? "active" : ""}`}
                  onClick={() => setLeftPanel("effects")}
                >
                  Effects
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={leftPanel === "styles"}
                  className={`fl-panel-tab ${leftPanel === "styles" ? "active" : ""}`}
                  onClick={() => setLeftPanel("styles")}
                >
                  Styles
                </button>
              </div>
              <div className="gl-rail-actions">
                <button
                  type="button"
                  className="gl-icon-btn"
                  title={leftExpanded ? "Restore panel width" : "Expand panel width"}
                  aria-label={leftExpanded ? "Restore panel width" : "Expand panel width"}
                  onClick={() => setLeftExpanded((ex) => !ex)}
                >
                  {leftExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                </button>
                <button
                  type="button"
                  className="gl-icon-btn"
                  title="Collapse Effects panel"
                  aria-label="Collapse Effects panel"
                  onClick={() => {
                    if (mobileEffectsOpen) setMobileEffectsOpen(false);
                    else setLeftCollapsed(true);
                  }}
                >
                  <ChevronLeft size={14} />
                </button>
              </div>
            </div>

            <label className="gl-search-wrap fl-picker-search">
              <Search size={14} aria-hidden="true" />
              <input
                type="search"
                aria-label={`Search ${leftPanel}`}
                placeholder={`Search ${leftPanel}…`}
                value={leftPanel === "effects" ? effectSearch : styleSearch}
                onChange={(event) =>
                  leftPanel === "effects"
                    ? setEffectSearch(event.target.value)
                    : setStyleSearch(event.target.value)
                }
              />
              {(leftPanel === "effects" ? effectSearch : styleSearch) && (
                <button
                  type="button"
                  className="gl-clear-x"
                  aria-label={`Clear ${leftPanel} search`}
                  onClick={() => leftPanel === "effects" ? setEffectSearch("") : setStyleSearch("")}
                >
                  <X size={13} />
                </button>
              )}
            </label>

            <div className="gl-rail-scroll">
              {leftPanel === "effects"
                ? filteredEffectGroups.length > 0
                  ? filteredEffectGroups.map((group) => (
                    <section key={group.group} className="gl-cat-block">
                      <h3 className="gl-cat-heading">{group.group.toUpperCase()}</h3>
                      <div className="fl-picker-grid">
                        {group.items.map((fx) => (
                          <div key={fx.id} className="gl-style-card">
                            <button
                              type="button"
                              className="gl-style-card-btn fl-name-card"
                              draggable
                              onDragStart={(e) => {
                                e.dataTransfer.setData("application/x-gl-effect", JSON.stringify(fx));
                                e.dataTransfer.effectAllowed = "copy";
                              }}
                              onClick={() => addEffectNode(fx)}
                            >
                              <span className="gl-style-name">{fx.label}</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>
                  ))
                  : <div className="gl-empty-state">No effects match “{effectSearch}”.</div>
                : filteredStyleGroups.length > 0
                  ? filteredStyleGroups.map((group) => (
                    <section key={group.id} className="gl-cat-block">
                      <h3 className="gl-cat-heading">{group.label}</h3>
                      <div className="fl-picker-grid">
                        {group.items.map((style) => (
                          <div key={style.id} className="gl-style-card">
                            <button
                              type="button"
                              className="gl-style-card-btn fl-name-card"
                              draggable
                              title={`Add ${style.name} style node`}
                              onDragStart={(e) => {
                                e.dataTransfer.setData("application/x-gl-style", style.id);
                                e.dataTransfer.effectAllowed = "copy";
                              }}
                              onClick={() => handleAddNode(style.id)}
                            >
                              <span className="gl-style-name">{style.name}</span>
                              {(style.isNew || style.isNewThisWeek) && (
                                <span className="fl-style-new-badge">NEW</span>
                              )}
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>
                  ))
                  : <div className="gl-empty-state">No styles match “{styleSearch}”.</div>}
            </div>

            <div className="fl-rail-footer">
              {leftPanel === "effects"
                ? "Drag onto canvas or click to add an effect node"
                : "Drag onto canvas or click to add a style node"}
            </div>
          </aside>
        )}

        {/* DOT-GRID NODE STAGE */}
        <main
          ref={stageRef}
          className="fl-stage"
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleGraphDrop}
          onPointerDown={(e) => {
            if (e.target !== e.currentTarget && !(e.target as HTMLElement).classList.contains("fl-canvas-layer")) return;
            setSelectedNodeId(null);
            setSelectedEdgeId(null);
            setRatioPopNodeId(null);
            const sx = e.clientX;
            const sy = e.clientY;
            const ox = pan.x;
            const oy = pan.y;
            const onMove = (ev: PointerEvent) => setPan({ x: ox + (ev.clientX - sx), y: oy + (ev.clientY - sy) });
            const onUp = () => {
              window.removeEventListener("pointermove", onMove);
              window.removeEventListener("pointerup", onUp);
            };
            window.addEventListener("pointermove", onMove);
            window.addEventListener("pointerup", onUp);
          }}
          onPointerMove={(e) => {
            if (!wiringFrom || !stageRef.current) return;
            const rect = stageRef.current.getBoundingClientRect();
            const s = zoom / 100;
            setWireCursor({
              x: (e.clientX - rect.left - pan.x) / s,
              y: (e.clientY - rect.top - pan.y) / s,
            });
          }}
          onPointerUp={(e) => {
            if (wiringFrom) {
              const targetNodeId = document
                .elementFromPoint(e.clientX, e.clientY)
                ?.closest<HTMLElement>("[data-node-id]")?.dataset.nodeId;
              if (targetNodeId && targetNodeId !== wiringFrom.nodeId) {
                connectNodes(wiringFrom.nodeId, targetNodeId);
              }
              setWiringFrom(null);
            }
          }}
        >
          <div
            className="fl-canvas-layer"
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom / 100})` }}
          >
            {/* CUBIC BEZIER EDGES */}
            <svg className="fl-edges-svg" width="4000" height="3000" viewBox="0 0 4000 3000">
              {graph.edges.map((edge) => {
                const src = graph.nodes.find((n) => n.id === edge.source);
                const tgt = graph.nodes.find((n) => n.id === edge.target);
                if (!src || !tgt) return null;
                const p1 = getPortPos(src, "out", edge.sourcePort);
                const p2 = getPortPos(tgt, "in", edge.targetPort);
                const dx = Math.max(60, Math.abs(p2.x - p1.x) * 0.5);
                const d = `M ${p1.x} ${p1.y} C ${p1.x + dx} ${p1.y}, ${p2.x - dx} ${p2.y}, ${p2.x} ${p2.y}`;
                const isSel = selectedEdgeId === edge.id;
                const srcPortDef = FLOW_NODE_DEFINITIONS[src.kind].outputs.find(
                  (p) => p.id === (edge.sourcePort ?? getDefaultOutputPortId(src.kind))
                );
                const portType = srcPortDef?.type ?? "image";
                return (
                  <g key={edge.id}>
                    <path
                      d={d}
                      className="fl-edge-hit"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedEdgeId(edge.id);
                        setSelectedNodeId(null);
                      }}
                    />
                    <path d={d} className={`fl-edge-path fl-edge--${portType} ${isSel ? "selected" : ""}`} />
                  </g>
                );
              })}
              {wiringFrom && (
                <path
                  d={`M ${wiringFrom.x} ${wiringFrom.y} C ${wiringFrom.x + 80} ${wiringFrom.y}, ${wireCursor.x - 80} ${wireCursor.y}, ${wireCursor.x} ${wireCursor.y}`}
                  className={`fl-edge-path preview fl-edge--${wiringFrom.portType}`}
                />
              )}
            </svg>

            {/* NODES */}
            {graph.nodes.map((node) => {
              const isSelected = selectedNodeId === node.id;
              const nodeDef = FLOW_NODE_DEFINITIONS[node.kind];
              const incomingCount = graph.edges.filter((edge) => edge.target === node.id).length;
              return (
                <div
                  key={node.id}
                  data-node-id={node.id}
                  className={`fl-node fl-node--${node.kind} ${isSelected ? "is-selected" : ""} ${node.muted ? "is-muted" : ""}`}
                  style={{
                    left: node.x,
                    top: node.y,
                    width: node.width ?? NODE_WIDTH,
                    height: node.height,
                  }}
                  onPointerDown={(e) => dragNode(node.id, e)}
                >
                  {/* Multi-socket typed input ports */}
                  {nodeDef.inputs.map((portDef, idx) => {
                    const portPosY = 92 + idx * 44;
                    const portConnections = graph.edges.filter(
                      (edge) =>
                        edge.target === node.id &&
                        (edge.targetPort ?? getDefaultInputPortId(node.kind)) === portDef.id
                    ).length;
                    return (
                      <Fragment key={`in-${portDef.id}`}>
                        <button
                          type="button"
                          style={{ top: portPosY }}
                          className={`fl-port fl-port-in fl-port--${portDef.type} nodrag ${wiringFrom && wiringFrom.nodeId !== node.id ? "is-connect-target" : ""}`}
                          title={`${portDef.label} (${portDef.type}) input`}
                          aria-label={`${portDef.label} input port, ${portConnections} connected`}
                          onPointerUp={(e) => {
                            e.stopPropagation();
                            if (wiringFrom && wiringFrom.nodeId !== node.id) {
                              connectNodes(wiringFrom.nodeId, node.id, wiringFrom.portId, portDef.id);
                            }
                            setWiringFrom(null);
                          }}
                        >
                          <Plus size={11} />
                        </button>
                        <span
                          style={{ top: portPosY }}
                          className={`fl-port-label fl-port-label-in fl-port-label--${portDef.type} ${portConnections > 0 ? "is-connected" : ""}`}
                        >
                          {portDef.label.toUpperCase()}
                        </span>
                      </Fragment>
                    );
                  })}

                  {/* Multi-socket typed output ports */}
                  {nodeDef.outputs.map((portDef, idx) => {
                    const portPosY = 92 + idx * 44;
                    const hasConn = graph.edges.some(
                      (edge) =>
                        edge.source === node.id &&
                        (edge.sourcePort ?? getDefaultOutputPortId(node.kind)) === portDef.id
                    );
                    return (
                      <Fragment key={`out-${portDef.id}`}>
                        <button
                          type="button"
                          style={{ top: portPosY }}
                          className={`fl-port fl-port-out fl-port--${portDef.type} nodrag`}
                          title={`Drag from ${portDef.label} (${portDef.type}) output`}
                          aria-label={`${portDef.label} output port`}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            const pos = getPortPos(node, "out", portDef.id);
                            setWiringFrom({
                              nodeId: node.id,
                              portId: portDef.id,
                              portType: portDef.type,
                              x: pos.x,
                              y: pos.y,
                            });
                            setWireCursor(pos);
                          }}
                        >
                          <ArrowRight size={13} />
                        </button>
                        <span
                          style={{ top: portPosY }}
                          className={`fl-port-label fl-port-label-out fl-port-label--${portDef.type} ${hasConn ? "is-connected" : ""}`}
                        >
                          {portDef.label.toUpperCase()}
                        </span>
                      </Fragment>
                    );
                  })}

                  {/* Node Header */}
                  <div className="fl-node__head">
                    <span className="fl-node__grip" title="Drag to move">
                      <GripVertical size={12} />
                    </span>
                    <select
                      className="fl-node__kind nodrag"
                      value={node.kind}
                      aria-label="Node type"
                      onChange={(e) => {
                        const nk = e.target.value as FlowNode["kind"];
                        pushGraph((prev) => ({
                          ...prev,
                          nodes: prev.nodes.map((n) =>
                            n.id === node.id
                              ? {
                                  ...n,
                                  kind: nk,
                                  styleId: nk === "style" ? n.styleId ?? "characters" : n.styleId,
                                  sourceType: nk === "source" ? n.sourceType ?? "Image" : n.sourceType,
                                  maskType: nk === "mask" ? n.maskType ?? "luminance" : n.maskType,
                                  mixOperation: nk === "mix" ? n.mixOperation ?? "mix" : n.mixOperation,
                                  multiMixMode: nk === "multiMix" ? n.multiMixMode ?? "bands" : n.multiMixMode,
                                  maskMathOp: nk === "maskMath" ? n.maskMathOp ?? "invert" : n.maskMathOp,
                                  outputRatio: nk === "output" ? n.outputRatio ?? "1:1" : n.outputRatio,
                                  outputWidth: nk === "output" ? n.outputWidth ?? 1000 : n.outputWidth,
                                  outputHeight: nk === "output" ? n.outputHeight ?? 1000 : n.outputHeight,
                                }
                              : n
                          ),
                        }));
                      }}
                    >
                      <option value="source">SOURCE</option>
                      <option value="style">STYLE</option>
                      {node.kind === "effect" && <option value="effect">EFFECT</option>}
                      <option value="mask">MASK</option>
                      <option value="mix">MIX</option>
                      <option value="multiMix">MULTI-MIX</option>
                      <option value="maskMath">MASK MATH</option>
                      <option value="output">OUTPUT</option>
                    </select>
                    {node.kind !== "source" && node.kind !== "output" && (
                      <button
                        type="button"
                        className={`fl-node__mute nodrag ${node.muted ? "is-muted" : ""}`}
                        title={node.muted ? "Unmute node (enable)" : "Mute / bypass node"}
                        onClick={() =>
                          pushGraph((prev) => ({
                            ...prev,
                            nodes: prev.nodes.map((n) =>
                              n.id === node.id ? { ...n, muted: !n.muted } : n
                            ),
                          }))
                        }
                      >
                        M
                      </button>
                    )}

                    {node.kind === "source" && (
                      <select
                        className="fl-node__pick nodrag"
                        value={node.sourceType ?? "Image"}
                        aria-label="Source type"
                        onChange={(e) =>
                          pushGraph((prev) => ({
                            ...prev,
                            nodes: prev.nodes.map((n) =>
                              n.id === node.id ? { ...n, sourceType: e.target.value as FlowSourceType } : n
                            ),
                          }))
                        }
                      >
                        <option value="Image">Image</option>
                        <option value="Video">Video</option>
                        <option value="Gradient">Gradient</option>
                      </select>
                    )}

                    {node.kind === "style" && (
                      <>
                        <select
                          className="fl-node__pick nodrag"
                          value={node.styleId ?? "characters"}
                          aria-label="Select style"
                          onChange={(e) =>
                            pushGraph((prev) => ({
                              ...prev,
                              nodes: prev.nodes.map((n) =>
                                n.id === node.id
                                  ? {
                                      ...n,
                                      styleId: e.target.value,
                                      styleConfig: { ...applyStyleDefaults(DEFAULT_STUDIO_STATE, e.target.value) },
                                    }
                                  : n
                              ),
                            }))
                          }
                        >
                          {STYLES_CATALOG.map((s) => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className={`fl-enable-dot nodrag ${node.styleEnabled !== false ? "on" : ""}`}
                          title="Enable / Bypass"
                          onClick={() =>
                            pushGraph((prev) => ({
                              ...prev,
                              nodes: prev.nodes.map((n) =>
                                n.id === node.id ? { ...n, styleEnabled: n.styleEnabled === false } : n
                              ),
                            }))
                          }
                        />
                      </>
                    )}

                    {node.kind === "effect" && node.effect && (
                      <>
                        <span className="fl-node__title">{node.effect.label}</span>
                        <button
                          type="button"
                          className={`fl-enable-dot nodrag ${node.effect.enabled ? "on" : ""}`}
                          title="Enable / Bypass"
                          onClick={() =>
                            pushGraph((prev) => ({
                              ...prev,
                              nodes: prev.nodes.map((n) =>
                                n.id === node.id && n.effect
                                  ? { ...n, effect: { ...n.effect, enabled: !n.effect.enabled } }
                                  : n
                              ),
                            }))
                          }
                        />
                      </>
                    )}

                    <button
                      type="button"
                      className="fl-node__resize nodrag"
                      aria-label={`Resize ${node.kind} node`}
                      title="Drag to resize node"
                      onPointerDown={(e) => resizeNode(node.id, e)}
                    />
                  </div>

                  {(node.kind === "style" || node.kind === "effect" || incomingCount > 1) && (
                    <div className="fl-mix nodrag">
                      {(node.kind === "style" || node.kind === "effect") && (
                        <>
                          <label>
                            Mix {node.mix ?? 100}%
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={node.mix ?? 100}
                              onPointerDown={() => {
                                mixEditRef.current = { nodeId: node.id, pointerActive: true, recorded: false };
                              }}
                              onPointerUp={() => {
                                if (mixEditRef.current?.nodeId === node.id) mixEditRef.current = null;
                              }}
                              onPointerCancel={() => {
                                if (mixEditRef.current?.nodeId === node.id) mixEditRef.current = null;
                              }}
                              onChange={(event) => {
                                const mix = Number(event.target.value);
                                const edit = mixEditRef.current;
                                if (edit?.nodeId === node.id && edit.pointerActive) {
                                  if (!edit.recorded) {
                                    setHistory((items) => [...items.slice(-39), graph]);
                                    setRedoStack([]);
                                    edit.recorded = true;
                                  }
                                } else {
                                  setHistory((items) => [...items.slice(-39), graph]);
                                  setRedoStack([]);
                                }
                                pushGraph(
                                  (prev) => ({
                                    ...prev,
                                    nodes: prev.nodes.map((item) => item.id === node.id ? { ...item, mix } : item),
                                  }),
                                  false
                                );
                              }}
                            />
                          </label>
                          <select
                            aria-label="Blend with input"
                            value={node.mixBlend ?? "source-over"}
                            onChange={(event) => {
                              const mixBlend = event.target.value as GlobalCompositeOperation;
                              pushGraph((prev) => ({
                                ...prev,
                                nodes: prev.nodes.map((item) => item.id === node.id ? { ...item, mixBlend } : item),
                              }));
                            }}
                          >
                            {FLOW_MIX_MODES.map((mode) => (
                              <option key={mode} value={mode}>{mode === "source-over" ? "normal" : mode}</option>
                            ))}
                          </select>
                        </>
                      )}
                      {incomingCount > 1 && (
                        <label>
                          Layers
                          <select
                            aria-label="Layer blend mode"
                            value={node.mergeBlend ?? "source-over"}
                            onChange={(event) => {
                              const mergeBlend = event.target.value as GlobalCompositeOperation;
                              pushGraph((prev) => ({
                                ...prev,
                                nodes: prev.nodes.map((item) => item.id === node.id ? { ...item, mergeBlend } : item),
                              }));
                            }}
                          >
                            {FLOW_MIX_MODES.map((mode) => (
                              <option key={mode} value={mode}>{mode === "source-over" ? "normal" : mode}</option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>
                  )}

                  {/* SOURCE BODY */}
                  {node.kind === "source" && (
                    <div className="fl-node__body">
                      <div className="fl-node__preview-wrap">
                        <canvas
                          ref={(el) => { sourceCanvasRefs.current[node.id] = el; }}
                          className="fl-node__preview"
                        />
                        <button
                          type="button"
                          className="fl-preview-expand nodrag"
                          title="View full-size source image"
                          aria-label="View full-size source image"
                          onClick={() => setExpandedPreviewNodeId(node.id)}
                        >
                          <Maximize2 size={12} />
                        </button>
                      </div>
                      <button
                        type="button"
                        className="fl-options-toggle nodrag"
                        onClick={() =>
                          setGraph((prev) => ({
                            ...prev,
                            nodes: prev.nodes.map((n) => (n.id === node.id ? { ...n, optionsOpen: !n.optionsOpen } : n)),
                          }))
                        }
                      >
                        <span>Options</span>
                        <ChevronDown size={12} style={{ transform: node.optionsOpen ? "rotate(180deg)" : undefined }} />
                      </button>
                      {node.optionsOpen && (
                        <div className="fl-options-body nodrag">
                          <button
                            type="button"
                            className="fl-source-chip"
                            onClick={() => setSourcePickerNodeId((c) => (c === node.id ? null : node.id))}
                          >
                            <img src={sourceThumbUrls[node.id]} alt="" />
                            <span>{node.sourceName ?? LIBRARY_ITEMS[0].title}</span>
                            <ChevronRight size={12} />
                          </button>
                          {sourcePickerNodeId === node.id && (
                            <div className="fl-source-picker">
                              <button type="button" className="gl-secondary-btn full" onClick={() => fileInputRef.current?.click()}>
                                <Upload size={12} /> Upload Image
                              </button>
                              {LIBRARY_ITEMS.map((it) => (
                                <button
                                  key={it.id}
                                  type="button"
                                  className="fl-source-pick-item"
                                  onClick={() => {
                                    setLocalSourceItem(it);
                                    setSourceVersion((v) => v + 1);
                                    setGraph((prev) => ({
                                      ...prev,
                                      nodes: prev.nodes.map((n) =>
                                        n.id === node.id
                                          ? { ...n, sourceName: it.title, sourceItemId: it.id, sourceUrl: undefined }
                                          : n
                                      ),
                                    }));
                                    setSourcePickerNodeId(null);
                                  }}
                                >
                                  {it.title}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                      {node.optionsOpen && (
                        <div className="fl-options-body nodrag">
                          <SelectField
                            label="Image fit"
                            value={node.sourceImageFit ?? "Fill"}
                            options={["Fill", "Fit"]}
                            onChange={(sourceImageFit) =>
                              setGraph((prev) => ({
                                ...prev,
                                nodes: prev.nodes.map((n) =>
                                  n.id === node.id
                                    ? { ...n, sourceImageFit: sourceImageFit as FlowSourceImageFit }
                                    : n
                                ),
                              }))
                            }
                          />
                          <SelectField
                            label="Blend"
                            value={node.sourceBlendMode ?? "Normal"}
                            options={FLOW_SOURCE_BLEND_MODES}
                            onChange={(sourceBlendMode) =>
                              setGraph((prev) => ({
                                ...prev,
                                nodes: prev.nodes.map((n) =>
                                  n.id === node.id
                                    ? { ...n, sourceBlendMode: sourceBlendMode as FlowSourceBlendMode }
                                    : n
                                ),
                              }))
                            }
                          />
                          <SliderField
                            label="Opacity"
                            value={node.sourceOpacity ?? 100}
                            min={0}
                            max={100}
                            suffix="%"
                            onChange={(sourceOpacity) =>
                              setGraph((prev) => ({
                                ...prev,
                                nodes: prev.nodes.map((n) =>
                                  n.id === node.id ? { ...n, sourceOpacity } : n
                                ),
                              }))
                            }
                          />
                          <SliderField
                            label="Scale"
                            value={node.sourceScale ?? 100}
                            min={10}
                            max={200}
                            suffix="%"
                            onChange={(sourceScale) =>
                              setGraph((prev) => ({
                                ...prev,
                                nodes: prev.nodes.map((n) =>
                                  n.id === node.id ? { ...n, sourceScale } : n
                                ),
                              }))
                            }
                          />
                          <XYPadField
                            label="Position"
                            x={node.sourcePositionX ?? 50}
                            y={node.sourcePositionY ?? 50}
                            previewDataUrl={sourceThumbUrls[node.id]}
                            onChange={(sourcePositionX, sourcePositionY) =>
                              setGraph((prev) => ({
                                ...prev,
                                nodes: prev.nodes.map((n) =>
                                  n.id === node.id
                                    ? { ...n, sourcePositionX, sourcePositionY }
                                    : n
                                ),
                              }))
                            }
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* STYLE BODY */}
                  {node.kind === "style" && (
                    <div className="fl-node__body">
                      <div className="nodrag" style={{ marginBottom: 6 }}>
                        <SelectField
                          label="Stack Mode"
                          value={node.styleLayerMode ?? "replace"}
                          options={["replace", "overlay", "source-sample"]}
                          onChange={(val) =>
                            pushGraph((prev) => ({
                              ...prev,
                              nodes: prev.nodes.map((n) =>
                                n.id === node.id ? { ...n, styleLayerMode: val as FlowStyleLayerMode } : n
                              ),
                            }))
                          }
                        />
                      </div>
                      <button
                        type="button"
                        className="fl-options-toggle nodrag"
                        onClick={() =>
                          setGraph((prev) => ({
                            ...prev,
                            nodes: prev.nodes.map((n) => (n.id === node.id ? { ...n, optionsOpen: !n.optionsOpen } : n)),
                          }))
                        }
                      >
                        <span>Effect settings</span>
                        <ChevronDown size={12} style={{ transform: node.optionsOpen ? "rotate(180deg)" : undefined }} />
                      </button>
                      {node.optionsOpen && (() => {
                        const cfg = { ...DEFAULT_STUDIO_STATE, ...(node.styleConfig ?? {}) };
                        const patchStyle = (p: Partial<StudioState>) =>
                          setGraph((prev) => ({
                            ...prev,
                            nodes: prev.nodes.map((n) =>
                              n.id === node.id ? { ...n, styleConfig: { ...(n.styleConfig ?? {}), ...p } } : n
                            ),
                          }));
                        const tab = node.styleTab ?? "Characters";
                        const nodeEngine = getStyleById(node.styleId ?? "characters").engine;
                        const isToolEngine = nodeEngine === "retroman" || nodeEngine === "track";
                        return (
                          <div className="fl-options-body nodrag">
                            <div className="fl-inline-tabs">
                              {(["Backdrop", "Characters", "Depth", "Intensity", "Animation"] as const).map((t) => (
                                <button
                                  key={t}
                                  type="button"
                                  className={tab === t ? "active" : ""}
                                  onClick={() =>
                                    setGraph((prev) => ({
                                      ...prev,
                                      nodes: prev.nodes.map((n) => (n.id === node.id ? { ...n, styleTab: t } : n)),
                                    }))
                                  }
                                >
                                  {t === "Characters" && isToolEngine ? "Engine" : t}
                                </button>
                              ))}
                            </div>

                            {tab === "Backdrop" && (
                              <div className="fl-tab-controls">
                                <div className="gl-section-title">/ BACKDROP</div>
                                <SelectField
                                  label="Mode"
                                  value={cfg.backdropMode}
                                  options={["Blurred Image", "Solid Black", "Original Image", "None (Transparent)"]}
                                  onChange={(backdropMode) =>
                                    patchStyle({ backdropMode: backdropMode as StudioState["backdropMode"] })
                                  }
                                />
                                <SliderField
                                  label="Softness"
                                  value={cfg.backdropSoftness}
                                  min={0}
                                  max={60}
                                  suffix="px"
                                  onChange={(backdropSoftness) => patchStyle({ backdropSoftness })}
                                />
                                <SliderField
                                  label="Opacity"
                                  value={cfg.backdropOpacity}
                                  min={0}
                                  max={100}
                                  suffix="%"
                                  onChange={(backdropOpacity) => patchStyle({ backdropOpacity })}
                                />
                              </div>
                            )}
                            {tab === "Characters" && nodeEngine === "retroman" && (
                              <div className="fl-tab-controls">
                                <div className="gl-section-title">/ RETROMAN</div>
                                <RetromanControls state={cfg} patch={patchStyle} />
                              </div>
                            )}
                            {tab === "Characters" && nodeEngine === "track" && (
                              <div className="fl-tab-controls">
                                <div className="gl-section-title">/ IMAGE TRACK</div>
                                <ImageTrackControls state={cfg} patch={patchStyle} />
                              </div>
                            )}
                            {tab === "Characters" && !isToolEngine && (
                              <div className="fl-tab-controls">
                                <div className="gl-section-title">/ CHARACTERS</div>
                                <SliderField label="Font Size" value={cfg.fontSize} min={3} max={80} onChange={(fontSize) => patchStyle({ fontSize })} />
                                <SelectField
                                  label="Character Set"
                                  value={cfg.characterSetName}
                                  options={CHARACTER_SET_GROUPS.map((g) => ({ label: g.label, options: g.sets.map((s) => s.name) }))}
                                  onChange={(characterSetName) =>
                                    patchStyle({ characterSetName, customChars: ALL_CHARACTER_SETS[characterSetName] ?? cfg.customChars })
                                  }
                                />
                                <div className="gl-inline-field">
                                  <span className="gl-label">Chars</span>
                                  <input
                                    type="text"
                                    className="gl-text-input mono"
                                    value={cfg.customChars}
                                    onChange={(e) => patchStyle({ customChars: e.target.value })}
                                  />
                                </div>
                                <SelectField
                                  label="Letter Colour"
                                  value={cfg.characterColorMode}
                                  options={["Original Palette", "Ink"]}
                                  onChange={(characterColorMode) =>
                                    patchStyle({ characterColorMode: characterColorMode as StudioState["characterColorMode"] })
                                  }
                                />
                                {cfg.characterColorMode === "Ink" && (
                                  <ColorPickerField
                                    label="Ink"
                                    value={cfg.characterInk}
                                    onChange={(characterInk) => patchStyle({ characterInk })}
                                  />
                                )}
                                <SelectField
                                  label="Blend Mode"
                                  value={cfg.blendMode}
                                  options={["Normal", "Overlay", "Color Dodge", "Screen", "Lighter"]}
                                  onChange={(blendMode) => patchStyle({ blendMode: blendMode as StudioState["blendMode"] })}
                                />
                                <SliderField label="Char Opacity" value={cfg.charOpacity} min={0} max={100} suffix="%" onChange={(charOpacity) => patchStyle({ charOpacity })} />
                                <ToggleField label="Invert Mapping" checked={cfg.invertMapping} onChange={(invertMapping) => patchStyle({ invertMapping })} />
                                <ToggleField label="Dot Grid Overlay" checked={cfg.dotGridOverlay} onChange={(dotGridOverlay) => patchStyle({ dotGridOverlay })} />
                                <ToggleField label="Randomize Characters" checked={cfg.randomizeCharacters} onChange={(randomizeCharacters) => patchStyle({ randomizeCharacters })} />
                              </div>
                            )}
                            {tab === "Depth" && (
                              <div className="fl-tab-controls">
                                <div className="gl-notice-card">
                                  <p>DepthAI · Estimates local depth for parallax & fog.</p>
                                </div>
                                <ToggleField label="Depth Effects" checked={cfg.depthEnabled} onChange={(depthEnabled) => patchStyle({ depthEnabled })} />
                              </div>
                            )}
                            {tab === "Intensity" && (
                              <div className="fl-tab-controls">
                                <SliderField label="Coverage" value={cfg.coverage} min={0} max={100} suffix="%" onChange={(coverage) => patchStyle({ coverage })} />
                                <SliderField label="Hide shadows" value={cfg.hideShadows} min={0} max={60} suffix="%" onChange={(hideShadows) => patchStyle({ hideShadows })} />
                                <SliderField label="Brightness" value={cfg.brightness} min={-100} max={100} onChange={(brightness) => patchStyle({ brightness })} />
                                <SliderField label="Contrast" value={cfg.contrast} min={-100} max={100} onChange={(contrast) => patchStyle({ contrast })} />
                              </div>
                            )}
                            {tab === "Animation" && (
                              <div className="fl-tab-controls">
                                <ToggleField label="Animated" checked={cfg.animationEnabled} onChange={(animationEnabled) => patchStyle({ animationEnabled })} />
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* EFFECT NODE BODY */}
                  {node.kind === "effect" && node.effect && (
                    <div className="fl-node__body">
                      <button
                        type="button"
                        className="fl-options-toggle nodrag"
                        onClick={() =>
                          setGraph((prev) => ({
                            ...prev,
                            nodes: prev.nodes.map((n) => (n.id === node.id ? { ...n, optionsOpen: !n.optionsOpen } : n)),
                          }))
                        }
                      >
                        <span>Effect settings</span>
                        <ChevronDown size={12} style={{ transform: node.optionsOpen ? "rotate(180deg)" : undefined }} />
                      </button>
                      {node.optionsOpen && (
                        <div className="fl-options-body nodrag">
                          <FlowEffectSettings
                            effect={node.effect}
                            previewDataUrl={primarySourceThumbUrl}
                            onChange={(key, value) =>
                              setGraph((prev) => ({
                                ...prev,
                                nodes: prev.nodes.map((n) =>
                                  n.id === node.id && n.effect
                                    ? { ...n, effect: { ...n.effect, params: { ...n.effect.params, [key]: value } } }
                                    : n
                                ),
                              }))
                            }
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* MASK / FIELD BODY */}
                  {node.kind === "mask" && (
                    <div className="fl-node__body">
                      <div className="fl-node__preview-wrap">
                        <canvas
                          ref={(el) => { outputCanvasRefs.current[node.id] = el; }}
                          className="fl-node__preview"
                        />
                      </div>
                      <div className="fl-options-body nodrag">
                        <SelectField
                          label="Field Type"
                          value={node.maskType ?? "luminance"}
                          options={["luminance", "edge", "chroma", "voronoi", "subject", "radial", "linear", "noise", "checker"]}
                          onChange={(val) =>
                            pushGraph((prev) => ({
                              ...prev,
                              nodes: prev.nodes.map((n) =>
                                n.id === node.id ? { ...n, maskType: val as FlowMaskType } : n
                              ),
                            }))
                          }
                        />
                        {(node.maskType === "luminance" || node.maskType === "edge" || node.maskType === "noise" || node.maskType === "voronoi" || !node.maskType) && (
                          <>
                            <SliderField
                              label="Min"
                              value={node.maskConfig?.min ?? 40}
                              min={0}
                              max={100}
                              onChange={(min) =>
                                setGraph((prev) => ({
                                  ...prev,
                                  nodes: prev.nodes.map((n) =>
                                    n.id === node.id ? { ...n, maskConfig: { ...(n.maskConfig ?? {}), min } } : n
                                  ),
                                }))
                              }
                            />
                            <SliderField
                              label="Max"
                              value={node.maskConfig?.max ?? 100}
                              min={0}
                              max={100}
                              onChange={(max) =>
                                setGraph((prev) => ({
                                  ...prev,
                                  nodes: prev.nodes.map((n) =>
                                    n.id === node.id ? { ...n, maskConfig: { ...(n.maskConfig ?? {}), max } } : n
                                  ),
                                }))
                              }
                            />
                          </>
                        )}
                        {node.maskType === "chroma" && (
                          <>
                            <ColorPickerField
                              label="Target Color"
                              value={node.maskConfig?.colorHex ?? "#c9a45c"}
                              onChange={(colorHex) =>
                                setGraph((prev) => ({
                                  ...prev,
                                  nodes: prev.nodes.map((n) =>
                                    n.id === node.id ? { ...n, maskConfig: { ...(n.maskConfig ?? {}), colorHex } } : n
                                  ),
                                }))
                              }
                            />
                            <SliderField
                              label="Tolerance"
                              value={node.maskConfig?.tolerance ?? 35}
                              min={5}
                              max={100}
                              onChange={(tolerance) =>
                                setGraph((prev) => ({
                                  ...prev,
                                  nodes: prev.nodes.map((n) =>
                                    n.id === node.id ? { ...n, maskConfig: { ...(n.maskConfig ?? {}), tolerance } } : n
                                  ),
                                }))
                              }
                            />
                          </>
                        )}
                        {(node.maskType === "linear") && (
                          <>
                            <SliderField
                              label="Angle"
                              value={node.maskConfig?.angle ?? 0}
                              min={0}
                              max={360}
                              onChange={(angle) =>
                                setGraph((prev) => ({
                                  ...prev,
                                  nodes: prev.nodes.map((n) =>
                                    n.id === node.id ? { ...n, maskConfig: { ...(n.maskConfig ?? {}), angle } } : n
                                  ),
                                }))
                              }
                            />
                            <SliderField
                              label="Split"
                              value={node.maskConfig?.offset ?? 50}
                              min={0}
                              max={100}
                              onChange={(offset) =>
                                setGraph((prev) => ({
                                  ...prev,
                                  nodes: prev.nodes.map((n) =>
                                    n.id === node.id ? { ...n, maskConfig: { ...(n.maskConfig ?? {}), offset } } : n
                                  ),
                                }))
                              }
                            />
                          </>
                        )}
                        {(node.maskType === "radial" || node.maskType === "subject") && (
                          <SliderField
                            label="Radius"
                            value={node.maskConfig?.radius ?? 45}
                            min={5}
                            max={100}
                            onChange={(radius) =>
                              setGraph((prev) => ({
                                ...prev,
                                nodes: prev.nodes.map((n) =>
                                  n.id === node.id ? { ...n, maskConfig: { ...(n.maskConfig ?? {}), radius } } : n
                                ),
                              }))
                            }
                          />
                        )}
                        {(node.maskType === "checker" || node.maskType === "noise" || node.maskType === "edge" || node.maskType === "voronoi") && (
                          <SliderField
                            label="Scale"
                            value={node.maskConfig?.scale ?? 6}
                            min={1}
                            max={24}
                            onChange={(scale) =>
                              setGraph((prev) => ({
                                ...prev,
                                nodes: prev.nodes.map((n) =>
                                  n.id === node.id ? { ...n, maskConfig: { ...(n.maskConfig ?? {}), scale } } : n
                                ),
                              }))
                            }
                          />
                        )}
                        <SliderField
                          label="Feather"
                          value={node.maskConfig?.feather ?? 15}
                          min={0}
                          max={60}
                          onChange={(feather) =>
                            setGraph((prev) => ({
                              ...prev,
                              nodes: prev.nodes.map((n) =>
                                n.id === node.id ? { ...n, maskConfig: { ...(n.maskConfig ?? {}), feather } } : n
                              ),
                            }))
                          }
                        />
                        <ToggleField
                          label="Invert Mask"
                          checked={Boolean(node.maskConfig?.invert)}
                          onChange={(invert) =>
                            pushGraph((prev) => ({
                              ...prev,
                              nodes: prev.nodes.map((n) =>
                                n.id === node.id ? { ...n, maskConfig: { ...(n.maskConfig ?? {}), invert } } : n
                              ),
                            }))
                          }
                        />
                      </div>
                    </div>
                  )}

                  {/* MIX / COMPOSITE BODY */}
                  {node.kind === "mix" && (
                    <div className="fl-node__body">
                      <div className="fl-node__preview-wrap">
                        <canvas
                          ref={(el) => { outputCanvasRefs.current[node.id] = el; }}
                          className="fl-node__preview"
                        />
                      </div>
                      <div className="fl-options-body nodrag">
                        <SelectField
                          label="Blend"
                          value={node.mixOperation ?? "mix"}
                          options={["mix", "add", "multiply", "screen", "overlay", "difference", "darken", "lighten", "color-dodge"]}
                          onChange={(val) =>
                            pushGraph((prev) => ({
                              ...prev,
                              nodes: prev.nodes.map((n) =>
                                n.id === node.id ? { ...n, mixOperation: val as FlowMixOperation } : n
                              ),
                            }))
                          }
                        />
                        <SliderField
                          label="Factor"
                          value={node.mix ?? 100}
                          min={0}
                          max={100}
                          onChange={(mix) =>
                            setGraph((prev) => ({
                              ...prev,
                              nodes: prev.nodes.map((n) =>
                                n.id === node.id ? { ...n, mix } : n
                              ),
                            }))
                          }
                        />
                      </div>
                    </div>
                  )}

                  {/* MULTI-MIX / REGION ROUTER BODY */}
                  {node.kind === "multiMix" && (
                    <div className="fl-node__body">
                      <div className="fl-node__preview-wrap">
                        <canvas
                          ref={(el) => { outputCanvasRefs.current[node.id] = el; }}
                          className="fl-node__preview"
                        />
                      </div>
                      <div className="fl-options-body nodrag">
                        <SelectField
                          label="Region Driver"
                          value={node.multiMixMode ?? "bands"}
                          options={["bands", "radial", "linear", "voronoi", "checker", "mask"]}
                          onChange={(val) =>
                            pushGraph((prev) => ({
                              ...prev,
                              nodes: prev.nodes.map((n) =>
                                n.id === node.id ? { ...n, multiMixMode: val as FlowMultiMixDriver } : n
                              ),
                            }))
                          }
                        />
                        <SliderField
                          label="Feather"
                          value={node.multiMixFeather ?? 25}
                          min={0}
                          max={100}
                          onChange={(multiMixFeather) =>
                            setGraph((prev) => ({
                              ...prev,
                              nodes: prev.nodes.map((n) =>
                                n.id === node.id ? { ...n, multiMixFeather } : n
                              ),
                            }))
                          }
                        />
                        <SliderField
                          label="Variation"
                          value={node.multiMixSeed ?? 1}
                          min={1}
                          max={24}
                          onChange={(multiMixSeed) =>
                            setGraph((prev) => ({
                              ...prev,
                              nodes: prev.nodes.map((n) =>
                                n.id === node.id ? { ...n, multiMixSeed } : n
                              ),
                            }))
                          }
                        />
                      </div>
                    </div>
                  )}

                  {/* MASK MATH BODY */}
                  {node.kind === "maskMath" && (
                    <div className="fl-node__body">
                      <div className="fl-node__preview-wrap">
                        <canvas
                          ref={(el) => { outputCanvasRefs.current[node.id] = el; }}
                          className="fl-node__preview"
                        />
                      </div>
                      <div className="fl-options-body nodrag">
                        <SelectField
                          label="Operation"
                          value={node.maskMathOp ?? "invert"}
                          options={["invert", "multiply", "max", "subtract", "ramp", "feather"]}
                          onChange={(val) =>
                            pushGraph((prev) => ({
                              ...prev,
                              nodes: prev.nodes.map((n) =>
                                n.id === node.id ? { ...n, maskMathOp: val as FlowMaskMathOp } : n
                              ),
                            }))
                          }
                        />
                        <SliderField
                          label="Value / Cutoff"
                          value={node.maskMathValue ?? 50}
                          min={0}
                          max={100}
                          onChange={(maskMathValue) =>
                            setGraph((prev) => ({
                              ...prev,
                              nodes: prev.nodes.map((n) =>
                                n.id === node.id ? { ...n, maskMathValue } : n
                              ),
                            }))
                          }
                        />
                      </div>
                    </div>
                  )}

                  {/* OUTPUT BODY */}
                  {node.kind === "output" && (
                    <div className="fl-node__body">
                      <div className="fl-node__preview-wrap">
                        <canvas
                          ref={(el) => { outputCanvasRefs.current[node.id] = el; }}
                          className="fl-node__preview"
                        />
                        <button
                          type="button"
                          className="fl-preview-expand nodrag"
                          title="View full-resolution output"
                          aria-label="View full-resolution output"
                          onClick={() => setExpandedPreviewNodeId(node.id)}
                        >
                          <Maximize2 size={12} />
                        </button>
                      </div>
                      <div className="fl-node__size nodrag">
                        <button
                          type="button"
                          className="fl-ratio__btn"
                          onClick={() => {
                            setRatioPopNodeId((curr) => (curr === node.id ? null : node.id));
                            setCustomW(String(node.outputWidth ?? 1000));
                            setCustomH(String(node.outputHeight ?? 1000));
                          }}
                        >
                          <span>{node.outputRatio ?? "1:1"}</span>
                          <span>{node.outputWidth ?? 1000} × {node.outputHeight ?? 1000}</span>
                        </button>
                        {ratioPopNodeId === node.id && (
                          <div className="fl-ratio__pop">
                            <div className="fl-ratio-row-2">
                              {FLOW_OUTPUT_RATIOS.top.map((r) => (
                                <button
                                  key={r.label}
                                  type="button"
                                  className={node.outputRatio === r.ratio ? "active" : ""}
                                  onClick={() => {
                                    pushGraph((prev) => ({
                                      ...prev,
                                      nodes: prev.nodes.map((n) =>
                                        n.id === node.id ? { ...n, outputRatio: r.ratio, outputWidth: r.w, outputHeight: r.h } : n
                                      ),
                                    }));
                                    setRatioPopNodeId(null);
                                  }}
                                >
                                  {r.label}
                                </button>
                              ))}
                            </div>
                            <div className="fl-ratio-lbl">Landscape</div>
                            <div className="fl-ratio-grid-3">
                              {FLOW_OUTPUT_RATIOS.landscape.map((r) => (
                                <button
                                  key={r.label}
                                  type="button"
                                  className={node.outputRatio === r.ratio ? "active" : ""}
                                  onClick={() => {
                                    pushGraph((prev) => ({
                                      ...prev,
                                      nodes: prev.nodes.map((n) =>
                                        n.id === node.id ? { ...n, outputRatio: r.ratio, outputWidth: r.w, outputHeight: r.h } : n
                                      ),
                                    }));
                                    setRatioPopNodeId(null);
                                  }}
                                >
                                  {r.label}
                                </button>
                              ))}
                            </div>
                            <div className="fl-ratio-lbl">Portrait</div>
                            <div className="fl-ratio-grid-3">
                              {FLOW_OUTPUT_RATIOS.portrait.map((r) => (
                                <button
                                  key={r.label}
                                  type="button"
                                  className={node.outputRatio === r.ratio ? "active" : ""}
                                  onClick={() => {
                                    pushGraph((prev) => ({
                                      ...prev,
                                      nodes: prev.nodes.map((n) =>
                                        n.id === node.id ? { ...n, outputRatio: r.ratio, outputWidth: r.w, outputHeight: r.h } : n
                                      ),
                                    }));
                                    setRatioPopNodeId(null);
                                  }}
                                >
                                  {r.label}
                                </button>
                              ))}
                            </div>
                            <div className="fl-ratio-lbl">Exact size</div>
                            <div className="fl-ratio-exact">
                              <input type="number" value={customW} onChange={(e) => setCustomW(e.target.value)} aria-label="Width" />
                              <span>×</span>
                              <input type="number" value={customH} onChange={(e) => setCustomH(e.target.value)} aria-label="Height" />
                              <button
                                type="button"
                                onClick={() => {
                                  const w = Math.max(100, Math.min(4096, Number(customW) || 1000));
                                  const h = Math.max(100, Math.min(4096, Number(customH) || 1000));
                                  pushGraph((prev) => ({
                                    ...prev,
                                    nodes: prev.nodes.map((n) =>
                                      n.id === node.id ? { ...n, outputRatio: "Custom", outputWidth: w, outputHeight: h } : n
                                    ),
                                  }));
                                  setRatioPopNodeId(null);
                                }}
                              >
                                Set
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* FLOW BOTTOM ACTION BAR */}
          <nav className="action-bar fl-actions" aria-label="Graph actions">
            <div className="gl-export-anchor">
              <button
                type="button"
                className="gl-action-btn"
                onClick={() => setAddNodeMenuOpen((o) => !o)}
                title="Add any node (Shift+A)"
              >
                <Plus size={14} />
                <span>Add node</span>
              </button>
              {addNodeMenuOpen && (
                <div className="export-pop fl-add-pop" role="menu" aria-label="Add Graph Node">
                  <div className="export-pop-section">
                    <span className="export-pop-label">GENERATORS &amp; STYLIZE</span>
                    <div className="fl-add-list">
                      <button type="button" onClick={() => handleAddUtilityNode("source")}>
                        Source (Image / Video / Gradient)
                      </button>
                      <button type="button" onClick={() => { handleAddNode("characters"); setAddNodeMenuOpen(false); }}>
                        Style Node (ASCII / Dots / Track / Any)
                      </button>
                      <button type="button" onClick={() => handleAddUtilityNode("output")}>
                        Output Node
                      </button>
                    </div>
                  </div>
                  <div className="export-pop-section">
                    <span className="export-pop-label">COMPOSITORS (UNLIMITED MIXING)</span>
                    <div className="fl-add-list">
                      <button type="button" onClick={() => handleAddUtilityNode("mix")}>
                        Mix / Composite (A + B + Mask)
                      </button>
                      <button type="button" onClick={() => handleAddUtilityNode("multiMix")}>
                        Multi-Zone Router (4 Slots + Driver)
                      </button>
                    </div>
                  </div>
                  <div className="export-pop-section">
                    <span className="export-pop-label">MASKS &amp; SPATIAL FIELDS</span>
                    <div className="fl-add-list">
                      <button type="button" onClick={() => handleAddUtilityNode("mask", "luminance")}>
                        Luminance / Edge / Chroma Mask
                      </button>
                      <button type="button" onClick={() => handleAddUtilityNode("mask", "voronoi")}>
                        Voronoi / Noise / Checker Field
                      </button>
                      <button type="button" onClick={() => handleAddUtilityNode("mask", "radial")}>
                        Radial / Linear / Subject Field
                      </button>
                      <button type="button" onClick={() => handleAddUtilityNode("maskMath")}>
                        Mask Math (Invert / AND / OR / Feather)
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <button type="button" className="gl-action-btn" onClick={handleFitContent}>
              <span>Fit content</span>
            </button>
            <div className="gl-export-anchor">
              <button type="button" id="fl-btn-export" className="gl-action-export" onClick={() => setExportOpen((o) => !o)}>
                <Download size={14} />
                <span>Export</span>
              </button>
              {exportOpen && (
                <div className="export-pop" role="dialog" aria-label="Graph export options">
                  <div className="export-pop-section">
                    <span className="export-pop-label">FORMAT</span>
                    <div className="gl-export-grid-4">
                      {(["PNG", "JPG", "GIF", "MP4"] as ExportFormat[]).map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          className={`gl-exp-opt ${exportFormat === fmt ? "active" : ""}`}
                          onClick={() => setExportFormat(fmt)}
                        >
                          {fmt}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="export-pop-section">
                    <div className="gl-slider-head">
                      <span className="export-pop-label">RESOLUTION</span>
                      <span className="gl-readout">
                        {(primaryOutputNode?.outputWidth ?? 1000) * exportScale} × {(primaryOutputNode?.outputHeight ?? 1000) * exportScale} px
                      </span>
                    </div>
                    <div className="gl-export-grid-4">
                      {([1, 2, 3, 4] as ExportScale[]).map((sc) => (
                        <button
                          key={sc}
                          type="button"
                          className={`gl-exp-opt ${exportScale === sc ? "active" : ""}`}
                          onClick={() => setExportScale(sc)}
                        >
                          {sc}×
                        </button>
                      ))}
                    </div>
                  </div>
                  {(exportFormat === "GIF" || exportFormat === "MP4") && (
                    <div className="export-pop-section">
                      <span className="export-pop-label">DURATION</span>
                      <div className="gl-export-grid-3">
                        {([2, 4, 6] as ExportDuration[]).map((dur) => (
                          <button
                            key={dur}
                            type="button"
                            className={`gl-exp-opt ${exportDuration === dur ? "active" : ""}`}
                            onClick={() => setExportDuration(dur)}
                          >
                            {dur}s
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    className="gl-export-cta"
                    disabled={exportBusy}
                    onClick={async () => {
                      const outNode = primaryOutputNode;
                      if (!outNode) return;
                      const outW = outNode.outputWidth ?? 1000;
                      const outH = outNode.outputHeight ?? 1000;

                      if (exportFormat === "GIF" || exportFormat === "MP4") {
                        setExportBusy(true);
                        setExportOpen(false);
                        const abortController = exportFormat === "MP4" ? new AbortController() : null;
                        exportAbortRef.current = abortController;
                        const hasAnimatedNode = graph.nodes.some(
                          (n) =>
                            (n.kind === "style" && n.styleEnabled !== false && n.styleConfig?.animationEnabled) ||
                            (n.kind === "effect" && n.effect?.enabled && (n.effect.effectId === "glitch" || n.effect.effectId === "filmGrain"))
                        );
                        let staticCanvas: HTMLCanvasElement | null = null;
                        const renderAt = (tMs: number) => {
                          if (!hasAnimatedNode && staticCanvas) return staticCanvas;
                          const res = evaluateNodeChain(outNode.id, outW, outH, tMs);
                          staticCanvas = res;
                          return res;
                        };
                        try {
                          if (exportFormat === "GIF") {
                            const fps = GIF_EXPORT_FPS;
                            const frameCount = Math.max(2, exportDuration * fps);
                            const delayMs = Math.round(1000 / fps);
                            const maxSide = exportScale >= 2 ? 900 : 720;
                            const scale = Math.min(1, maxSide / Math.max(outW, outH));
                            const gifW = Math.max(2, Math.round(outW * scale));
                            const gifH = Math.max(2, Math.round(outH * scale));
                            const tempCanvas = document.createElement("canvas");
                            tempCanvas.width = gifW;
                            tempCanvas.height = gifH;
                            const ctx = tempCanvas.getContext("2d", { willReadFrequently: true })!;
                            setToast("Rendering Graph GIF · 0%");

                            await encodeGif(
                              frameCount,
                              delayMs,
                              gifW,
                              gifH,
                              async (index) => {
                                const frame = renderAt(index * delayMs);
                                ctx.fillStyle = "#0b0a09";
                                ctx.fillRect(0, 0, gifW, gifH);
                                ctx.imageSmoothingEnabled = true;
                                ctx.drawImage(frame, 0, 0, gifW, gifH);
                                return ctx.getImageData(0, 0, gifW, gifH).data;
                              },
                              "glyphlab-flow.gif",
                              (p) => setToast(`Rendering Graph GIF · ${Math.round(p * 100)}%`)
                            );
                            setToast(`Exported Graph GIF (${exportDuration}s)`);
                          } else if (exportFormat === "MP4") {
                            const targetMax = exportScale >= 2 ? 1280 : 960;
                            const scale = Math.min(exportScale, targetMax / Math.max(outW, outH));
                            const recW = Math.max(2, Math.round(outW * scale) & ~1);
                            const recH = Math.max(2, Math.round(outH * scale) & ~1);
                            setToast("Rendering Graph video · 0%");
                            const ext = await recordRenderedVideo({
                              width: recW,
                              height: recH,
                              durationMs: exportDuration * 1000,
                              filename: "glyphlab-flow",
                              renderFrame: (ctx, elapsedMs, w, h) => {
                                const frame = renderAt(elapsedMs);
                                ctx.imageSmoothingEnabled = true;
                                ctx.drawImage(frame, 0, 0, w, h);
                              },
                              onProgress: (p) => setToast(`Rendering Graph video · ${Math.round(p * 100)}%`),
                              signal: abortController?.signal,
                            });
                            setToast(
                              ext === "mp4"
                                ? `Exported Graph MP4 (${exportDuration}s)`
                                : "MP4 unsupported here — exported Graph WebM instead."
                            );
                          }
                        } catch (err) {
                          console.error("Export failed:", err);
                          setToast(
                            err instanceof DOMException && err.name === "AbortError"
                              ? "Graph video export canceled."
                              : err instanceof Error
                                ? err.message
                                : "Graph animated export failed"
                          );
                        } finally {
                          exportAbortRef.current = null;
                          setExportBusy(false);
                        }
                      } else {
                        const fullCanvas = evaluateNodeChain(outNode.id, outW, outH, 0);
                        setExportOpen(false);
                        void exportStudioOutput(fullCanvas, exportFormat, exportScale, studioState, "glyphlab-flow")
                          .then((actualScale) => setToast(
                            actualScale !== null && actualScale < exportScale
                              ? `Exported Graph ${exportFormat} (size capped to ${actualScale.toFixed(2)}×)`
                              : `Exported Graph ${exportFormat} (${exportScale}×)`
                          ))
                          .catch((error: unknown) => {
                            console.error("Export failed:", error);
                            setToast(error instanceof Error ? error.message : "Export failed.");
                          });
                      }
                    }}
                  >
                    <Download size={14} /> {exportBusy ? "Exporting..." : `Export ${exportFormat}`}
                  </button>
                </div>
              )}
            </div>
          </nav>

          {/* MOBILE FLOW ACTION BAR */}
          <div className="gl-mobile-bar fl-mobile-bar">
            <div className="gl-mobile-actions">
              <button type="button" onClick={() => setMobileEffectsOpen((o) => !o)}>
                <SlidersHorizontal size={13} />
                <span>{leftPanel === "effects" ? "Effects" : "Styles"}</span>
              </button>
              <button type="button" onClick={() => handleAddNode()}>
                <Plus size={13} />
                <span>Add node</span>
              </button>
              <button type="button" onClick={handleFitContent}>
                <span>Fit</span>
              </button>
              <button
                type="button"
                className="exp"
                onClick={() => {
                  const outNode = primaryOutputNode;
                  if (!outNode) return;
                  const fullCanvas = evaluateNodeChain(outNode.id, outNode.outputWidth ?? 1000, outNode.outputHeight ?? 1000);
                  void exportStudioOutput(fullCanvas, "PNG", 2, studioState, "glyphlab-flow")
                    .then((actualScale) => setToast(
                      actualScale !== null && actualScale < 2
                        ? `Exported Graph PNG (size capped to ${actualScale.toFixed(2)}×)`
                        : "Exported Graph PNG (2×)"
                    ))
                    .catch((error: unknown) => {
                      console.error("Export failed:", error);
                      setToast(error instanceof Error ? error.message : "Export failed.");
                    });
                }}
              >
                <Download size={13} />
                <span>Export</span>
              </button>
            </div>
          </div>
        </main>
      </div>

      {expandedPreviewNodeId && (() => {
        const previewNode = graph.nodes.find((node) => node.id === expandedPreviewNodeId);
        if (!previewNode) return null;
        const isSource = previewNode.kind === "source";
        const width = isSource
          ? "Full source resolution"
          : `${previewNode.outputWidth ?? 1000} × ${previewNode.outputHeight ?? 1000} px`;
        return (
          <div
            className="fl-full-preview"
            role="dialog"
            aria-modal="true"
            aria-label={isSource ? "Full-size source image" : "Full-resolution output image"}
            onPointerDown={(event) => {
              if (event.target === event.currentTarget) setExpandedPreviewNodeId(null);
            }}
          >
            <div className="fl-full-preview__panel">
              <div className="fl-full-preview__head">
                <div>
                  <strong>{isSource ? previewNode.sourceName ?? "Source image" : "Output preview"}</strong>
                  <span>{width}</span>
                </div>
                <button
                  type="button"
                  className="gl-icon-btn"
                  aria-label="Close full-size preview"
                  title="Close preview"
                  onClick={() => setExpandedPreviewNodeId(null)}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="fl-full-preview__canvas-wrap">
                <canvas ref={expandedPreviewCanvasRef} />
              </div>
              <div className="fl-full-preview__foot">Press Esc or click outside to close</div>
            </div>
          </div>
        );
      })()}

      {toast && (
        <div className="gl-toast" role="status">
          <Check size={14} />
          <span>{toast}</span>
          {exportBusy && exportFormat === "MP4" && (
            <button
              type="button"
              className="gl-toast-cancel"
              onClick={() => {
                exportAbortRef.current?.abort();
                setToast("Canceling Graph video export...");
              }}
            >
              Cancel
            </button>
          )}
        </div>
      )}
    </div>
  );
}
