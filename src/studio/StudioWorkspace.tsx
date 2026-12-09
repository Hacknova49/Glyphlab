import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Crop,
  Download,
  Droplet,
  Eye,
  FolderOpen,
  HelpCircle,
  Layers,
  LayoutGrid,
  Maximize2,
  Menu,
  Minimize2,
  Paintbrush,
  Pencil,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Search,
  Share2,
  Shuffle,
  Sparkles,
  Star,
  Sun,
  Trash2,
  Type,
  Undo2,
  Upload,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  ALL_CHARACTER_SETS,
  applyStyleDefaults,
  CHARACTER_SET_GROUPS,
  COLOR_BLEND_MODES,
  COLOR_PRESET_PILLS,
  createTextLayer,
  decodeShareState,
  DEFAULT_STUDIO_STATE,
  DITHER_ALGORITHMS,
  DITHER_PALETTES,
  encodeShareState,
  FONT_GROUPS,
  GENERATIVE_CATEGORIES,
  GENERATIVE_EFFECTS,
  getStyleById,
  GRADIENT_MAP_NAMES,
  LIBRARY_ITEMS,
  PHOTO_FILTERS,
  POST_FX_LIST,
  STYLE_CATEGORIES,
  STYLES_CATALOG,
  VISUALIZE_MOCKUPS,
} from "./catalog";
import {
  drawCoverImage,
  encodeGif,
  exportStudioOutput,
  GIF_EXPORT_FPS,
  loadLibrarySource,
  prepareCroppedColorSource,
  recordCanvasVideo,
  renderStudioCanvas,
  renderStyleThumbnail,
} from "./renderer";
import {
  ColorPickerField,
  PostFXPopover,
  SelectField,
  SliderField,
  ToggleField,
  XYPadField,
} from "./StudioControls";
import type {
  BackdropMode,
  CharBlendMode,
  ColorBlendMode,
  ExportDuration,
  ExportFormat,
  ExportScale,
  LeftExploreTab,
  LeftRailMode,
  LibraryItem,
  MaskTool,
  MosaicTileShape,
  PostFXId,
  PostFXParams,
  PropertyTab,
  StudioState,
  WorkspaceMode,
} from "./types";
import { FlowWorkspace } from "./FlowWorkspace";

const SUBJECT_NAMES = ["Jules", "Marcus", "Noah", "Yuki"] as const;

interface StudioVariant {
  id: string;
  label: string;
  styleName: string;
  state: StudioState;
  thumb: string;
}

