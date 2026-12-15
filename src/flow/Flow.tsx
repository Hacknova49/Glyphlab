import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  GripVertical,
  Maximize2,
  Menu,
  Minimize2,
  Plus,
  Redo2,
  Share2,
  SlidersHorizontal,
  Undo2,
  Upload,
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
  STYLES_CATALOG,
  getStyleById,
} from "../studio/catalog";
import {
  applySingleFlowEffect,
  drawCoverImage,
  encodeGif,
  exportStudioOutput,
  GIF_EXPORT_FPS,
  loadLibrarySource,
  recordRenderedVideo,
  renderEffectThumbnail,
  renderStudioCanvas,
} from "../studio/renderer";
import { ColorPickerField, SelectField, SliderField, ToggleField, XYPadField } from "../studio/StudioControls";
import { ImageTrackControls, RetromanControls } from "../studio/RetroTrackControls";
import type {
  ExportDuration,
  ExportFormat,
  ExportScale,
  FlowEdge,
  FlowGraphState,
  FlowNode,
  FlowSourceType,
  LibraryItem,
  PostFXId,
  StudioState,
} from "../studio/types";

const NODE_WIDTH = 316;
const NODE_APPROX_HEIGHT = 320;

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
  onSwitchToStudio: () => void;
  onApplyStyleToStudio: (styleId: string) => void;
}) {
  const navigate = useNavigate();

  const [graph, setGraph] = useState<FlowGraphState>(() => ({
    nodes: DEFAULT_FLOW_GRAPH.nodes.map((n) =>
      n.kind === "style"
        ? { ...n, styleId: studioState.styleId, styleConfig: { ...studioState } }
        : n.kind === "source"
          ? { ...n, sourceName: activeLibraryItem.title }
          : { ...n }
    ),
    edges: [...DEFAULT_FLOW_GRAPH.edges],
  }));

  const [history, setHistory] = useState<FlowGraphState[]>([]);
  const [redoStack, setRedoStack] = useState<FlowGraphState[]>([]);
  const pushGraph = useCallback((updater: (prev: FlowGraphState) => FlowGraphState, record = true) => {
    setGraph((prev) => {
      const next = updater(prev);
      if (record) {
        setHistory((h) => [...h.slice(-39), prev]);
        setRedoStack([]);
      }
      return next;
    });
  }, []);

  const undo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const prev = h[h.length - 1];
      setGraph((curr) => {
        setRedoStack((r) => [...r, curr]);
        return prev;
      });
      return h.slice(0, -1);
    });
  }, []);

  const redo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const next = r[r.length - 1];
      setGraph((curr) => {
        setHistory((h) => [...h, curr]);
        return next;
      });
      return r.slice(0, -1);
    });
  }, []);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);

  // Pan & Zoom
  const [zoom, setZoom] = useState(91);
  const [pan, setPan] = useState({ x: 30, y: 20 });
  const stageRef = useRef<HTMLDivElement>(null);

  // Port wiring preview
  const [wiringFrom, setWiringFrom] = useState<{ nodeId: string; x: number; y: number } | null>(null);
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
  const exportAbortRef = useRef<AbortController | null>(null);
  const [sourcePickerNodeId, setSourcePickerNodeId] = useState<string | null>(null);
  const [localSourceItem, setLocalSourceItem] = useState<LibraryItem>(activeLibraryItem);
  const [localUploadUrl, setLocalUploadUrl] = useState<string | null>(uploadedUrl);
  const uploadedImgRef = useRef<HTMLImageElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [sourceVersion, setSourceVersion] = useState(0);
  const [thumbVersion, setThumbVersion] = useState(0);
  const handleSourceLoaded = useCallback(() => setSourceVersion((v) => v + 1), []);
  const handleThumbLoaded = useCallback(() => setThumbVersion((v) => v + 1), []);
  const [leftWidth, setLeftWidth] = useState(304);
  const [leftExpanded, setLeftExpanded] = useState(false);
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [mobileEffectsOpen, setMobileEffectsOpen] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Live effect thumbnails rendered on real sample photos
  const effectThumbs = useMemo(() => {
    const map: Record<string, string> = {};
    let idx = 0;
    const photoOrder = [4, 2, 8, 7, 1, 5, 10, 6, 9, 11, 12, 0, 3];
    FLOW_EFFECT_GROUPS.forEach((group) => {
      group.items.forEach((item) => {
        const sample = LIBRARY_ITEMS[photoOrder[idx % photoOrder.length]] ?? LIBRARY_ITEMS[0];
        map[item.id] = renderEffectThumbnail(item, sample, studioState, handleThumbLoaded);
        idx += 1;
      });
    });
    return map;
  }, [studioState, thumbVersion, handleThumbLoaded]);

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
      if (localUploadUrl && uploadedImgRef.current?.complete && uploadedImgRef.current.naturalWidth > 0) {
        return uploadedImgRef.current;
      }
      return loadLibrarySource(localSourceItem, handleSourceLoaded);
    },
    [localUploadUrl, localSourceItem, handleSourceLoaded]
  );

  // Small source preview data URL for XY pads
  const sourceThumbUrl = useMemo(() => {
    const src = getSourceImage();
    const c = document.createElement("canvas");
    c.width = 220;
    c.height = 150;
    const ctx = c.getContext("2d");
    if (ctx) drawCoverImage(ctx, src, 220, 150);
    return c.toDataURL("image/jpeg", 0.7);
  }, [getSourceImage, sourceVersion]);

  // Keyboard Delete/Backspace & Ctrl+Z
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if ((e.key === "Backspace" || e.key === "Delete") && (selectedNodeId || selectedEdgeId)) {
        e.preventDefault();
        if (selectedNodeId) {
          pushGraph((prev) => ({
            nodes: prev.nodes.filter((n) => n.id !== selectedNodeId),
            edges: prev.edges.filter((ed) => ed.source !== selectedNodeId && ed.target !== selectedNodeId),
          }));
          setSelectedNodeId(null);
        } else if (selectedEdgeId) {
          pushGraph((prev) => ({
            ...prev,
            edges: prev.edges.filter((ed) => ed.id !== selectedEdgeId),
          }));
          setSelectedEdgeId(null);
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedNodeId, selectedEdgeId, pushGraph, undo, redo]);

  // Evaluate graph from any node back to its Source chain
  const evaluateNodeChain = useCallback(
    (targetNodeId: string, outW: number, outH: number, timeMs = performance.now()): HTMLCanvasElement => {
      // Walk backwards via edges to build ordered chain
      const visited = new Set<string>();
      const chain: FlowNode[] = [];
      let currId: string | undefined = targetNodeId;
      while (currId && !visited.has(currId)) {
        visited.add(currId);
        const node = graph.nodes.find((n) => n.id === currId);
        if (!node) break;
        chain.unshift(node);
        const incoming = graph.edges.find((e) => e.target === currId);
        currId = incoming?.source;
      }

      const sourceNode = chain.find((n) => n.kind === "source") ?? graph.nodes.find((n) => n.kind === "source");
      const rawSrc = getSourceImage(sourceNode);

      const workCanvas = document.createElement("canvas");
      workCanvas.width = outW;
      workCanvas.height = outH;
      const ctx = workCanvas.getContext("2d", { willReadFrequently: true })!;
      drawCoverImage(ctx, rawSrc, outW, outH);

      let currentInput: HTMLCanvasElement | HTMLImageElement = workCanvas;

      for (const node of chain) {
        if (node.kind === "style" && node.styleEnabled !== false) {
          const st: StudioState = {
            ...applyStyleDefaults(DEFAULT_STUDIO_STATE, node.styleId ?? "characters"),
            ...(node.styleConfig ?? {}),
            styleId: node.styleId ?? "characters",
          };
          const nextCanvas = document.createElement("canvas");
          renderStudioCanvas(nextCanvas, currentInput, st, timeMs, null, {
            width: outW,
            height: outH,
            skipText: true,
          });
          currentInput = nextCanvas;
        } else if (node.kind === "effect" && node.effect && node.effect.enabled) {
          if (!(currentInput instanceof HTMLCanvasElement)) {
            const c = document.createElement("canvas");
            c.width = outW;
            c.height = outH;
            c.getContext("2d")!.drawImage(currentInput, 0, 0, outW, outH);
            currentInput = c;
          }
          applySingleFlowEffect(currentInput, node.effect, studioState, timeMs);
        }
      }

      if (currentInput instanceof HTMLCanvasElement) return currentInput;
      return workCanvas;
    },
    [graph, getSourceImage, studioState]
  );

  const outputCanvasRefs = useRef<Record<string, HTMLCanvasElement | null>>({});
  const sourceCanvasRefs = useRef<Record<string, HTMLCanvasElement | null>>({});

  // Render all Source & Output previews whenever graph changes (at exact export proportion)
  useEffect(() => {
    graph.nodes.forEach((n) => {
      if (n.kind === "source") {
        const el = sourceCanvasRefs.current[n.id];
        if (el) {
          el.width = 280;
          el.height = 240;
          const ctx = el.getContext("2d");
          if (ctx) drawCoverImage(ctx, getSourceImage(n), 280, 240);
        }
      } else if (n.kind === "output") {
        const el = outputCanvasRefs.current[n.id];
        if (el) {
          const outW = n.outputWidth ?? 1000;
          const outH = n.outputHeight ?? 1000;
          const w = 320;
          const h = Math.max(140, Math.min(380, Math.round(w * (outH / Math.max(1, outW)))));
          const rendered = evaluateNodeChain(n.id, outW, outH, 0);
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

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / scale;
      const dy = (ev.clientY - startY) / scale;
      setGraph((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, x: origX + dx, y: origY + dy } : n)),
      }));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  // Fit Content
  const handleFitContent = () => {
    const stage = stageRef.current;
    if (!stage || graph.nodes.length === 0) return;
    const rect = stage.getBoundingClientRect();
    const minX = Math.min(...graph.nodes.map((n) => n.x));
    const minY = Math.min(...graph.nodes.map((n) => n.y));
    const maxX = Math.max(...graph.nodes.map((n) => n.x + NODE_WIDTH));
    const maxY = Math.max(...graph.nodes.map((n) => n.y + NODE_APPROX_HEIGHT));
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
      const parsed = JSON.parse(effectPayload) as { id: string; label: string; category: "Colour" | "Blur & Lens" | "Post FX"; defaults: Record<string, number | string | boolean> };
      const newNode: FlowNode = {
        id: `fx-${Date.now()}`,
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
        id: `style-${Date.now()}`,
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
      const pos = getVisibleSpawnPos();
      const newNode: FlowNode = {
        id: `fx-${Date.now()}`,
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
      pushGraph((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }));
      setSelectedNodeId(newNode.id);
      setMobileEffectsOpen(false);
      setToast(`Added ${fx.label} node — wire its ports to apply`);
    },
    [getVisibleSpawnPos, pushGraph]
  );

  // Spawn Style node via Add node button
  const handleAddNode = () => {
    const newNode: FlowNode = {
      id: `style-${Date.now()}`,
      kind: "style",
      x: 420 + (graph.nodes.length % 4) * 35,
      y: 440 + (graph.nodes.length % 3) * 30,
      optionsOpen: true,
      styleId: "characters",
      styleTab: "Characters",
      styleEnabled: true,
      styleConfig: { ...DEFAULT_STUDIO_STATE },
    };
    pushGraph((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }));
    setSelectedNodeId(newNode.id);
  };

  // Port screen-coordinate helper (in graph coordinates)
  const getPortPos = (node: FlowNode, side: "in" | "out") => ({
    x: side === "in" ? node.x : node.x + NODE_WIDTH,
    y: node.y + 130,
  });

  const primaryOutputNode = graph.nodes.find((n) => n.kind === "output");

  return (
    <div className="gl-app">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="gl-sr-hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            const url = URL.createObjectURL(f);
            setLocalUploadUrl(url);
            setSourceVersion((v) => v + 1);
            pushGraph((prev) => ({
              ...prev,
              nodes: prev.nodes.map((n) => (n.kind === "source" ? { ...n, sourceName: f.name } : n)),
            }));
          }
          e.target.value = "";
        }}
      />
      {localUploadUrl && (
        <img ref={uploadedImgRef} src={localUploadUrl} alt="" className="gl-sr-hidden" onLoad={() => setSourceVersion((v) => v + 1)} />
      )}

      {/* FLOW TOP NAVBAR */}
      <header className="spatial-navbar">
        <div className="gl-nav-left">
          <button type="button" className="gl-brand" onClick={() => navigate("/")}>
            <span>GlyphLab</span>
          </button>
          <div className="gl-mode-tabs" role="tablist" aria-label="Workspace">
            <button type="button" role="tab" aria-selected={false} className="gl-mode-tab" onClick={onSwitchToStudio}>
              Studio
            </button>
            <button type="button" role="tab" aria-selected className="gl-mode-tab active">
              Flow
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
          </div>
        </div>

        <div className="gl-nav-right">
          <button type="button" className="gl-cta-btn" onClick={() => setToast("Flow graph ready locally.")}>
            <Share2 size={13} />
            <span>Share</span>
          </button>
          <button type="button" className="gl-nav-btn" aria-label="Menu" onClick={onSwitchToStudio}>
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
              title="Show Effects panel"
              aria-label="Show Effects panel"
              onClick={() => setLeftCollapsed(false)}
            >
              <ChevronRight size={15} />
            </button>
          </div>
        ) : (
          <aside
            className={`gl-left-rail fl-effects-rail ${leftExpanded ? "is-expanded" : ""} ${mobileEffectsOpen ? "is-mobile-open" : ""}`}
            style={leftExpanded ? undefined : { width: leftWidth }}
            aria-label="Effects panel"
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
              <span className="gl-rail-title">Effects</span>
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

            <div className="gl-rail-scroll">
              {FLOW_EFFECT_GROUPS.map((group) => (
                <section key={group.group} className="gl-cat-block">
                  <h3 className="gl-cat-heading">{group.group.toUpperCase()}</h3>
                  <div className="gl-style-grid">
                    {group.items.map((fx) => (
                      <div key={fx.id} className="gl-style-card">
                        <button
                          type="button"
                          className="gl-style-card-btn fl-effect-card-btn"
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData("application/x-gl-effect", JSON.stringify(fx));
                            e.dataTransfer.effectAllowed = "copy";
                          }}
                          onClick={() => addEffectNode(fx)}
                        >
                          <div className="gl-style-thumb-wrap">
                            <img
                              src={effectThumbs[fx.id]}
                              alt={fx.label}
                              className="gl-style-thumb"
                              loading="lazy"
                            />
                          </div>
                          <span className="gl-style-name">{fx.label}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>

            <div className="fl-rail-footer">Drag onto canvas or click to add a node</div>
          </aside>
        )}

        {/* DOT-GRID NODE STAGE */}
        <main
          ref={stageRef}
          className="fl-stage"
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleGraphDrop}
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              setZoom((z) => Math.max(35, Math.min(180, z - Math.sign(e.deltaY) * 8)));
            }
          }}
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
          onPointerUp={() => {
            if (wiringFrom) setWiringFrom(null);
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
                const p1 = getPortPos(src, "out");
                const p2 = getPortPos(tgt, "in");
                const dx = Math.max(60, Math.abs(p2.x - p1.x) * 0.5);
                const d = `M ${p1.x} ${p1.y} C ${p1.x + dx} ${p1.y}, ${p2.x - dx} ${p2.y}, ${p2.x} ${p2.y}`;
                const isSel = selectedEdgeId === edge.id;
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
                    <path d={d} className={`fl-edge-path ${isSel ? "selected" : ""}`} />
                  </g>
                );
              })}
              {wiringFrom && (
                <path
                  d={`M ${wiringFrom.x} ${wiringFrom.y} C ${wiringFrom.x + 80} ${wiringFrom.y}, ${wireCursor.x - 80} ${wireCursor.y}, ${wireCursor.x} ${wireCursor.y}`}
                  className="fl-edge-path preview"
                />
              )}
            </svg>

            {/* NODES */}
            {graph.nodes.map((node) => {
              const isSelected = selectedNodeId === node.id;
              return (
                <div
                  key={node.id}
                  className={`fl-node fl-node--${node.kind} ${isSelected ? "is-selected" : ""}`}
                  style={{ left: node.x, top: node.y, width: NODE_WIDTH }}
                  onPointerDown={(e) => dragNode(node.id, e)}
                >
                  {/* Input Port (9x9 sharp square) */}
                  {node.kind !== "source" && (
                    <button
                      type="button"
                      className="fl-port fl-port-in nodrag"
                      title="Input port"
                      aria-label="Input port"
                      onPointerUp={(e) => {
                        e.stopPropagation();
                        if (wiringFrom && wiringFrom.nodeId !== node.id) {
                          const newEdge: FlowEdge = {
                            id: `e-${wiringFrom.nodeId}-${node.id}-${Date.now()}`,
                            source: wiringFrom.nodeId,
                            target: node.id,
                          };
                          pushGraph((prev) => ({
                            ...prev,
                            edges: [...prev.edges.filter((ed) => ed.target !== node.id), newEdge],
                          }));
                        }
                        setWiringFrom(null);
                      }}
                    />
                  )}

                  {/* Output Port (9x9 sharp square) */}
                  {node.kind !== "output" && (
                    <button
                      type="button"
                      className="fl-port fl-port-out nodrag"
                      title="Drag to connect"
                      aria-label="Output port"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        const pos = getPortPos(node, "out");
                        setWiringFrom({ nodeId: node.id, x: pos.x, y: pos.y });
                        setWireCursor(pos);
                      }}
                    />
                  )}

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
                      <option value="output">OUTPUT</option>
                      {node.kind === "effect" && <option value="effect">EFFECT</option>}
                    </select>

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
                  </div>

                  {/* SOURCE BODY */}
                  {node.kind === "source" && (
                    <div className="fl-node__body">
                      <canvas
                        ref={(el) => { sourceCanvasRefs.current[node.id] = el; }}
                        className="fl-node__preview"
                      />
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
                            <img src={sourceThumbUrl} alt="" />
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
                                    setLocalUploadUrl(null);
                                    setLocalSourceItem(it);
                                    setSourceVersion((v) => v + 1);
                                    setGraph((prev) => ({
                                      ...prev,
                                      nodes: prev.nodes.map((n) => (n.id === node.id ? { ...n, sourceName: it.title } : n)),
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
                    </div>
                  )}

                  {/* STYLE BODY */}
                  {node.kind === "style" && (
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
                        <span>Options</span>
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
                              {(["Characters", "Depth", "Intensity", "Animation"] as const).map((t) => (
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
                        <span>Options</span>
                        <ChevronDown size={12} style={{ transform: node.optionsOpen ? "rotate(180deg)" : undefined }} />
                      </button>
                      {node.optionsOpen && (() => {
                        const fx = node.effect!;
                        const setParam = (key: string, val: number | string | boolean) =>
                          setGraph((prev) => ({
                            ...prev,
                            nodes: prev.nodes.map((n) =>
                              n.id === node.id && n.effect
                                ? { ...n, effect: { ...n.effect, params: { ...n.effect.params, [key]: val } } }
                                : n
                            ),
                          }));
                        return (
                          <div className="fl-options-body nodrag">
                            {"positionX" in fx.params && (
                              <XYPadField
                                label="Position"
                                x={Number(fx.params.positionX ?? 50)}
                                y={Number(fx.params.positionY ?? 50)}
                                previewDataUrl={sourceThumbUrl}
                                onChange={(px, py) => {
                                  setParam("positionX", px);
                                  setParam("positionY", py);
                                }}
                              />
                            )}
                            {"centerX" in fx.params && (
                              <XYPadField
                                label="Center"
                                x={Number(fx.params.centerX ?? 50)}
                                y={Number(fx.params.centerY ?? 50)}
                                previewDataUrl={sourceThumbUrl}
                                onChange={(px, py) => {
                                  setParam("centerX", px);
                                  setParam("centerY", py);
                                }}
                              />
                            )}
                            {Object.entries(fx.params).map(([k, v]) => {
                              if (k === "positionX" || k === "positionY" || k === "centerX" || k === "centerY") return null;
                              if (typeof v === "number") {
                                const isFraction = k === "midtone" || k === "gamma" || k === "gain";
                                const isDecimal = k === "animationSpeed";
                                const min =
                                  k === "vibrance"
                                    ? -100
                                    : k === "hue"
                                      ? -180
                                      : k === "lift"
                                        ? -40
                                        : isFraction
                                          ? 0.4
                                          : k === "whitePoint"
                                            ? 130
                                            : 0;
                                const max =
                                  k === "maxObjects"
                                    ? 120
                                    : k === "boundSize"
                                      ? 300
                                      : k === "animationSpeed"
                                        ? 3
                                        : k === "saturation"
                                    ? 200
                                    : k === "hue"
                                      ? 180
                                      : k === "angle"
                                        ? 360
                                        : isFraction
                                          ? 2.2
                                          : k === "offset"
                                            ? 25
                                            : k === "blackPoint"
                                              ? 120
                                              : k === "whitePoint"
                                                ? 255
                                                : 100;
                                return (
                                  <SliderField
                                    key={k}
                                    label={k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())}
                                    value={v}
                                    min={min}
                                    max={max}
                                    step={isFraction ? 0.05 : isDecimal ? 0.1 : 1}
                                    onChange={(nv) => setParam(k, nv)}
                                  />
                                );
                              }
                              if (typeof v === "boolean") {
                                if (k !== "showCoordinates" && k !== "showTrails") return null;
                                return (
                                  <ToggleField
                                    key={k}
                                    label={k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())}
                                    checked={v}
                                    onChange={(nv) => setParam(k, nv)}
                                  />
                                );
                              }
                              if (typeof v === "string" && v.startsWith("#")) {
                                return <ColorPickerField key={k} label="Colour" value={v} onChange={(c) => setParam(k, c)} />;
                              }
                              if (typeof v === "string") {
                                return (
                                  <SelectField
                                    key={k}
                                    label={k.replace(/^./, (c) => c.toUpperCase())}
                                    value={v}
                                    options={
                                      k === "shape"
                                        ? ["Round", "Rectangular"]
                                        : k === "lineStyle"
                                          ? ["Straight", "Curved", "Snake", "Lightning"]
                                        : k === "colour"
                                          ? ["From image", "Black", "White"]
                                          : ["Dots", "Squares", "Lines"]
                                    }
                                    onChange={(nv) => setParam(k, nv)}
                                  />
                                );
                              }
                              return null;
                            })}
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* OUTPUT BODY */}
                  {node.kind === "output" && (
                    <div className="fl-node__body">
                      <canvas
                        ref={(el) => { outputCanvasRefs.current[node.id] = el; }}
                        className="fl-node__preview"
                      />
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
          <nav className="action-bar fl-actions" aria-label="Flow actions">
            <button type="button" className="gl-action-btn" onClick={handleAddNode}>
              <Plus size={14} />
              <span>Add node</span>
            </button>
            <button type="button" className="gl-action-btn" onClick={handleFitContent}>
              <span>Fit content</span>
            </button>
            <div className="gl-export-anchor">
              <button type="button" id="fl-btn-export" className="gl-action-export" onClick={() => setExportOpen((o) => !o)}>
                <Download size={14} />
                <span>Export</span>
              </button>
              {exportOpen && (
                <div className="export-pop" role="dialog" aria-label="Flow export options">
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
                            setToast("Rendering Flow GIF · 0%");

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
                              (p) => setToast(`Rendering Flow GIF · ${Math.round(p * 100)}%`)
                            );
                            setToast(`Exported Flow GIF (${exportDuration}s)`);
                          } else if (exportFormat === "MP4") {
                            const targetMax = exportScale >= 2 ? 1280 : 960;
                            const scale = Math.min(exportScale, targetMax / Math.max(outW, outH));
                            const recW = Math.max(2, Math.round(outW * scale) & ~1);
                            const recH = Math.max(2, Math.round(outH * scale) & ~1);
                            setToast("Rendering Flow video · 0%");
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
                              onProgress: (p) => setToast(`Rendering Flow video · ${Math.round(p * 100)}%`),
                              signal: abortController?.signal,
                            });
                            setToast(
                              ext === "mp4"
                                ? `Exported Flow MP4 (${exportDuration}s)`
                                : "MP4 unsupported here — exported Flow WebM instead."
                            );
                          }
                        } catch (err) {
                          console.error("Export failed:", err);
                          setToast(
                            err instanceof DOMException && err.name === "AbortError"
                              ? "Flow video export canceled."
                              : "Flow animated export failed"
                          );
                        } finally {
                          exportAbortRef.current = null;
                          setExportBusy(false);
                        }
                      } else {
                        const fullCanvas = evaluateNodeChain(outNode.id, outW, outH, 0);
                        exportStudioOutput(fullCanvas, exportFormat, exportScale, studioState, "glyphlab-flow");
                        setExportOpen(false);
                        setToast(`Exported Flow ${exportFormat} (${exportScale}×)`);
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
                <span>Effects</span>
              </button>
              <button type="button" onClick={handleAddNode}>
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
                  exportStudioOutput(fullCanvas, "PNG", 2, studioState, "glyphlab-flow");
                  setToast("Exported Flow PNG (2×)");
                }}
              >
                <Download size={13} />
                <span>Export</span>
              </button>
            </div>
          </div>
        </main>
      </div>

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
                setToast("Canceling Flow video export...");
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