export function StudioWorkspace({ initialMode = "studio" }: { initialMode?: WorkspaceMode }) {
  const location = useLocation();
  const navigate = useNavigate();

  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>(initialMode);
  const [state, setState] = useState<StudioState>(() => {
    const params = new URLSearchParams(location.search);
    const decoded = decodeShareState(params.get("r"));
    if (decoded?.styleId) {
      return { ...applyStyleDefaults(DEFAULT_STUDIO_STATE, decoded.styleId), ...decoded };
    }
    return DEFAULT_STUDIO_STATE;
  });

  // Undo/Redo history
  const [history, setHistory] = useState<StudioState[]>([]);
  const [redoStack, setRedoStack] = useState<StudioState[]>([]);
  const lastHistoryPushRef = useRef<number>(0);

  const commitState = useCallback((updater: (prev: StudioState) => StudioState, immediate = false) => {
    setState((prev) => {
      const next = updater(prev);
      const now = Date.now();
      if (immediate || now - lastHistoryPushRef.current > 450) {
        setHistory((h) => [...h.slice(-39), prev]);
        setRedoStack([]);
        lastHistoryPushRef.current = now;
      }
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const prev = h[h.length - 1];
      setState((curr) => {
        setRedoStack((r) => [...r, curr]);
        return prev;
      });
      return h.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const next = r[r.length - 1];
      setState((curr) => {
        setHistory((h) => [...h, curr]);
        return next;
      });
      return r.slice(0, -1);
    });
  }, []);

  // Source image / video
  const [activeLibraryItem, setActiveLibraryItem] = useState<LibraryItem>(() => {
    const params = new URLSearchParams(location.search);
    return params.get("demo") === "1" ? LIBRARY_ITEMS[0] : LIBRARY_ITEMS[1];
  });
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [uploadedIsVideo, setUploadedIsVideo] = useState(false);
  const [sourceVersion, setSourceVersion] = useState(0);
  const [thumbVersion, setThumbVersion] = useState(0);
  const handleSourceLoaded = useCallback(() => setSourceVersion((v) => v + 1), []);
  const handleThumbLoaded = useCallback(() => setThumbVersion((v) => v + 1), []);
  const uploadedImgRef = useRef<HTMLImageElement>(null);
  const uploadedVideoRef = useRef<HTMLVideoElement>(null);

  // Canvases
  const mainCanvasRef = useRef<HTMLCanvasElement>(null);
  const beforeCanvasRef = useRef<HTMLCanvasElement>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskDrawingRef = useRef<{ active: boolean; startX: number; startY: number; lastX: number; lastY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
  });
  const [maskRevision, setMaskRevision] = useState(0);

  // UI chrome state
  const [zoom, setZoom] = useState(100);
  const [leftWidth, setLeftWidth] = useState(304);
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [leftExpanded, setLeftExpanded] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [leftRailMode, setLeftRailMode] = useState<LeftRailMode>("Realtime");
  const [leftExploreTab, setLeftExploreTab] = useState<LeftExploreTab>("Explore");
  const [styleSearch, setStyleSearch] = useState("");
  const [mobileCategory, setMobileCategory] = useState("All");
  const [activePropertyTab, setActivePropertyTab] = useState<PropertyTab>("Engine");
  const [variants, setVariants] = useState<StudioVariant[]>([]);
  const [variantsPanelOpen, setVariantsPanelOpen] = useState(false);
  const [activeVariantId, setActiveVariantId] = useState<string | null>(null);
  const [variantNameInput, setVariantNameInput] = useState("");
  const [editingVariantId, setEditingVariantId] = useState<string | null>(null);
  const [editingVariantLabel, setEditingVariantLabel] = useState("");
  const [openPostFXPopover, setOpenPostFXPopover] = useState<PostFXId | null>(null);
  const [selectedLightId, setSelectedLightId] = useState<string | null>(null);
  const [depthNoticeDismissed, setDepthNoticeDismissed] = useState(false);

  // Generative tab UI state
  const [genCategory, setGenCategory] = useState("All");
  const [genSearch, setGenSearch] = useState("");
  const [genSubject, setGenSubject] = useState<(typeof SUBJECT_NAMES)[number]>("Jules");
  const [genPrompt, setGenPrompt] = useState("");
  const [selectedGenId, setSelectedGenId] = useState<string | null>(null);

  // Compare mode
  const [compareMode, setCompareMode] = useState(false);
  const [compareSplit, setCompareSplit] = useState(50);
  const compareDraggingRef = useRef(false);

  // Modals / Popovers / Drawers
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [tempCrop, setTempCrop] = useState(state.crop);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [visualizeOpen, setVisualizeOpen] = useState(false);
  const [visualizeCategory, setVisualizeCategory] = useState<string>("All");
  const [selectedMockupId, setSelectedMockupId] = useState(VISUALIZE_MOCKUPS[0].id);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>("PNG");
  const [exportScale, setExportScale] = useState<ExportScale>(2);
  const [exportDuration, setExportDuration] = useState<ExportDuration>(4);
  const [exportBusy, setExportBusy] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [infoModal, setInfoModal] = useState<{ title: string; body: string } | null>(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  // Favorites
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("am_favorites") || "[]");
    } catch {
      return [];
    }
  });
  const [toast, setToast] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const lightPadRef = useRef<HTMLDivElement>(null);
  const draggingLightIdRef = useRef<string | null>(null);
  const draggingTextRef = useRef<{
    id: string;
    mode: "move" | "resize";
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origSize: number;
  } | null>(null);

  // Precomputed thumbnail cache for styles
  const styleThumbs = useMemo(() => {
    const map: Record<string, string> = {};
    STYLES_CATALOG.forEach((s) => {
      map[s.id] = renderStyleThumbnail(s.id, handleThumbLoaded);
    });
    return map;
  }, [thumbVersion, handleThumbLoaded]);

  // Active source element
  const getActiveSource = useCallback((): HTMLImageElement | HTMLVideoElement | HTMLCanvasElement => {
    if (uploadedUrl) {
      if (uploadedIsVideo && uploadedVideoRef.current && uploadedVideoRef.current.readyState >= 2) {
        return uploadedVideoRef.current;
      }
      if (!uploadedIsVideo && uploadedImgRef.current && uploadedImgRef.current.complete && uploadedImgRef.current.naturalWidth > 0) {
        return uploadedImgRef.current;
      }
    }
    return loadLibrarySource(activeLibraryItem, handleSourceLoaded);
  }, [uploadedUrl, uploadedIsVideo, activeLibraryItem, handleSourceLoaded]);

  // Small preview data URL for XY pads
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState<string>("");
  useEffect(() => {
    const src = getActiveSource();
    const c = document.createElement("canvas");
    c.width = 220;
    c.height = 160;
    const ctx = c.getContext("2d");
    if (ctx) drawCoverImage(ctx, src, 220, 160);
    setSourcePreviewUrl(c.toDataURL("image/jpeg", 0.7));
  }, [getActiveSource, sourceVersion]);

  // Snapshot live 16:10 thumbnail for a user-created variant
  const captureVariantThumb = useCallback(
    (targetState: StudioState): string => {
      const src = getActiveSource();
      const c = document.createElement("canvas");
      c.width = 224;
      c.height = 140;
      renderStudioCanvas(
        c,
        src,
        {
          ...targetState,
          animationEnabled: false,
          depthEnabled: false,
        },
        0
      );
      return c.toDataURL("image/jpeg", 0.84);
    },
    [getActiveSource]
  );

  const createVariant = (customLabel?: string) => {
    const label = (customLabel ?? variantNameInput).trim() || `Variant ${String(variants.length + 1).padStart(2, "0")}`;
    const snapshot: StudioState = JSON.parse(JSON.stringify(state));
    const newVariant: StudioVariant = {
      id: `var-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      styleName: getStyleById(state.styleId).name,
      state: snapshot,
      thumb: captureVariantThumb(snapshot),
    };
    setVariants((prev) => [...prev, newVariant]);
    setActiveVariantId(newVariant.id);
    setVariantNameInput("");
    setVariantsPanelOpen(true);
    setToast(`Created "${label}"`);
  };

  const applyVariant = (variant: StudioVariant) => {
    setActiveVariantId(variant.id);
    const cloned: StudioState = JSON.parse(JSON.stringify(variant.state));
    commitState(() => cloned, true);
  };

  const updateVariantFromCurrent = (id: string) => {
    const snapshot: StudioState = JSON.parse(JSON.stringify(state));
    const thumb = captureVariantThumb(snapshot);
    const styleName = getStyleById(state.styleId).name;
    setVariants((prev) =>
      prev.map((v) => (v.id === id ? { ...v, state: snapshot, styleName, thumb } : v))
    );
    setActiveVariantId(id);
    setToast("Updated variant with current look");
  };

  const commitRenameVariant = (id: string) => {
    const trimmed = editingVariantLabel.trim();
    if (trimmed) {
      setVariants((prev) => prev.map((v) => (v.id === id ? { ...v, label: trimmed } : v)));
    }
    setEditingVariantId(null);
    setEditingVariantLabel("");
  };

  const deleteVariant = (id: string) => {
    setVariants((prev) => prev.filter((v) => v.id !== id));
    if (activeVariantId === id) setActiveVariantId(null);
    if (editingVariantId === id) setEditingVariantId(null);
  };

  // Main render loop
  useEffect(() => {
    if (workspaceMode !== "studio") return;
    const canvas = mainCanvasRef.current;
    if (!canvas) return;
    let raf = 0;
    let last = 0;
    const isAnimated = state.animationEnabled || state.depthEnabled || (uploadedUrl && uploadedIsVideo);

    const tick = (now = performance.now()) => {
      if (isAnimated && now - last < 1000 / 30) {
        raf = requestAnimationFrame(tick);
        return;
      }
      last = now;
      const src = getActiveSource();
      renderStudioCanvas(canvas, src, state, now, maskCanvasRef.current);

      if (compareMode && beforeCanvasRef.current) {
        const bc = beforeCanvasRef.current;
        bc.width = canvas.width;
        bc.height = canvas.height;
        const prep = prepareCroppedColorSource(src, { ...DEFAULT_STUDIO_STATE, crop: state.crop }, canvas.width, canvas.height);
        bc.getContext("2d")?.drawImage(prep, 0, 0);
      }

      if (isAnimated) raf = requestAnimationFrame(tick);
    };

    tick();
    return () => cancelAnimationFrame(raf);
  }, [workspaceMode, state, getActiveSource, sourceVersion, maskRevision, compareMode, uploadedUrl, uploadedIsVideo]);

  // Toast auto-dismiss
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(""), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Keyboard shortcuts (Ctrl+Z / Ctrl+Shift+Z / Delete text)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !inInput) {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y" && !inInput) {
        e.preventDefault();
        handleRedo();
      } else if (e.key === "Escape") {
        setExportOpen(false);
        setMenuOpen(false);
        setOpenPostFXPopover(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleUndo, handleRedo]);

  // File upload handler
  const loadUploadedFile = useCallback((file: File) => {
    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
      setToast("Please drop an image or video file.");
      return;
    }
    setUploadedUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    setUploadedIsVideo(file.type.startsWith("video/"));
    setSourceVersion((v) => v + 1);
    setLibraryOpen(false);
    setToast(`Loaded ${file.name}`);
  }, []);

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) loadUploadedFile(f);
    e.target.value = "";
  };

  // Drag-and-drop & paste support
  useEffect(() => {
    const onDragOver = (e: DragEvent) => e.preventDefault();
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      const f = e.dataTransfer?.files?.[0];
      if (f) loadUploadedFile(f);
    };
    const onPaste = (e: ClipboardEvent) => {
      const f = Array.from(e.clipboardData?.files ?? []).find((x) => x.type.startsWith("image/"));
      if (f) loadUploadedFile(f);
    };
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
      window.removeEventListener("paste", onPaste);
    };
  }, [loadUploadedFile]);

  const activeStyle = useMemo(() => getStyleById(state.styleId), [state.styleId]);

  const selectStyle = (styleId: string) => {
    commitState((prev) => applyStyleDefaults(prev, styleId), true);
  };

  const toggleFavorite = (styleId: string) => {
    setFavorites((prev) => {
      const next = prev.includes(styleId) ? prev.filter((id) => id !== styleId) : [...prev, styleId];
      localStorage.setItem("am_favorites", JSON.stringify(next));
      return next;
    });
  };

  // Bottom bar actions: Inspire, Restyle, Shuffle
  const handleInspire = () => {
    const nextIdx = (LIBRARY_ITEMS.findIndex((i) => i.id === activeLibraryItem.id) + 1) % LIBRARY_ITEMS.length;
    const nextItem = LIBRARY_ITEMS[nextIdx];
    setUploadedUrl(null);
    setUploadedIsVideo(false);
    setActiveLibraryItem(nextItem);
    setSourceVersion((v) => v + 1);
    selectStyle(nextItem.recommendedStyleId);
    setToast(`Inspired: ${nextItem.title} · ${getStyleById(nextItem.recommendedStyleId).name}`);
  };

  const handleRestyle = () => {
    const curIdx = STYLES_CATALOG.findIndex((s) => s.id === state.styleId);
    const step = 1 + Math.floor(Math.random() * 7);
    const next = STYLES_CATALOG[(curIdx + step) % STYLES_CATALOG.length];
    selectStyle(next.id);
    setToast(`Restyled: ${next.name}`);
  };

  const handleShuffle = () => {
    const nextIdx = (LIBRARY_ITEMS.findIndex((i) => i.id === activeLibraryItem.id) + 1) % LIBRARY_ITEMS.length;
    const nextItem = LIBRARY_ITEMS[nextIdx];
    setUploadedUrl(null);
    setUploadedIsVideo(false);
    setActiveLibraryItem(nextItem);
    setSourceVersion((v) => v + 1);
    setToast(`Shuffled image: ${nextItem.title}`);
  };

  const handleShareUrl = async () => {
    const r = encodeShareState(state);
    const url = `${window.location.origin}/app?r=${encodeURIComponent(r)}&demo=1`;
    window.history.replaceState(null, "", `/app?r=${encodeURIComponent(r)}&demo=1`);
    try {
      await navigator.clipboard.writeText(url);
      setToast("Share URL copied to clipboard.");
    } catch {
      setToast("Share URL updated in address bar.");
    }
  };

  // Animated export (GIF / MP4)
  const seekVideoTo = (video: HTMLVideoElement, time: number) =>
    new Promise<void>((resolve) => {
      const onSeeked = () => {
        video.removeEventListener("seeked", onSeeked);
        resolve();
      };
      video.addEventListener("seeked", onSeeked);
      video.currentTime = time;
    });

  const isVideoSource = Boolean(uploadedUrl && uploadedIsVideo);
  const isAnimatedScene = state.animationEnabled || state.depthEnabled || isVideoSource;

  const handleAnimatedExport = async () => {
    const main = mainCanvasRef.current;
    if (!main || exportBusy) return;
    setExportBusy(true);
    setExportOpen(false);
    const durationMs = exportDuration * 1000;
    const baseName = `ascii-magic-${state.styleId}`;

    try {
      if (exportFormat === "GIF") {
        const fps = GIF_EXPORT_FPS;
        const frameCount = Math.max(2, Math.round(fps * exportDuration));
        const delayMs = Math.round(1000 / fps);
        const src = getActiveSource();
        const videoEl = isVideoSource ? uploadedVideoRef.current : null;
        const scale = Math.min(1, 720 / main.width);
        const w = Math.round(main.width * scale);
        const h = Math.round(main.height * scale);
        const exp = document.createElement("canvas");
        const wasPlaying = videoEl ? !videoEl.paused : false;
        if (videoEl) videoEl.pause();
        setToast(`Rendering GIF · 0%`);
        await encodeGif(
          frameCount,
          delayMs,
          w,
          h,
          async (i) => {
            if (videoEl && isFinite(videoEl.duration) && videoEl.duration > 0) {
              await seekVideoTo(videoEl, Math.min(videoEl.duration - 0.05, (i / frameCount) * videoEl.duration));
            }
            renderStudioCanvas(exp, src, state, i * delayMs, maskCanvasRef.current, { width: w, height: h });
            const ctx = exp.getContext("2d", { willReadFrequently: true })!;
            return ctx.getImageData(0, 0, w, h).data;
          },
          `${baseName}-anim.gif`,
          (p) => setToast(`Rendering GIF · ${Math.round(p * 100)}%`)
        );
        if (videoEl && wasPlaying) videoEl.play().catch(() => undefined);
        setToast(`Exported GIF (${frameCount} frames, ${exportDuration}s)`);
      } else if (exportFormat === "MP4") {
        setToast(`Recording video · 0%`);
        const ext = await recordCanvasVideo(main, durationMs, `${baseName}-anim`, (p) =>
          setToast(`Recording video · ${Math.round(p * 100)}%`)
        );
        if (ext === "mp4") {
          setToast(`Exported MP4 (${exportDuration}s)`);
        } else {
          setToast("MP4 unsupported here — exported WebM instead.");
        }
      }
    } catch {
      setToast("Animated export failed.");
    } finally {
      setExportBusy(false);
    }
  };

  // Add Text Layer
  const handleAddText = () => {    const id = `txt-${Date.now()}`;
    const layer = createTextLayer(id);
    commitState(
      (prev) => ({
        ...prev,
        textLayers: [...prev.textLayers, layer],
        activeTextId: id,
      }),
      true
    );
    setActivePropertyTab("Text");
    setRightCollapsed(false);
  };

  const activeTextLayer = useMemo(
    () => state.textLayers.find((t) => t.id === state.activeTextId) ?? state.textLayers[0] ?? null,
    [state.textLayers, state.activeTextId]
  );

  const updateActiveText = (patch: Partial<NonNullable<typeof activeTextLayer>>) => {
    if (!activeTextLayer) return;
    commitState((prev) => ({
      ...prev,
      textLayers: prev.textLayers.map((t) => (t.id === activeTextLayer.id ? { ...t, ...patch } : t)),
    }));
  };

  // Mask canvas painting
  const ensureMaskCanvas = () => {
    if (!maskCanvasRef.current && mainCanvasRef.current) {
      const m = document.createElement("canvas");
      m.width = mainCanvasRef.current.width;
      m.height = mainCanvasRef.current.height;
      maskCanvasRef.current = m;
    }
    return maskCanvasRef.current;
  };

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (activePropertyTab !== "Mask" || !state.maskEnabled) return;
    const mc = ensureMaskCanvas();
    const canvas = mainCanvasRef.current;
    if (!mc || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * mc.width;
    const y = ((e.clientY - rect.top) / rect.height) * mc.height;
    maskDrawingRef.current = { active: true, startX: x, startY: y, lastX: x, lastY: y };
    if (state.maskTool === "Freehand") {
      const ctx = mc.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x, y, state.maskBrushSize, 0, Math.PI * 2);
      ctx.fill();
      setMaskRevision((v) => v + 1);
    }
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!maskDrawingRef.current.active || activePropertyTab !== "Mask" || !state.maskEnabled) return;
    const mc = maskCanvasRef.current;
    const canvas = mainCanvasRef.current;
    if (!mc || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * mc.width;
    const y = ((e.clientY - rect.top) / rect.height) * mc.height;
    if (state.maskTool === "Freehand") {
      const ctx = mc.getContext("2d")!;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = state.maskBrushSize * 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(maskDrawingRef.current.lastX, maskDrawingRef.current.lastY);
      ctx.lineTo(x, y);
      ctx.stroke();
      setMaskRevision((v) => v + 1);
    }
    maskDrawingRef.current.lastX = x;
    maskDrawingRef.current.lastY = y;
  };

  const handleCanvasPointerUp = () => {
    if (!maskDrawingRef.current.active) return;
    const mc = maskCanvasRef.current;
    if (mc && state.maskTool !== "Freehand") {
      const ctx = mc.getContext("2d")!;
      const { startX, startY, lastX, lastY } = maskDrawingRef.current;
      ctx.fillStyle = "#ffffff";
      if (state.maskTool === "Rectangle") {
        ctx.fillRect(startX, startY, lastX - startX, lastY - startY);
      } else {
        ctx.beginPath();
        ctx.ellipse(
          (startX + lastX) / 2,
          (startY + lastY) / 2,
          Math.abs(lastX - startX) / 2,
          Math.abs(lastY - startY) / 2,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      setMaskRevision((v) => v + 1);
    }
    maskDrawingRef.current.active = false;
  };

  // Property icon rail dynamic per style
  const propertyTabs = useMemo(() => {
    const engineLabel =
      activeStyle.engine === "dither"
        ? "Dither Engine"
        : activeStyle.engine === "voxel"
          ? "Voxel"
          : activeStyle.engine === "mosaic"
            ? "Mosaic"
            : activeStyle.engine === "lego"
              ? "LEGO"
              : activeStyle.engine === "pixel"
                ? "Pixel Art"
                : activeStyle.engine === "disco"
                  ? "Characters"
                  : activeStyle.engine === "characters" || activeStyle.engine === "asciiStudio" || activeStyle.engine === "keycap"
                    ? "Characters"
                    : activeStyle.name;

    const tabs: { id: PropertyTab; label: string; icon: typeof Type }[] = [
      { id: "Engine", label: engineLabel, icon: Type },
    ];
    if (activeStyle.supportsDepth) tabs.push({ id: "Depth", label: "Depth", icon: Layers });
    tabs.push({ id: "Animation", label: "Animation", icon: Play });
    if (activeStyle.supportsLights !== false) tabs.push({ id: "Lights", label: "Lights", icon: Sun });
    tabs.push({ id: "Color", label: "Color", icon: Droplet });
    tabs.push({ id: "PostFX", label: "Post FX", icon: Sparkles });
    tabs.push({ id: "Mask", label: "Mask", icon: Paintbrush });
    if (state.textLayers.length > 0) tabs.push({ id: "Text", label: "Text", icon: Type });
    return tabs;
  }, [activeStyle, state.textLayers.length]);

  useEffect(() => {
    if (!propertyTabs.some((t) => t.id === activePropertyTab)) {
      setActivePropertyTab("Engine");
    }
  }, [propertyTabs, activePropertyTab]);

  // Filtered styles
  const filteredStyles = useMemo(() => {
    const q = styleSearch.trim().toLowerCase();
    return STYLES_CATALOG.filter((s) => {
      const matchSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.categoryLabel.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q));
      const matchMobileCat = mobileCategory === "All" || s.categoryLabel === mobileCategory;
      return matchSearch && matchMobileCat;
    });
  }, [styleSearch, mobileCategory]);

  const suggestedStyles = useMemo(() => STYLES_CATALOG.filter((s) => s.suggested), []);

  // Switch between Studio and Flow
  const switchWorkspace = (mode: WorkspaceMode) => {
    setWorkspaceMode(mode);
    if (mode === "flow") navigate("/flow", { replace: true });
    else navigate("/app", { replace: true });
  };

  // Reactive tonal curve path points driven by brightness/contrast/coverage
  const toneCurvePaths = useMemo(() => {
    const bShift = (state.brightness / 100) * 14;
    const cLift = (state.contrast / 100) * 12;
    const covScale = 0.55 + (state.coverage / 100) * 0.45;
    const yMid1 = Math.max(8, Math.min(54, 28 - bShift - cLift * 0.5)) * covScale + (1 - covScale) * 44;
    const yPeak1 = Math.max(6, Math.min(48, 16 - bShift * 0.8 - cLift * 0.6));
    const yMid2 = Math.max(10, Math.min(56, 36 - bShift * 0.5 + cLift * 0.4));
    const yPeak2 = Math.max(8, Math.min(50, 20 - bShift * 0.6 - cLift * 0.3));
    const primary = `M 0 58 C 28 ${yMid1 + 12}, 52 ${yMid1}, 84 ${yPeak1 + 4} C 118 ${yPeak1}, 148 ${yMid1 + 6}, 182 ${yPeak1 + 10} C 214 ${yMid1 + 14}, 238 ${yMid1 + 18}, 256 48 L 256 64 L 0 64 Z`;
    const secondary = `M 0 60 C 34 ${yMid2 + 10}, 70 ${yMid2}, 106 ${yPeak2 + 6} C 142 ${yPeak2}, 172 ${yMid2 + 4}, 208 ${yPeak2 + 12} C 232 ${yMid2 + 16}, 246 ${yMid2 + 18}, 256 52 L 256 64 L 0 64 Z`;
    const stroke = `M 0 58 C 28 ${yMid1 + 12}, 52 ${yMid1}, 84 ${yPeak1 + 4} C 118 ${yPeak1}, 148 ${yMid1 + 6}, 182 ${yPeak1 + 10} C 214 ${yMid1 + 14}, 238 ${yMid1 + 18}, 256 48`;
    return { primary, secondary, stroke };
  }, [state.brightness, state.contrast, state.coverage]);

  if (workspaceMode === "flow") {
    return (
      <FlowWorkspace
        studioState={state}
        activeLibraryItem={activeLibraryItem}
        uploadedUrl={uploadedUrl}
        onSwitchToStudio={() => switchWorkspace("studio")}
        onApplyStyleToStudio={(styleId) => selectStyle(styleId)}
      />
    );
  }

  const canvasW = mainCanvasRef.current?.width ?? 960;
  const canvasH = mainCanvasRef.current?.height ?? 640;

  const activeStyleMeta = activeStyle.name.toUpperCase();
  const activeVariant = variants.find((v) => v.id === activeVariantId) ?? null;
  const activeRightMeta = activeVariant
    ? `VARIANT: ${activeVariant.label.toUpperCase()}`
    : uploadedUrl
      ? "CUSTOM MEDIA"
      : activeLibraryItem.title.toUpperCase();

  return (
    <div className="am-app am-studio-shell">
      {/* Hidden media loaders */}
      <input ref={fileInputRef} type="file" accept="image/*,video/*" className="am-sr-hidden" onChange={handleFileInput} />
      {uploadedUrl && !uploadedIsVideo && (
        <img
          ref={uploadedImgRef}
          src={uploadedUrl}
          alt=""
          className="am-sr-hidden"
          onLoad={() => setSourceVersion((v) => v + 1)}
        />
      )}
      {uploadedUrl && uploadedIsVideo && (
        <video
          ref={uploadedVideoRef}
          src={uploadedUrl}
          muted
          loop
          autoPlay
          playsInline
          className="am-sr-hidden"
          onLoadedData={() => setSourceVersion((v) => v + 1)}
        />
      )}

      {/* TOP NAVBAR */}
      <header className="spatial-navbar">
        <div className="am-nav-left">
          <button type="button" className="am-brand" onClick={() => navigate("/")}>
            <span className="am-brand-spark">✦</span>
            <span>GlyphLab</span>
          </button>
          <div className="am-mode-tabs" role="tablist" aria-label="Workspace">
            <button
              type="button"
              role="tab"
              aria-selected={workspaceMode === "studio"}
              className="am-mode-tab active"
              onClick={() => switchWorkspace("studio")}
            >
              Studio
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={false}
              className="am-mode-tab"
              onClick={() => switchWorkspace("flow")}
            >
              Flow
            </button>
          </div>
        </div>

        <div className="am-nav-center">
          <div className="am-tool-group">
            <button type="button" className="am-nav-btn" aria-label="Zoom out" title="Zoom out" onClick={() => setZoom((z) => Math.max(25, z - 25))}>
              <ZoomOut size={14} />
            </button>
            <button type="button" className="am-nav-zoom-readout" title="Reset zoom" onClick={() => setZoom(100)}>
              {zoom === 100 ? "FIT 100%" : `${zoom}%`}
            </button>
            <button type="button" className="am-nav-btn" aria-label="Zoom in" title="Zoom in" onClick={() => setZoom((z) => Math.min(300, z + 25))}>
              <ZoomIn size={14} />
            </button>
          </div>
          <span className="am-nav-sep" />
          <div className="am-tool-group">
            <button
              type="button"
              className="am-nav-btn"
              aria-label="Crop"
              title="Crop & Rotate"
              onClick={() => {
                setTempCrop(state.crop);
                setCropModalOpen(true);
              }}
            >
              <Crop size={14} />
            </button>
            <button
              type="button"
              className={`am-nav-btn ${compareMode ? "active" : ""}`}
              aria-label="Compare before and after"
              aria-pressed={compareMode}
              title="Compare before and after"
              onClick={() => setCompareMode((c) => !c)}
            >
              <Columns2 size={14} />
            </button>
            <button
              type="button"
              className="am-nav-btn"
              aria-label="Undo"
              title="Undo"
              disabled={history.length === 0}
              onClick={handleUndo}
            >
              <Undo2 size={14} />
            </button>
            <button
              type="button"
              className="am-nav-btn"
              aria-label="Redo"
              title="Redo"
              disabled={redoStack.length === 0}
              onClick={handleRedo}
            >
              <Redo2 size={14} />
            </button>
            <button type="button" className="am-nav-btn" aria-label="Add text" title="Add text" onClick={handleAddText}>
              <Type size={14} />
            </button>
          </div>
          <span className="am-nav-sep" />
          <div className="am-tool-group">
            <button
              type="button"
              className={`am-nav-variant-btn ${variantsPanelOpen ? "active" : ""}`}
              aria-pressed={variantsPanelOpen}
              title={variantsPanelOpen ? "Hide variants panel" : "Create & manage variants"}
              onClick={() => setVariantsPanelOpen((open) => !open)}
            >
              <Layers size={13} />
              <span>Variants</span>
              {variants.length > 0 && <span className="am-nav-variant-count">{variants.length}</span>}
            </button>
          </div>
        </div>

        <div className="am-nav-right">
          <button type="button" className="am-studio-share-btn" onClick={handleShareUrl} title="Copy shareable state URL">
            Share
          </button>

          <div className="am-export-anchor">
            <button type="button" className="am-studio-export-btn" onClick={() => setExportOpen((o) => !o)}>
              Export
            </button>
            {exportOpen && (
              <div className="export-pop" role="dialog" aria-label="Export options">
                <div className="export-pop-section">
                  <span className="export-pop-label">FORMAT</span>
                  <div className="am-export-grid-4">
                    {(["PNG", "JPG", "GIF", "MP4"] as ExportFormat[]).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        className={`am-exp-opt ${exportFormat === fmt ? "active" : ""}`}
                        onClick={() => setExportFormat(fmt)}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="export-pop-section">
                  <span className="export-pop-label">AS CODE</span>
                  <div className="am-export-grid-3">
                    {(["Text", "HTML", "SVG", "JSON", "Markdown"] as ExportFormat[]).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        className={`am-exp-opt ${exportFormat === fmt ? "active" : ""}`}
                        onClick={() => setExportFormat(fmt)}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>
                {(exportFormat === "PNG" || exportFormat === "JPG" || exportFormat === "GIF" || exportFormat === "MP4") && (
                  <div className="export-pop-section">
                    <div className="am-slider-head">
                      <span className="export-pop-label">RESOLUTION</span>
                      <span className="am-readout">{canvasW * exportScale} × {canvasH * exportScale} px</span>
                    </div>
                    <div className="am-export-grid-4">
                      {([1, 2, 3, 4] as ExportScale[]).map((sc) => (
                        <button
                          key={sc}
                          type="button"
                          className={`am-exp-opt ${exportScale === sc ? "active" : ""}`}
                          onClick={() => setExportScale(sc)}
                        >
                          {sc}×
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {(exportFormat === "GIF" || exportFormat === "MP4") && (
                  <div className="export-pop-section">
                    <span className="export-pop-label">DURATION</span>
                    <div className="am-export-grid-3">
                      {([2, 4, 6] as ExportDuration[]).map((dur) => (
                        <button
                          key={dur}
                          type="button"
                          className={`am-exp-opt ${exportDuration === dur ? "active" : ""}`}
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
                  className="am-export-cta"
                  disabled={exportBusy}
                  onClick={async () => {
                    if (!mainCanvasRef.current) return;

                    if (exportFormat === "GIF" || exportFormat === "MP4") {
                      setExportBusy(true);
                      try {
                        if (exportFormat === "GIF") {
                          const fps = GIF_EXPORT_FPS;
                          const frameCount = exportDuration * fps;
                          const baseName = `glyphlab-${state.styleId}`;
                          await encodeGif(
                            frameCount,
                            1000 / fps,
                            canvasW * exportScale,
                            canvasH * exportScale,
                            async () => {
                              const tempCanvas = document.createElement("canvas");
                              tempCanvas.width = canvasW * exportScale;
                              tempCanvas.height = canvasH * exportScale;
                              const ctx = tempCanvas.getContext("2d")!;
                              ctx.imageSmoothingEnabled = true;
                              ctx.drawImage(mainCanvasRef.current!, 0, 0, tempCanvas.width, tempCanvas.height);
                              return ctx.getImageData(0, 0, tempCanvas.width, tempCanvas.height).data;
                            },
                            `${baseName}.gif`
                          );
                          setToast(`Exported GIF (${exportDuration}s)`);
                        } else if (exportFormat === "MP4") {
                          const baseName = `glyphlab-${state.styleId}`;
                          await recordCanvasVideo(mainCanvasRef.current, exportDuration * 1000, baseName);
                          setToast(`Exported MP4 (${exportDuration}s)`);
                        }
                      } catch (err) {
                        console.error("Export failed:", err);
                        setToast("Export failed");
                      }
                      setExportBusy(false);
                      setExportOpen(false);
                    } else {
                      exportStudioOutput(mainCanvasRef.current, exportFormat, exportScale, state);
                      setToast(`Exported ${exportFormat} (${exportScale}×)`);
                      setExportOpen(false);
                    }
                  }}
                >
                  <Download size={14} /> {exportBusy ? "Exporting..." : `Export ${exportFormat}`}
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* MAIN WORKSPACE */}
      <div className="am-workspace">
        {/* FAR-LEFT VERTICAL ICON RAIL */}
        <aside className="am-studio-icon-rail" role="tablist" aria-label="Property categories">
          {propertyTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activePropertyTab === tab.id}
                aria-label={tab.label}
                title={tab.label}
                className={`am-studio-rail-btn ${activePropertyTab === tab.id ? "active" : ""}`}
                onClick={() => {
                  setActivePropertyTab(tab.id);
                  if (tab.id !== "PostFX") setOpenPostFXPopover(null);
                  if (rightCollapsed) setRightCollapsed(false);
                }}
              >
                <Icon size={16} />
              </button>
            );
          })}
        </aside>

        {/* LEFT VARIANTS COLUMN (shown only when user opens/creates variants) */}
        {variantsPanelOpen && (
          <aside className="am-variants-col" aria-label="Variants">
            <div className="am-variants-head">
              <div className="am-variants-head-left">
                <span className="am-variants-title">Variants</span>
                <span className="am-variants-count">{String(variants.length).padStart(2, "0")}</span>
              </div>
              <button
                type="button"
                className="am-variants-close"
                aria-label="Close variants panel"
                onClick={() => setVariantsPanelOpen(false)}
              >
                <X size={13} />
              </button>
            </div>

            <form
              className="am-variant-creator"
              onSubmit={(e) => {
                e.preventDefault();
                createVariant();
              }}
            >
              <input
                type="text"
                className="am-variant-input"
                placeholder={`Variant ${String(variants.length + 1).padStart(2, "0")}`}
                value={variantNameInput}
                onChange={(e) => setVariantNameInput(e.target.value)}
                aria-label="New variant name"
              />
              <button type="submit" className="am-variant-create-btn" title="Snapshot current look as variant">
                <Plus size={13} />
                <span>Create</span>
              </button>
            </form>

            {variants.length === 0 ? (
              <div className="am-variants-empty">
                <Layers size={18} />
                <strong>No variants yet</strong>
                <p>Snapshot your current look to save and compare variations.</p>
              </div>
            ) : (
              <div className="am-variants-list">
                {variants.map((variant) => (
                  <div key={variant.id} className={`am-variant-item ${activeVariantId === variant.id ? "active" : ""}`}>
                    <button
                      type="button"
                      title={`Apply ${variant.label}`}
                      aria-label={`Apply variant: ${variant.label}`}
                      className={`am-variant-card ${activeVariantId === variant.id ? "active" : ""}`}
                      onClick={() => applyVariant(variant)}
                    >
                      {variant.thumb ? (
                        <img src={variant.thumb} alt={variant.label} />
                      ) : (
                        <div className="am-variant-placeholder" />
                      )}
                    </button>
                    <div className="am-variant-foot">
                      {editingVariantId === variant.id ? (
                        <input
                          type="text"
                          className="am-variant-rename-input"
                          autoFocus
                          value={editingVariantLabel}
                          onChange={(e) => setEditingVariantLabel(e.target.value)}
                          onBlur={() => commitRenameVariant(variant.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") commitRenameVariant(variant.id);
                            if (e.key === "Escape") {
                              setEditingVariantId(null);
                              setEditingVariantLabel("");
                            }
                          }}
                        />
                      ) : (
                        <div
                          className="am-variant-meta"
                          onDoubleClick={() => {
                            setEditingVariantId(variant.id);
                            setEditingVariantLabel(variant.label);
                          }}
                        >
                          <span className="am-variant-name" title={variant.label}>{variant.label}</span>
                          <span className="am-variant-style">{variant.styleName}</span>
                        </div>
                      )}
                      <div className="am-variant-actions">
                        <button
                          type="button"
                          className="am-variant-icon-btn"
                          title="Update variant with current canvas"
                          aria-label={`Update ${variant.label}`}
                          onClick={() => updateVariantFromCurrent(variant.id)}
                        >
                          <RotateCw size={11} />
                        </button>
                        <button
                          type="button"
                          className="am-variant-icon-btn"
                          title="Rename variant"
                          aria-label={`Rename ${variant.label}`}
                          onClick={() => {
                            setEditingVariantId(variant.id);
                            setEditingVariantLabel(variant.label);
                          }}
                        >
                          <Pencil size={11} />
                        </button>
                        <button
                          type="button"
                          className="am-variant-icon-btn danger"
                          title="Delete variant"
                          aria-label={`Delete ${variant.label}`}
                          onClick={() => deleteVariant(variant.id)}
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </aside>
        )}

        {/* CENTER CANVAS STAGE */}
        <main ref={stageRef} className="am-stage">
          {!visualizeOpen && (
            <div className="am-stage-meta">
              <span>{activeStyleMeta} · {state.fontSize} PT · {zoom}%</span>
              <span>{activeRightMeta}</span>
            </div>
          )}
          {visualizeOpen ? (
            /* VISUALIZE 47-MOCKUP GALLERY */
            <div className="am-visualize-view">
              <div className="am-visualize-head">
                <div>
                  <h2>Visualize ({VISUALIZE_MOCKUPS.length} mockups)</h2>
                  <p>Preview your live {activeStyle.name} artwork in real-world layouts</p>
                </div>
                <div className="am-pill-row">
                  {["All", "Website", "Product", "Mobile", "Social", "Print", "In the world"].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`am-pill ${visualizeCategory === cat ? "active" : ""}`}
                      onClick={() => setVisualizeCategory(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <button type="button" className="am-cta-btn" onClick={() => setVisualizeOpen(false)}>
                  <ChevronLeft size={14} /> Back to editor
                </button>
              </div>
              <div className="am-visualize-body">
                <div className="am-visualize-stage">
                  {(() => {
                    const m = VISUALIZE_MOCKUPS.find((x) => x.id === selectedMockupId) ?? VISUALIZE_MOCKUPS[0];
                    const dataUrl = mainCanvasRef.current?.toDataURL("image/png") ?? sourcePreviewUrl;
                    return (
                      <div className="am-mockup-frame">
                        <div className="am-mockup-meta">
                          <span>{m.num} / {m.name}</span>
                          <span>{m.dims}</span>
                        </div>
                        <div className={`am-mockup-surface cat-${m.category.toLowerCase().replace(/\s+/g, "-")}`} style={{ aspectRatio: m.aspect }}>
                          <img src={dataUrl} alt={m.name} />
                        </div>
                      </div>
                    );
                  })()}
                </div>
                <div className="am-visualize-grid">
                  {VISUALIZE_MOCKUPS.filter((m) => visualizeCategory === "All" || m.category === visualizeCategory).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={`am-mockup-thumb ${selectedMockupId === m.id ? "active" : ""}`}
                      onClick={() => setSelectedMockupId(m.id)}
                    >
                      <span className="am-mockup-num">{m.num}</span>
                      <strong>{m.name}</strong>
                      <small>{m.category} · {m.dims}</small>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="am-canvas-viewport">
              <div
                className="am-canvas-frame"
                style={{ transform: `scale(${zoom / 100})` }}
              >
                <canvas
                  ref={mainCanvasRef}
                  className={`am-main-canvas ${activePropertyTab === "Mask" && state.maskEnabled ? "is-mask-cursor" : ""}`}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerCancel={handleCanvasPointerUp}
                />

                {/* Compare Before/After Overlay */}
                {compareMode && (
                  <div
                    className="compare-overlay"
                    onPointerMove={(e) => {
                      if (!compareDraggingRef.current) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      setCompareSplit(Math.max(5, Math.min(95, ((e.clientX - rect.left) / rect.width) * 100)));
                    }}
                    onPointerUp={() => { compareDraggingRef.current = false; }}
                    onPointerLeave={() => { compareDraggingRef.current = false; }}
                  >
                    <div className="compare-before-clip" style={{ clipPath: `inset(0 ${100 - compareSplit}% 0 0)` }}>
                      <canvas ref={beforeCanvasRef} className="am-main-canvas" />
                    </div>
                    <span className="compare-overlay__chip compare-overlay__chip--before">BEFORE</span>
                    <button type="button" className="compare-overlay__exit" onClick={() => setCompareMode(false)}>
                      Exit compare
                    </button>
                    <span className="compare-overlay__chip compare-overlay__chip--after">AFTER</span>
                    <div
                      className="compare-divider"
                      style={{ left: `${compareSplit}%` }}
                      onPointerDown={(e) => {
                        compareDraggingRef.current = true;
                        e.currentTarget.setPointerCapture(e.pointerId);
                      }}
                    >
                      <div className="compare-handle">‹ ›</div>
                    </div>
                  </div>
                )}

                {/* Interactive Text Bounding Box & 8 Resize Handles */}
                {activeTextLayer && activeTextLayer.enabled && activePropertyTab === "Text" && (
                  <div
                    className="am-text-bbox"
                    style={{
                      left: `${activeTextLayer.x}%`,
                      top: `${activeTextLayer.y}%`,
                      width: `${activeTextLayer.widthPct}%`,
                      height: `${Math.max(12, activeTextLayer.size * 1.4)}%`,
                    }}
                    onPointerDown={(e) => {
                      if ((e.target as HTMLElement).dataset.handle) return;
                      e.stopPropagation();
                      const rect = e.currentTarget.parentElement!.getBoundingClientRect();
                      draggingTextRef.current = {
                        id: activeTextLayer.id,
                        mode: "move",
                        startX: e.clientX,
                        startY: e.clientY,
                        origX: activeTextLayer.x,
                        origY: activeTextLayer.y,
                        origSize: activeTextLayer.size,
                      };
                      const onMove = (ev: PointerEvent) => {
                        const d = draggingTextRef.current;
                        if (!d) return;
                        const dxPct = ((ev.clientX - d.startX) / rect.width) * 100;
                        const dyPct = ((ev.clientY - d.startY) / rect.height) * 100;
                        updateActiveText({
                          x: Math.round(Math.max(5, Math.min(95, d.origX + dxPct))),
                          y: Math.round(Math.max(5, Math.min(95, d.origY + dyPct))),
                        });
                      };
                      const onUp = () => {
                        draggingTextRef.current = null;
                        window.removeEventListener("pointermove", onMove);
                        window.removeEventListener("pointerup", onUp);
                      };
                      window.addEventListener("pointermove", onMove);
                      window.addEventListener("pointerup", onUp);
                    }}
                  >
                    {["nw", "n", "ne", "e", "se", "s", "sw", "w"].map((h) => (
                      <span
                        key={h}
                        data-handle={h}
                        className={`am-bbox-handle h-${h}`}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          const startY = e.clientY;
                          const origSize = activeTextLayer.size;
                          const onMove = (ev: PointerEvent) => {
                            const delta = (ev.clientY - startY) * 0.08;
                            updateActiveText({ size: Math.max(2, Math.min(35, Math.round(origSize + delta))) });
                          };
                          const onUp = () => {
                            window.removeEventListener("pointermove", onMove);
                            window.removeEventListener("pointerup", onUp);
                          };
                          window.addEventListener("pointermove", onMove);
                          window.addEventListener("pointerup", onUp);
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* BOTTOM FLOATING ACTION BAR */}
          {!visualizeOpen && (
            <nav className="action-bar" aria-label="Primary actions">
              <button type="button" className="am-action-btn" title="Upload, or drop a file here" onClick={() => fileInputRef.current?.click()}>
                <span>Upload</span>
              </button>
              <button type="button" className="am-action-btn" title="New image, new look" onClick={handleInspire}>
                <span>Inspire</span>
              </button>
              <button type="button" className="am-action-btn is-pill-active" title="Same image, next look" onClick={handleRestyle}>
                <span>Restyle</span>
              </button>
              <button type="button" className="am-action-btn" title="Same look, next background" onClick={handleShuffle}>
                <span>Shuffle</span>
              </button>
              <button type="button" className="am-action-btn" title="Open media library" onClick={() => setLibraryOpen(true)}>
                <span>Library</span>
              </button>
              <button type="button" className="am-action-btn" title="Preview in mockups" onClick={() => setVisualizeOpen(true)}>
                <span>Visualize</span>
              </button>
            </nav>
          )}
        </main>

        {/* RIGHT PROPERTIES DOCK */}
        {rightCollapsed ? (
          <div className="am-rail-collapsed-bar right">
            <button type="button" className="am-icon-btn" title="Expand properties" aria-label="Expand properties" onClick={() => setRightCollapsed(false)}>
              <ChevronLeft size={15} />
            </button>
          </div>
        ) : (
          <aside className="am-right-dock" aria-label="Properties">
            {/* Properties Body */}
            <div className="am-dock-main">
              <div className="am-dock-head">
                <span className="am-dock-title">
                  {propertyTabs.find((t) => t.id === activePropertyTab)?.label ?? "Characters"}
                </span>
                <div className="am-dock-head-right">
                  <select
                    className="am-style-switcher"
                    aria-label="Quick switch style"
                    value={state.styleId}
                    onChange={(e) => selectStyle(e.target.value)}
                  >
                    {STYLES_CATALOG.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="am-icon-btn"
                    aria-label="Collapse properties"
                    title="Collapse properties"
                    onClick={() => { setRightCollapsed(true); setOpenPostFXPopover(null); }}
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>

              <div className="am-dock-scroll">
                {(activePropertyTab === "Engine" || activePropertyTab === "Color") && (
                  <div className="am-tone-curve" aria-hidden="true">
                    <svg viewBox="0 0 256 64" preserveAspectRatio="none">
                      <path d={toneCurvePaths.secondary} fill="rgba(201, 164, 92, 0.24)" />
                      <path d={toneCurvePaths.primary} fill="rgba(201, 164, 92, 0.42)" />
                      <path d={toneCurvePaths.stroke} fill="none" stroke="rgba(201, 164, 92, 0.65)" strokeWidth="1.2" />
                    </svg>
                  </div>
                )}
                {activePropertyTab === "Engine" && (
                  <>
                    {/* Shared Backdrop Group */}
                    <div className="am-prop-section">
                      <div className="am-section-title">/ BACKDROP</div>
                      <SelectField
                        label="Mode"
                        value={state.backdropMode}
                        options={["Blurred Image", "Solid Black", "Original Image", "None (Transparent)"]}
                        onChange={(v) => commitState((p) => ({ ...p, backdropMode: v as BackdropMode }))}
                      />
                      <SliderField
                        label="Softness"
                        value={state.backdropSoftness}
                        min={0}
                        max={60}
                        suffix="px"
                        onChange={(v) => commitState((p) => ({ ...p, backdropSoftness: v }))}
                      />
                      <SliderField
                        label="Opacity"
                        value={state.backdropOpacity}
                        min={0}
                        max={100}
                        suffix="%"
                        onChange={(v) => commitState((p) => ({ ...p, backdropOpacity: v }))}
                      />
                    </div>

                    {/* Style-Specific Engine Controls */}
                    <div className="am-prop-section">
                      {(activeStyle.engine === "characters" || activeStyle.engine === "asciiStudio" || activeStyle.engine === "keycap") && (
                        <>
                          <SliderField label="Font Size" value={state.fontSize} min={3} max={80} onChange={(v) => commitState((p) => ({ ...p, fontSize: v }))} />
                          <SelectField
                            label="Character Set"
                            value={state.characterSetName}
                            options={CHARACTER_SET_GROUPS.map((g) => ({ label: g.label, options: g.sets.map((s) => s.name) }))}
                            onChange={(name) =>
                              commitState((p) => ({
                                ...p,
                                characterSetName: name,
                                customChars: ALL_CHARACTER_SETS[name] ?? p.customChars,
                              }))
                            }
                          />
                          <div className="am-inline-field">
                            <span className="am-label">Chars</span>
                            <input
                              type="text"
                              className="am-text-input mono"
                              aria-label="Custom characters"
                              value={state.customChars}
                              onChange={(e) => commitState((p) => ({ ...p, customChars: e.target.value }))}
                            />
                          </div>
                          <SelectField
                            label="Blend Mode"
                            value={state.blendMode}
                            options={["Normal", "Overlay", "Color Dodge", "Screen", "Lighter"]}
                            onChange={(v) => commitState((p) => ({ ...p, blendMode: v as CharBlendMode }))}
                          />
                          <SliderField label="Char Opacity" value={state.charOpacity} min={0} max={100} suffix="%" onChange={(v) => commitState((p) => ({ ...p, charOpacity: v }))} />
                          <ToggleField label="Invert Mapping" checked={state.invertMapping} onChange={(v) => commitState((p) => ({ ...p, invertMapping: v }))} />
                          <ToggleField label="Dot Grid Overlay" checked={state.dotGridOverlay} onChange={(v) => commitState((p) => ({ ...p, dotGridOverlay: v }))} />
                          <ToggleField label="Randomize Characters" checked={state.randomizeCharacters} onChange={(v) => commitState((p) => ({ ...p, randomizeCharacters: v }))} />
                        </>
                      )}

                      {activeStyle.engine === "disco" && (
                        <>
                          <SliderField label="Uniformity" value={state.uniformity} min={0} max={100} onChange={(v) => commitState((p) => ({ ...p, uniformity: v }))} />
                          <SliderField label="Font Size" value={state.fontSize} min={3} max={80} onChange={(v) => commitState((p) => ({ ...p, fontSize: v }))} />
                          <SelectField
                            label="Blend Mode"
                            value={state.blendMode}
                            options={["Normal", "Overlay", "Color Dodge", "Screen", "Lighter"]}
                            onChange={(v) => commitState((p) => ({ ...p, blendMode: v as CharBlendMode }))}
                          />
                          <SliderField label="Char Opacity" value={state.charOpacity} min={0} max={100} suffix="%" onChange={(v) => commitState((p) => ({ ...p, charOpacity: v }))} />
                          <ToggleField label="Invert Mapping" checked={state.invertMapping} onChange={(v) => commitState((p) => ({ ...p, invertMapping: v }))} />
                          <ToggleField label="Dot Grid Overlay" checked={state.dotGridOverlay} onChange={(v) => commitState((p) => ({ ...p, dotGridOverlay: v }))} />
                        </>
                      )}

                      {activeStyle.engine === "dither" && (
                        <>
                          <SelectField
                            label="Algorithm"
                            value={state.ditherAlgorithm}
                            options={DITHER_ALGORITHMS}
                            onChange={(v) => commitState((p) => ({ ...p, ditherAlgorithm: v as StudioState["ditherAlgorithm"] }))}
                          />
                          <SelectField
                            label="Palette"
                            value={state.ditherPalette}
                            options={DITHER_PALETTES}
                            onChange={(v) => commitState((p) => ({ ...p, ditherPalette: v as StudioState["ditherPalette"] }))}
                          />
                          {state.ditherPalette === "Custom palette…" && (
                            <div className="am-inline-field">
                              <span className="am-label">Hex List</span>
                              <input
                                type="text"
                                className="am-text-input mono"
                                value={state.customPaletteHex}
                                onChange={(e) => commitState((p) => ({ ...p, customPaletteHex: e.target.value }))}
                              />
                            </div>
                          )}
                          <SelectField
                            label="Chroma"
                            value={state.ditherChroma}
                            options={["Standard", "Luminance only", "Per-channel R/G/B"]}
                            onChange={(v) => commitState((p) => ({ ...p, ditherChroma: v as StudioState["ditherChroma"] }))}
                          />
                          <SliderField label="Pixel Size" value={state.ditherPixelSize} min={1} max={24} onChange={(v) => commitState((p) => ({ ...p, ditherPixelSize: v }))} />
                          <SliderField label="Effect Strength" value={state.ditherStrength} min={0} max={100} onChange={(v) => commitState((p) => ({ ...p, ditherStrength: v }))} />
                          <SliderField label="Contrast" value={state.ditherContrast} min={20} max={200} onChange={(v) => commitState((p) => ({ ...p, ditherContrast: v }))} />
                          <SliderField label="Threshold" value={state.ditherThreshold} min={0} max={100} onChange={(v) => commitState((p) => ({ ...p, ditherThreshold: v }))} />
                        </>
                      )}

                      {activeStyle.engine === "voxel" && (
                        <>
                          <SliderField label="Cell Size" value={state.cellSize} min={4} max={40} onChange={(v) => commitState((p) => ({ ...p, cellSize: v }))} />
                          <SliderField label="H. Spacing" value={state.hSpacing} min={60} max={150} suffix="%" onChange={(v) => commitState((p) => ({ ...p, hSpacing: v }))} />
                          <SliderField label="V. Spacing" value={state.vSpacing} min={60} max={150} suffix="%" onChange={(v) => commitState((p) => ({ ...p, vSpacing: v }))} />
                          <SliderField label="Top Shade" value={state.topShade} min={0.5} max={2.0} step={0.05} onChange={(v) => commitState((p) => ({ ...p, topShade: v }))} />
                          <SliderField label="Light Side" value={state.lightSide} min={0.3} max={1.6} step={0.05} onChange={(v) => commitState((p) => ({ ...p, lightSide: v }))} />
                          <SliderField label="Dark Side" value={state.darkSide} min={0.1} max={1.2} step={0.05} onChange={(v) => commitState((p) => ({ ...p, darkSide: v }))} />
                          <SliderField label="Outline" value={state.outline} min={0} max={4} step={0.5} onChange={(v) => commitState((p) => ({ ...p, outline: v }))} />
                          <ToggleField label="Flip Light" checked={state.flipLight} onChange={(v) => commitState((p) => ({ ...p, flipLight: v }))} />
                        </>
                      )}

                      {activeStyle.engine === "mosaic" && (
                        <>
                          <SelectField
                            label="Tile Shape"
                            value={state.tileShape}
                            options={["Square", "Wide", "Tall"]}
                            onChange={(v) => commitState((p) => ({ ...p, tileShape: v as MosaicTileShape }))}
                          />
                          <SliderField label="Block Size" value={state.cellSize} min={4} max={48} onChange={(v) => commitState((p) => ({ ...p, cellSize: v }))} />
                        </>
                      )}

                      {activeStyle.engine === "lego" && (
                        <SliderField label="Block Size" value={state.cellSize} min={4} max={48} onChange={(v) => commitState((p) => ({ ...p, cellSize: v }))} />
                      )}

                      {activeStyle.engine === "pixel" && (
                        <SliderField label="Pixel Size" value={state.cellSize} min={3} max={48} onChange={(v) => commitState((p) => ({ ...p, cellSize: v }))} />
                      )}

                      {!["characters", "asciiStudio", "keycap", "disco", "dither", "voxel", "mosaic", "lego", "pixel"].includes(activeStyle.engine) && (
                        <>
                          <SliderField label="Scale" value={state.styleScale} min={3} max={48} onChange={(v) => commitState((p) => ({ ...p, styleScale: v }))} />
                          <SliderField label="Intensity" value={state.styleIntensity} min={0} max={100} suffix="%" onChange={(v) => commitState((p) => ({ ...p, styleIntensity: v }))} />
                          <SliderField label="Detail" value={state.styleDetail} min={0} max={100} suffix="%" onChange={(v) => commitState((p) => ({ ...p, styleDetail: v }))} />
                        </>
                      )}
                    </div>

                    {/* Shared Intensity Group */}
                    <div className="am-prop-section">
                      <div className="am-section-title">/ INTENSITY</div>
                      <SliderField label="Coverage" value={state.coverage} min={0} max={100} suffix="%" onChange={(v) => commitState((p) => ({ ...p, coverage: v }))} />
                      <SliderField label="Hide shadows" value={state.hideShadows} min={0} max={60} suffix="%" onChange={(v) => commitState((p) => ({ ...p, hideShadows: v }))} />
                      <SliderField label="Brightness" value={state.brightness} min={-100} max={100} onChange={(v) => commitState((p) => ({ ...p, brightness: v }))} />
                      <SliderField label="Contrast" value={state.contrast} min={-100} max={100} onChange={(v) => commitState((p) => ({ ...p, contrast: v }))} />
                    </div>

                    {/* Shared Blur Group */}
                    <div className="am-prop-section">
                      <div className="am-section-title">/ BLUR</div>
                      <SelectField
                        label="Type"
                        value={state.blurType}
                        options={["Off", "Gaussian", "Lens", "Tilt-Shift", "Directional", "Radial", "Zoom", "Glassy", "Perspective", "Progressive"]}
                        onChange={(v) => commitState((p) => ({ ...p, blurType: v as StudioState["blurType"] }))}
                      />
                      {state.blurType !== "Off" && (
                        <SliderField label="Amount" value={state.blurAmount} min={0} max={100} onChange={(v) => commitState((p) => ({ ...p, blurAmount: v }))} />
                      )}
                    </div>
                  </>
                )}

                {activePropertyTab === "Depth" && (
                  <div className="am-prop-section">
                    {!depthNoticeDismissed && (
                      <div className="am-notice-card">
                        <p>Heavy effect. Estimates local depth from image luminance for parallax & horizon fog.</p>
                        <button type="button" aria-label="Dismiss notice" onClick={() => setDepthNoticeDismissed(true)}>✕</button>
                      </div>
                    )}
                    <ToggleField label="Depth Effects" checked={state.depthEnabled} onChange={(v) => commitState((p) => ({ ...p, depthEnabled: v }))} />
                    <SliderField label="Parallax" value={state.depthParallax} min={0} max={100} suffix="%" disabled={!state.depthEnabled} onChange={(v) => commitState((p) => ({ ...p, depthParallax: v }))} />
                    <SliderField label="Fog" value={state.depthFog} min={0} max={100} suffix="%" disabled={!state.depthEnabled} onChange={(v) => commitState((p) => ({ ...p, depthFog: v }))} />
                    <SliderField label="Falloff" value={state.depthFalloff} min={0} max={100} suffix="%" disabled={!state.depthEnabled} onChange={(v) => commitState((p) => ({ ...p, depthFalloff: v }))} />
                  </div>
                )}

                {activePropertyTab === "Animation" && (
                  <div className="am-prop-section">
                    <ToggleField label="Animated" checked={state.animationEnabled} onChange={(v) => commitState((p) => ({ ...p, animationEnabled: v }))} />
                    {state.animationEnabled && (
                      <>
                        <SelectField
                          label="Type"
                          value={state.animationType}
                          options={["Signature", "Shimmer"]}
                          onChange={(v) => commitState((p) => ({ ...p, animationType: v as StudioState["animationType"] }))}
                        />
                        <SliderField label="Speed" value={state.animationSpeed} min={0} max={7} step={1} suffix="×" onChange={(v) => commitState((p) => ({ ...p, animationSpeed: v }))} />
                        <SelectField
                          label="Style"
                          value={state.animationStyle}
                          options={[
                            "Wave",
                            "Ripple In",
                            "Pulse",
                            {
                              label: "Direction",
                              options: [
                                "Cascade Left → Right",
                                "Cascade Right → Left",
                                "Cascade Top → Bottom",
                                "Cascade Bottom → Top",
                                "Diagonal ↘",
                                "Diagonal ↗",
                              ],
                            },
                          ]}
                          onChange={(v) => commitState((p) => ({ ...p, animationStyle: v as StudioState["animationStyle"] }))}
                        />
                        <SliderField label="Intensity" value={state.animationIntensity} min={0} max={100} suffix="%" onChange={(v) => commitState((p) => ({ ...p, animationIntensity: v }))} />
                        <SliderField label="Randomness" value={state.animationRandomness} min={0} max={100} suffix="%" onChange={(v) => commitState((p) => ({ ...p, animationRandomness: v }))} />
                      </>
                    )}
                  </div>
                )}

                {activePropertyTab === "Lights" && (
                  <div className="am-prop-section">
                    <ToggleField label="Enable Lights" checked={state.lightsEnabled} onChange={(v) => commitState((p) => ({ ...p, lightsEnabled: v }))} />
                    {state.lightsEnabled && (
                      <>
                        <div className="am-slider-head">
                          <span className="am-label">Light Pad</span>
                          <span className="am-readout">{state.lights.length} / 4</span>
                        </div>
                        <div
                          ref={lightPadRef}
                          className="am-light-pad"
                          onClick={(e) => {
                            if (state.lights.length >= 4) return;
                            const rect = e.currentTarget.getBoundingClientRect();
                            const x = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width));
                            const y = Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / rect.height));
                            const id = `l-${Date.now()}`;
                            commitState((p) => ({
                              ...p,
                              lights: [...p.lights, { id, x, y, radius: 30, intensity: 80, color: "#FFF4D2" }],
                            }));
                            setSelectedLightId(id);
                          }}
                        >
                          {state.lights.map((l) => (
                            <button
                              key={l.id}
                              type="button"
                              className={`am-light-dot ${selectedLightId === l.id ? "active" : ""}`}
                              style={{ left: `${l.x * 100}%`, top: `${l.y * 100}%`, backgroundColor: l.color }}
                              aria-label="Light source"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedLightId(l.id);
                              }}
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                draggingLightIdRef.current = l.id;
                                setSelectedLightId(l.id);
                                e.currentTarget.setPointerCapture(e.pointerId);
                              }}
                              onPointerMove={(e) => {
                                if (draggingLightIdRef.current !== l.id || !lightPadRef.current) return;
                                const rect = lightPadRef.current.getBoundingClientRect();
                                const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                                const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                                commitState((p) => ({
                                  ...p,
                                  lights: p.lights.map((item) => (item.id === l.id ? { ...item, x, y } : item)),
                                }));
                              }}
                              onPointerUp={() => {
                                draggingLightIdRef.current = null;
                              }}
                            />
                          ))}
                        </div>
                        {(() => {
                          const activeLight = state.lights.find((l) => l.id === selectedLightId) ?? state.lights[0];
                          return (
                            <>
                              <SliderField
                                label="Radius"
                                value={activeLight?.radius ?? 30}
                                min={5}
                                max={100}
                                disabled={!activeLight}
                                onChange={(radius) =>
                                  activeLight &&
                                  commitState((p) => ({
                                    ...p,
                                    lights: p.lights.map((item) => (item.id === activeLight.id ? { ...item, radius } : item)),
                                  }))
                                }
                              />
                              <SliderField
                                label="Intensity"
                                value={activeLight?.intensity ?? 80}
                                min={0}
                                max={100}
                                disabled={!activeLight}
                                onChange={(intensity) =>
                                  activeLight &&
                                  commitState((p) => ({
                                    ...p,
                                    lights: p.lights.map((item) => (item.id === activeLight.id ? { ...item, intensity } : item)),
                                  }))
                                }
                              />
                              {activeLight && (
                                <>
                                  <ColorPickerField
                                    label="Color"
                                    value={activeLight.color}
                                    onChange={(color) =>
                                      commitState((p) => ({
                                        ...p,
                                        lights: p.lights.map((item) => (item.id === activeLight.id ? { ...item, color } : item)),
                                      }))
                                    }
                                  />
                                  <button
                                    type="button"
                                    className="am-danger-btn"
                                    onClick={() => {
                                      commitState((p) => ({
                                        ...p,
                                        lights: p.lights.filter((item) => item.id !== activeLight.id),
                                      }));
                                      setSelectedLightId(null);
                                    }}
                                  >
                                    <Trash2 size={13} /> Delete active light
                                  </button>
                                </>
                              )}
                            </>
                          );
                        })()}
                      </>
                    )}
                  </div>
                )}

                {activePropertyTab === "Color" && (
                  <div className="am-prop-section">
                    <div className="am-pill-row">
                      {COLOR_PRESET_PILLS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          className={`am-pill ${state.colorPreset === preset ? "active" : ""}`}
                          onClick={() => commitState((p) => ({ ...p, colorPreset: preset }))}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <SelectField
                      label="Photo Filter"
                      value={state.photoFilter}
                      options={PHOTO_FILTERS.map((f) => f.name)}
                      onChange={(v) => commitState((p) => ({ ...p, photoFilter: v }))}
                    />
                    <ColorPickerField label="Tint" value={state.tint} onChange={(tint) => commitState((p) => ({ ...p, tint }))} />
                    <SliderField label="Tint Opacity" value={state.tintOpacity} min={0} max={100} suffix="%" onChange={(v) => commitState((p) => ({ ...p, tintOpacity: v }))} />
                    <SelectField
                      label="Blend"
                      value={state.colorBlend}
                      options={COLOR_BLEND_MODES}
                      onChange={(v) => commitState((p) => ({ ...p, colorBlend: v as ColorBlendMode }))}
                    />
                    <SliderField label="Saturation" value={state.saturation} min={0} max={200} suffix="%" onChange={(v) => commitState((p) => ({ ...p, saturation: v }))} />
                    <SliderField label="Vibrance" value={state.vibrance} min={-100} max={100} onChange={(v) => commitState((p) => ({ ...p, vibrance: v }))} />
                    <SliderField label="Hue" value={state.hue} min={-180} max={180} suffix="°" onChange={(v) => commitState((p) => ({ ...p, hue: v }))} />
                    <SelectField
                      label="Gradient Map"
                      value={state.gradientMap}
                      options={[...GRADIENT_MAP_NAMES]}
                      onChange={(v) => commitState((p) => ({ ...p, gradientMap: v }))}
                    />
                    <SliderField label="Grayscale" value={state.grayscale} min={0} max={100} suffix="%" onChange={(v) => commitState((p) => ({ ...p, grayscale: v }))} />
                    <ToggleField label="Invert Image" checked={state.invertImage} onChange={(v) => commitState((p) => ({ ...p, invertImage: v }))} />
                  </div>
                )}

                {activePropertyTab === "PostFX" && (
                  <div className="am-pfx-list">
                    {POST_FX_LIST.map((fx) => {
                      const active = Boolean(state.postFXEnabled[fx.id]);
                      return (
                        <div
                          key={fx.id}
                          className={`am-pfx-row ${active ? "is-on" : ""} ${openPostFXPopover === fx.id ? "is-selected" : ""}`}
                        >
                          <button
                            type="button"
                            className="am-pfx-name"
                            onClick={() => {
                              if (!active) {
                                commitState((p) => ({
                                  ...p,
                                  postFXEnabled: { ...p.postFXEnabled, [fx.id]: true },
                                }));
                              }
                              setOpenPostFXPopover((curr) => (curr === fx.id ? null : fx.id));
                            }}
                          >
                            <span>{fx.label}</span>
                          </button>
                          <label className="am-switch-wrap">
                            <input
                              type="checkbox"
                              checked={active}
                              aria-label={`Toggle ${fx.label}`}
                              onChange={(e) => {
                                const on = e.target.checked;
                                commitState((p) => ({
                                  ...p,
                                  postFXEnabled: { ...p.postFXEnabled, [fx.id]: on },
                                }));
                                if (on) setOpenPostFXPopover(fx.id);
                                else if (openPostFXPopover === fx.id) setOpenPostFXPopover(null);
                              }}
                            />
                            <span className="am-switch-track">
                              <span className="am-switch-thumb" />
                            </span>
                          </label>
                        </div>
                      );
                    })}
                  </div>
                )}

                {activePropertyTab === "Mask" && (
                  <div className="am-prop-section">
                    <ToggleField label="Enable Mask" checked={state.maskEnabled} onChange={(v) => commitState((p) => ({ ...p, maskEnabled: v }))} />
                    <SelectField
                      label="Tool"
                      value={state.maskTool}
                      options={["Freehand", "Rectangle", "Ellipse"]}
                      onChange={(v) => commitState((p) => ({ ...p, maskTool: v as MaskTool }))}
                    />
                    <SliderField label="Brush Size" value={state.maskBrushSize} min={5} max={100} onChange={(v) => commitState((p) => ({ ...p, maskBrushSize: v }))} />
                    <ToggleField label="Show Overlay" checked={state.maskShowOverlay} onChange={(v) => commitState((p) => ({ ...p, maskShowOverlay: v }))} />
                    <ToggleField label="Invert Mask" checked={state.maskInvert} onChange={(v) => commitState((p) => ({ ...p, maskInvert: v }))} />
                    <button
                      type="button"
                      className="am-secondary-btn full"
                      onClick={() => {
                        if (maskCanvasRef.current) {
                          maskCanvasRef.current.getContext("2d")?.clearRect(0, 0, maskCanvasRef.current.width, maskCanvasRef.current.height);
                          setMaskRevision((v) => v + 1);
                        }
                      }}
                    >
                      Clear Mask
                    </button>
                    <p className="am-hint">Paint directly on the canvas to mask the effect.</p>
                  </div>
                )}

                {activePropertyTab === "Text" && activeTextLayer && (
                  <div className="am-prop-section">
                    <ToggleField label="Enable" checked={activeTextLayer.enabled} onChange={(enabled) => updateActiveText({ enabled })} />
                    <textarea
                      className="am-textarea"
                      rows={3}
                      aria-label="Text content"
                      value={activeTextLayer.text}
                      onChange={(e) => updateActiveText({ text: e.target.value })}
                    />
                    <SelectField
                      label="Font"
                      value={activeTextLayer.font}
                      options={FONT_GROUPS.map((g) => ({ label: g.label, options: g.fonts }))}
                      onChange={(font) => updateActiveText({ font })}
                    />
                    <div className="am-inline-field">
                      <span className="am-label">Weight</span>
                      <div className="am-btn-seg">
                        {(["400", "600", "800"] as const).map((w) => (
                          <button
                            key={w}
                            type="button"
                            className={activeTextLayer.weight === w ? "active" : ""}
                            onClick={() => updateActiveText({ weight: w })}
                          >
                            {w}
                          </button>
                        ))}
                        <button
                          type="button"
                          className={activeTextLayer.italic ? "active" : ""}
                          onClick={() => updateActiveText({ italic: !activeTextLayer.italic })}
                        >
                          <i>I</i>
                        </button>
                      </div>
                    </div>
                    <div className="am-inline-field">
                      <span className="am-label">Align</span>
                      <div className="am-btn-seg">
                        {([
                          ["left", AlignLeft],
                          ["center", AlignCenter],
                          ["right", AlignRight],
                        ] as const).map(([al, Icon]) => (
                          <button
                            key={al}
                            type="button"
                            className={activeTextLayer.align === al ? "active" : ""}
                            aria-label={`Align ${al}`}
                            onClick={() => updateActiveText({ align: al })}
                          >
                            <Icon size={12} />
                          </button>
                        ))}
                      </div>
                    </div>
                    <ColorPickerField label="Colour" value={activeTextLayer.colour} onChange={(colour) => updateActiveText({ colour })} />
                    <SliderField label="Size" value={activeTextLayer.size} min={2} max={35} suffix="%" onChange={(size) => updateActiveText({ size })} />
                    <SliderField label="Tracking" value={activeTextLayer.tracking} min={-10} max={40} suffix="px" onChange={(tracking) => updateActiveText({ tracking })} />
                    <SliderField label="Opacity" value={activeTextLayer.opacity} min={0} max={100} suffix="%" onChange={(opacity) => updateActiveText({ opacity })} />
                    <XYPadField
                      label="Position"
                      x={activeTextLayer.x}
                      y={activeTextLayer.y}
                      previewDataUrl={sourcePreviewUrl}
                      onChange={(x, y) => updateActiveText({ x, y })}
                    />

                    <div className="am-section-title" style={{ marginTop: 12 }}>/ SHADOW</div>
                    <ToggleField label="Enable" checked={activeTextLayer.shadowEnabled} onChange={(shadowEnabled) => updateActiveText({ shadowEnabled })} />
                    {activeTextLayer.shadowEnabled && (
                      <>
                        <SelectField
                          label="Type"
                          value={activeTextLayer.shadowType}
                          options={["Realistic", "Box"]}
                          onChange={(shadowType) => updateActiveText({ shadowType: shadowType as "Realistic" | "Box" })}
                        />
                        <SliderField label="X" value={activeTextLayer.shadowX} min={-40} max={40} onChange={(shadowX) => updateActiveText({ shadowX })} />
                        <SliderField label="Y" value={activeTextLayer.shadowY} min={-40} max={40} onChange={(shadowY) => updateActiveText({ shadowY })} />
                        <SliderField label="Blur" value={activeTextLayer.shadowBlur} min={0} max={60} onChange={(shadowBlur) => updateActiveText({ shadowBlur })} />
                        <SliderField label="Spread" value={activeTextLayer.shadowSpread} min={0} max={40} onChange={(shadowSpread) => updateActiveText({ shadowSpread })} />
                        <ColorPickerField label="Colour" value={activeTextLayer.shadowColour} onChange={(shadowColour) => updateActiveText({ shadowColour })} />
                        <SliderField label="Opacity" value={activeTextLayer.shadowOpacity} min={0} max={100} suffix="%" onChange={(shadowOpacity) => updateActiveText({ shadowOpacity })} />
                      </>
                    )}
                    <button
                      type="button"
                      className="am-danger-btn"
                      onClick={() => {
                        commitState((p) => ({
                          ...p,
                          textLayers: p.textLayers.filter((t) => t.id !== activeTextLayer.id),
                          activeTextId: null,
                        }));
                        setActivePropertyTab("Engine");
                      }}
                    >
                      <Trash2 size={13} /> Delete text layer
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Floating Post FX Parameter Popover */}
            {openPostFXPopover && activePropertyTab === "PostFX" && (
              <PostFXPopover
                effectId={openPostFXPopover}
                label={POST_FX_LIST.find((f) => f.id === openPostFXPopover)?.label ?? openPostFXPopover}
                params={state.postFXParams}
                previewDataUrl={sourcePreviewUrl}
                onClose={() => setOpenPostFXPopover(null)}
                onUpdate={(id, patch) => {
                  commitState((p) => ({
                    ...p,
                    postFXParams: {
                      ...p.postFXParams,
                      [id]: { ...(p.postFXParams[id] as object), ...patch },
                    } as PostFXParams,
                  }));
                }}
              />
            )}
          </aside>
        )}
      </div>

      {/* COMPACT / MOBILE BOTTOM BAR (<768px) */}
      <div className="am-mobile-bar">
        <div className="am-mobile-strip">
          <select
            className="am-select"
            value={mobileCategory}
            onChange={(e) => setMobileCategory(e.target.value)}
            aria-label="Style category"
          >
            <option value="All">All</option>
            {STYLE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.label}>{c.label}</option>
            ))}
          </select>
          <div className="am-mobile-scroll">
            {filteredStyles.slice(0, 24).map((s) => (
              <button
                key={s.id}
                type="button"
                className={`am-mobile-chip ${state.styleId === s.id ? "active" : ""}`}
                onClick={() => selectStyle(s.id)}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>
        <div className="am-mobile-actions">
          <button type="button" onClick={() => fileInputRef.current?.click()}><Upload size={14} /> Upload</button>
          <button type="button" onClick={() => setLibraryOpen(true)}><FolderOpen size={14} /> Library</button>
          <button type="button" onClick={handleInspire}><Sparkles size={14} /> Inspire</button>
          <button type="button" className="tune" onClick={() => setMobileSheetOpen(true)}>{activeStyle.name} · Tap to tune</button>
          <button type="button" className="exp" onClick={() => setExportOpen((o) => !o)}><Download size={14} /> Export</button>
        </div>
      </div>

      {/* MOBILE STYLE PARAMETERS BOTTOM SHEET */}
      {mobileSheetOpen && (
        <div className="am-modal-backdrop" onClick={() => setMobileSheetOpen(false)}>
          <div className="am-mobile-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="am-modal-head">
              <strong>Style parameters · {activeStyle.name}</strong>
              <button type="button" className="am-icon-btn" onClick={() => setMobileSheetOpen(false)}>✕</button>
            </div>
            <p className="am-hint">More controls on desktop (Depth, Lights, Color, Post FX, Mask).</p>
            <SliderField label="Font Size" value={state.fontSize} min={3} max={80} onChange={(v) => commitState((p) => ({ ...p, fontSize: v }))} />
            <SliderField label="Coverage" value={state.coverage} min={0} max={100} suffix="%" onChange={(v) => commitState((p) => ({ ...p, coverage: v }))} />
            <SliderField label="Brightness" value={state.brightness} min={-100} max={100} onChange={(v) => commitState((p) => ({ ...p, brightness: v }))} />
            <SliderField label="Contrast" value={state.contrast} min={-100} max={100} onChange={(v) => commitState((p) => ({ ...p, contrast: v }))} />
          </div>
        </div>
      )}

      {/* CROP & ROTATE MODAL */}
      {cropModalOpen && (
        <div className="am-modal-backdrop" onClick={() => setCropModalOpen(false)}>
          <div className="am-modal" role="dialog" aria-label="Crop and Rotate" onClick={(e) => e.stopPropagation()}>
            <div className="am-modal-head">
              <strong>Crop & Rotate</strong>
              <span className="am-readout">{Math.round(canvasW * tempCrop.w)} × {Math.round(canvasH * tempCrop.h)}</span>
            </div>
            <div className="am-crop-preview" style={{ backgroundImage: `url(${sourcePreviewUrl})` }}>
              <div
                className="am-crop-box"
                style={{
                  left: `${tempCrop.x * 100}%`,
                  top: `${tempCrop.y * 100}%`,
                  width: `${tempCrop.w * 100}%`,
                  height: `${tempCrop.h * 100}%`,
                }}
              />
            </div>
            <div className="am-crop-controls">
              <div className="am-tool-group">
                <button
                  type="button"
                  className="am-secondary-btn"
                  aria-label="Rotate CCW"
                  onClick={() => setTempCrop((c) => ({ ...c, rotation: (c.rotation + 270) % 360 }))}
                >
                  <RotateCcw size={14} /> ↺
                </button>
                <button
                  type="button"
                  className="am-secondary-btn"
                  aria-label="Rotate CW"
                  onClick={() => setTempCrop((c) => ({ ...c, rotation: (c.rotation + 90) % 360 }))}
                >
                  <RotateCw size={14} /> ↻
                </button>
              </div>
              <SelectField
                label="Ratio"
                value={tempCrop.ratio}
                options={["Free", "1:1 (Square)", "4:5 (Portrait)", "3:4", "9:16 (Story)", "16:9 (Wide)", "4:3", "3:2"]}
                onChange={(ratio) => {
                  const map: Record<string, [number, number]> = {
                    Free: [1, 1],
                    "1:1 (Square)": [0.75, 0.75],
                    "4:5 (Portrait)": [0.72, 0.9],
                    "3:4": [0.72, 0.96],
                    "9:16 (Story)": [0.56, 1],
                    "16:9 (Wide)": [1, 0.56],
                    "4:3": [0.96, 0.72],
                    "3:2": [0.96, 0.64],
                  };
                  const [nw, nh] = map[ratio] ?? [1, 1];
                  setTempCrop((c) => ({
                    ...c,
                    ratio,
                    x: (1 - nw) / 2,
                    y: (1 - nh) / 2,
                    w: nw,
                    h: nh,
                  }));
                }}
              />
            </div>
            <div className="am-modal-actions">
              <button type="button" className="am-secondary-btn" onClick={() => setCropModalOpen(false)}>Cancel</button>
              <button
                type="button"
                className="am-cta-btn"
                onClick={() => {
                  commitState((p) => ({ ...p, crop: tempCrop }), true);
                  setCropModalOpen(false);
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LIBRARY MODAL */}
      {libraryOpen && (
        <div className="am-modal-backdrop" onClick={() => setLibraryOpen(false)}>
          <div className="am-library-modal" role="dialog" aria-label="Library" onClick={(e) => e.stopPropagation()}>
            <div className="am-library-head">
              <div className="am-library-head-title">
                <strong>Library</strong>
                <span className="am-library-sub">{LIBRARY_ITEMS.length} sample photos</span>
              </div>
              <div className="am-library-head-actions">
                <button
                  type="button"
                  className="am-library-upload-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={13} />
                  <span>Upload</span>
                </button>
                <button
                  type="button"
                  className="am-library-close-btn"
                  aria-label="Close library"
                  onClick={() => setLibraryOpen(false)}
                >
                  <X size={15} />
                </button>
              </div>
            </div>
            <div className="am-library-grid">
              {LIBRARY_ITEMS.map((item) => {
                const isSelected = !uploadedUrl && activeLibraryItem.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`am-lib-card ${isSelected ? "active" : ""}`}
                    onClick={() => {
                      setUploadedUrl(null);
                      setUploadedIsVideo(false);
                      setActiveLibraryItem(item);
                      setSourceVersion((v) => v + 1);
                      setLibraryOpen(false);
                      setToast(`Loaded ${item.title}`);
                    }}
                  >
                    <img src={item.url} alt={item.title} loading="lazy" />
                    <div className="am-lib-card-meta">
                      <strong>{item.title}</strong>
                      <small>{item.author} · {item.width}×{item.height}</small>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* INFO MODAL */}
      {infoModal && (
        <div className="am-modal-backdrop" onClick={() => setInfoModal(null)}>
          <div className="am-modal" role="dialog" onClick={(e) => e.stopPropagation()}>
            <div className="am-modal-head">
              <strong>{infoModal.title}</strong>
              <button type="button" className="am-icon-btn" onClick={() => setInfoModal(null)}>✕</button>
            </div>
            <p className="am-hint" style={{ fontSize: 13, lineHeight: 1.6 }}>{infoModal.body}</p>
            <div className="am-modal-actions">
              <button type="button" className="am-cta-btn" onClick={() => setInfoModal(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* TOAST */}
      {toast && (
        <div className="am-toast" role="status">
          <Check size={14} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

function StyleCard({
  styleDef,
  thumb,
  selected,
  favorited,
  onSelect,
  onToggleFav,
}: {
  styleDef: (typeof STYLES_CATALOG)[number];
  thumb: string;
  selected: boolean;
  favorited: boolean;
  onSelect: () => void;
  onToggleFav: () => void;
}) {
  return (
    <div className={`am-style-card ${selected ? "selected" : ""}`}>
      <button type="button" className="am-style-card-btn" onClick={onSelect}>
        <div className="am-style-thumb-wrap">
          <img src={thumb} alt={styleDef.name} className="am-style-thumb" loading="lazy" />
          {styleDef.isNewThisWeek && <span className="am-badge-new">New this week</span>}
          {styleDef.isNew && !styleDef.isNewThisWeek && <span className="am-badge-new">New</span>}
        </div>
        <span className="am-style-name">{styleDef.name}</span>
      </button>
      <button
        type="button"
        className={`am-fav-btn ${favorited ? "is-fav" : ""}`}
        aria-label={`Favorite ${styleDef.name}`}
        onClick={(e) => {
          e.stopPropagation();
          onToggleFav();
        }}
      >
        <Star size={11} fill={favorited ? "currentColor" : "none"} />
      </button>
    </div>
  );
}
