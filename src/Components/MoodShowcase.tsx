import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { DEFAULT_STUDIO_STATE, applyStyleDefaults, encodeShareState } from "../studio/catalog";

interface MoodPreset {
  id: string;
  name: string;
  treatment: string;
  modeTag: string;
  glyph: string;
  styleId: string;
  defaultCell: number;
  defaultContrast: number;
  renderKind: "ascii" | "dither" | "pixel" | "mosaic";
  imageUrl: string;
  imageAlt: string;
  categoryId: string;
}

const USE_CASE_TABS = [
  { id: "curious", label: "MADE FOR CURIOUS EYES", moodId: "golden-hour" },
  { id: "posters", label: "POSTERS", moodId: "golden-hour" },
  { id: "playlists", label: "PLAYLIST COVERS", moodId: "after-hours" },
  { id: "profile", label: "PROFILE ART", moodId: "blue-hour" },
  { id: "fun", label: "JUST FOR FUN", moodId: "pixel-radio" },
] as const;

const MOOD_PRESETS: MoodPreset[] = [
  {
    id: "after-hours",
    name: "After Hours",
    treatment: "ASCII treatment",
    modeTag: "ASCII",
    glyph: "@#%+=:.",
    styleId: "characters",
    defaultCell: 10,
    defaultContrast: 24,
    renderKind: "ascii",
    imageUrl: `${import.meta.env.BASE_URL}assets/aistudio/ville-kaisla-HNCSCpWrVJA-unsplash_fe71e6ef.jpg`,
    imageAlt: "Dark garage sports car illuminated by studio overhead strips",
    categoryId: "playlists",
  },
  {
    id: "golden-hour",
    name: "Golden Hour",
    treatment: "Dither treatment",
    modeTag: "DITHER",
    glyph: "▦ ░ ▒ ▓",
    styleId: "dither",
    defaultCell: 9,
    defaultContrast: 20,
    renderKind: "dither",
    imageUrl: `${import.meta.env.BASE_URL}assets/aistudio/samuel-elias-nadler-w8RT-3E61Ys-unsplash_3b7a2231.jpg`,
    imageAlt: "Warm amber sunset lighting over vintage headlight curves",
    categoryId: "posters",
  },
  {
    id: "pixel-radio",
    name: "Pixel Radio",
    treatment: "Pixel treatment",
    modeTag: "PIXEL",
    glyph: "▉ ▉ ▉",
    styleId: "pixel",
    defaultCell: 12,
    defaultContrast: 18,
    renderKind: "pixel",
    imageUrl: `${import.meta.env.BASE_URL}assets/aistudio/roberto-nickson-Yp9FdEqaCdk-unsplash_fbc20b54.jpg`,
    imageAlt: "Autumn golden foliage road with deep warm tones",
    categoryId: "fun",
  },
  {
    id: "blue-hour",
    name: "Blue Hour",
    treatment: "Mosaic treatment",
    modeTag: "MOSAIC",
    glyph: "◇ ◇ ◇",
    styleId: "mosaic",
    defaultCell: 11,
    defaultContrast: 16,
    renderKind: "mosaic",
    imageUrl: `${import.meta.env.BASE_URL}assets/aistudio/bastien-nvs-8WMK8cTY_z0-unsplash_e1bfd3e4.jpg`,
    imageAlt: "Twilight skyline silhouettes under fading dusk gradient",
    categoryId: "profile",
  },
];

const ASCII_RAMP = " .,:;irsXA253hMHGS#9B&@";

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : n;
}

function drawCoverFallback(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#1c232d");
  sky.addColorStop(0.5, "#6b6156");
  sky.addColorStop(0.82, "#c98b55");
  sky.addColorStop(1, "#e6a76c");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const sun = ctx.createRadialGradient(w * 0.65, h * 0.64, 6, w * 0.65, h * 0.64, w * 0.24);
  sun.addColorStop(0, "rgba(255, 243, 214, 0.96)");
  sun.addColorStop(0.42, "rgba(236, 213, 166, 0.48)");
  sun.addColorStop(1, "rgba(236, 213, 166, 0)");
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "#0e0c0a";
  ctx.beginPath();
  ctx.moveTo(0, h * 0.78);
  ctx.quadraticCurveTo(w * 0.28, h * 0.62, w * 0.56, h * 0.8);
  ctx.quadraticCurveTo(w * 0.8, h * 0.9, w, h * 0.76);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  ctx.fillRect(w * 0.24, h * 0.44, Math.max(18, w * 0.032), h * 0.26);
}

export default function MoodShowcase() {
  const navigate = useNavigate();
  const [activeCategory, setActiveCategory] = useState<string>("curious");
  const [selectedMoodId, setSelectedMoodId] = useState<string>("after-hours");
  const [cellSize, setCellSize] = useState<number>(10);
  const [contrast, setContrast] = useState<number>(20);
  const [splitPct, setSplitPct] = useState<number>(46);
  const [imageReadyMap, setImageReadyMap] = useState<Record<string, boolean>>({});

  const stageRef = useRef<HTMLDivElement>(null);
  const beforeCanvasRef = useRef<HTMLCanvasElement>(null);
  const afterCanvasRef = useRef<HTMLCanvasElement>(null);
  const draggingRef = useRef(false);
  const imagesRef = useRef<Record<string, HTMLImageElement>>({});

  const activeMood = useMemo(
    () => MOOD_PRESETS.find((m) => m.id === selectedMoodId) ?? MOOD_PRESETS[0],
    [selectedMoodId],
  );

  useEffect(() => {
    MOOD_PRESETS.forEach((mood) => {
      if (imagesRef.current[mood.id]) return;
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        setImageReadyMap((prev) => (prev[mood.id] ? prev : { ...prev, [mood.id]: true }));
      };
      img.src = mood.imageUrl;
      imagesRef.current[mood.id] = img;
    });
  }, []);

  const selectMood = useCallback((mood: MoodPreset, syncCategory = true) => {
    setSelectedMoodId(mood.id);
    setCellSize(mood.defaultCell);
    setContrast(mood.defaultContrast);
    if (syncCategory) {
      setActiveCategory(mood.categoryId);
    }
  }, []);

  const handleUseCaseSelect = (tabId: string, moodId: string) => {
    setActiveCategory(tabId);
    const mood = MOOD_PRESETS.find((m) => m.id === moodId);
    if (mood) {
      selectMood(mood, false);
    }
  };

  const renderShowcase = useCallback(() => {
    const beforeCanvas = beforeCanvasRef.current;
    const afterCanvas = afterCanvasRef.current;
    if (!beforeCanvas || !afterCanvas) return;

    const width = 820;
    const height = 520;
    if (beforeCanvas.width !== width) beforeCanvas.width = width;
    if (beforeCanvas.height !== height) beforeCanvas.height = height;
    if (afterCanvas.width !== width) afterCanvas.width = width;
    if (afterCanvas.height !== height) afterCanvas.height = height;

    const bCtx = beforeCanvas.getContext("2d", { willReadFrequently: true });
    const aCtx = afterCanvas.getContext("2d");
    if (!bCtx || !aCtx) return;

    const loadedImg = imagesRef.current[activeMood.id];
    if (loadedImg && loadedImg.complete && loadedImg.naturalWidth > 0) {
      const scale = Math.max(width / loadedImg.naturalWidth, height / loadedImg.naturalHeight);
      const dw = loadedImg.naturalWidth * scale;
      const dh = loadedImg.naturalHeight * scale;
      const dx = (width - dw) / 2;
      const dy = (height - dh) / 2;
      bCtx.clearRect(0, 0, width, height);
      bCtx.drawImage(loadedImg, dx, dy, dw, dh);
    } else {
      drawCoverFallback(bCtx, width, height);
    }

    const src = bCtx.getImageData(0, 0, width, height).data;
    const step = Math.max(4, Math.min(24, Math.round(cellSize)));
    const factor = (259 * (contrast + 255)) / (255 * (259 - contrast));

    aCtx.fillStyle = "#0b0a09";
    aCtx.fillRect(0, 0, width, height);

    if (activeMood.renderKind === "dither") {
      // Warm editorial halftone screen over warm tonal field
      aCtx.fillStyle = "#14110e";
      aCtx.fillRect(0, 0, width, height);
      const gap = Math.max(5, Math.round(step * 1.15));
      for (let y = Math.floor(gap / 2); y < height; y += gap) {
        for (let x = Math.floor(gap / 2); x < width; x += gap) {
          const i = (y * width + x) * 4;
          const r = clampByte(factor * (src[i] - 128) + 128);
          const g = clampByte(factor * (src[i + 1] - 128) + 128);
          const b = clampByte(factor * (src[i + 2] - 128) + 128);
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          const radius = Math.max(0.6, lum * (gap * 0.46));
          const warmR = Math.round(r * 0.72 + 236 * 0.28);
          const warmG = Math.round(g * 0.72 + 196 * 0.28);
          const warmB = Math.round(b * 0.72 + 132 * 0.28);
          aCtx.fillStyle = `rgb(${warmR}, ${warmG}, ${warmB})`;
          aCtx.beginPath();
          aCtx.arc(x, y, radius, 0, Math.PI * 2);
          aCtx.fill();
        }
      }
    } else if (activeMood.renderKind === "ascii") {
      const charStep = Math.max(6, Math.round(step * 1.05));
      aCtx.font = `600 ${Math.max(8, charStep)}px "IBM Plex Mono", ui-monospace, monospace`;
      aCtx.textAlign = "center";
      aCtx.textBaseline = "middle";
      for (let y = Math.floor(charStep / 2); y < height; y += charStep) {
        for (let x = Math.floor(charStep / 2); x < width; x += charStep) {
          const i = (y * width + x) * 4;
          const r = clampByte(factor * (src[i] - 128) + 128);
          const g = clampByte(factor * (src[i + 1] - 128) + 128);
          const b = clampByte(factor * (src[i + 2] - 128) + 128);
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          const glyphIdx = Math.min(ASCII_RAMP.length - 1, Math.max(0, Math.floor(lum * (ASCII_RAMP.length - 1))));
          const ch = ASCII_RAMP[glyphIdx];
          if (ch === " ") continue;
          const mixR = Math.round(r * 0.45 + 242 * 0.55);
          const mixG = Math.round(g * 0.45 + 218 * 0.55);
          const mixB = Math.round(b * 0.45 + 168 * 0.55);
          aCtx.fillStyle = lum > 0.78 ? "#fff3d6" : `rgb(${mixR}, ${mixG}, ${mixB})`;
          aCtx.fillText(ch, x, y);
        }
      }
    } else if (activeMood.renderKind === "pixel") {
      const box = Math.max(6, Math.round(step * 1.45));
      const pad = box >= 10 ? 1 : 0;
      for (let y = 0; y < height; y += box) {
        for (let x = 0; x < width; x += box) {
          const sx = Math.min(width - 1, x + Math.floor(box / 2));
          const sy = Math.min(height - 1, y + Math.floor(box / 2));
          const i = (sy * width + sx) * 4;
          const r = clampByte(factor * (src[i] - 128) + 128);
          const g = clampByte(factor * (src[i + 1] - 128) + 128);
          const b = clampByte(factor * (src[i + 2] - 128) + 128);
          // Subtle quantized step for graphic pixel character
          const qr = Math.round(r / 24) * 24;
          const qg = Math.round(g / 24) * 24;
          const qb = Math.round(b / 24) * 24;
          aCtx.fillStyle = `rgb(${clampByte(qr)}, ${clampByte(qg)}, ${clampByte(qb)})`;
          aCtx.fillRect(x, y, box - pad, box - pad);
        }
      }
    } else {
      // Mosaic faceted diamonds
      const tile = Math.max(8, Math.round(step * 1.65));
      const half = tile / 2;
      for (let y = 0; y < height + tile; y += tile) {
        const rowShift = (Math.floor(y / tile) % 2) * half;
        for (let x = -tile; x < width + tile; x += tile) {
          const cx = Math.min(width - 1, Math.max(0, Math.round(x + rowShift)));
          const cy = Math.min(height - 1, Math.max(0, Math.round(y)));
          const i = (cy * width + cx) * 4;
          const r = clampByte(factor * (src[i] - 128) + 128);
          const g = clampByte(factor * (src[i + 1] - 128) + 128);
          const b = clampByte(factor * (src[i + 2] - 128) + 128);
          aCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
          aCtx.beginPath();
          aCtx.moveTo(x + rowShift, y - half);
          aCtx.lineTo(x + rowShift + half, y);
          aCtx.lineTo(x + rowShift, y + half);
          aCtx.lineTo(x + rowShift - half, y);
          aCtx.closePath();
          aCtx.fill();
          aCtx.strokeStyle = "rgba(11, 10, 9, 0.45)";
          aCtx.lineWidth = 1;
          aCtx.stroke();
        }
      }
    }
  }, [activeMood, cellSize, contrast, imageReadyMap]);

  useEffect(() => {
    renderShowcase();
  }, [renderShowcase]);

  const updateSplitFromClientX = useCallback((clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const next = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.max(8, Math.min(92, next)));
  }, []);

  const handleStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSplitFromClientX(e.clientX);
  };

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateSplitFromClientX(e.clientX);
  };

  const handleStagePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (draggingRef.current) {
      draggingRef.current = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // pointer already released
      }
    }
  };

  const handleHandleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setSplitPct((v) => Math.max(8, v - 4));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setSplitPct((v) => Math.min(92, v + 4));
    }
  };

  const handleOpenInStudio = () => {
    const baseState = applyStyleDefaults(DEFAULT_STUDIO_STATE, activeMood.styleId);
    const nextState = {
      ...baseState,
      fontSize: cellSize,
      cellSize,
      contrast,
    };
    const encoded = encodeShareState(nextState);
    navigate(`/app?r=${encodeURIComponent(encoded)}`);
  };

  const cellPct = ((cellSize - 4) / (22 - 4)) * 100;
  const contrastPct = ((contrast - -40) / (80 - -40)) * 100;

  return (
    <>
      <section className="trust-line" aria-label="Studio use cases">
        {USE_CASE_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={activeCategory === tab.id ? "trust-tab active" : "trust-tab"}
            onClick={() => handleUseCaseSelect(tab.id, tab.moodId)}
          >
            {tab.label}
          </button>
        ))}
      </section>

      <section className="showcase-band" aria-labelledby="showcase-heading">
        <div className="showcase-inner">
          <div className="showcase-head">
            <div>
              <span className="eyebrow">A FEW PLACES TO START</span>
              <h2 id="showcase-heading">
                Pick a mood, then make it <em>yours.</em>
              </h2>
            </div>
            <Link to="/recipes" className="quiet-link whitespace-nowrap shrink-0">
              Browse the looks <ArrowRight size={14} />
            </Link>
          </div>

          <div className="showcase-grid">
            {/* Left: Interactive Before / After Live Preview */}
            <div
              ref={stageRef}
              className="showcase-stage"
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerUp}
            >
              <canvas
                ref={afterCanvasRef}
                className="showcase-canvas showcase-canvas-after"
                aria-label={`${activeMood.name} treated preview`}
              />
              <canvas
                ref={beforeCanvasRef}
                className="showcase-canvas showcase-canvas-before"
                style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                aria-label={activeMood.imageAlt}
              />

              <span className="showcase-corner-badge badge-before">BEFORE</span>
              <span className="showcase-corner-badge badge-after">AFTER</span>

              <div
                className="showcase-divider"
                style={{ left: `${splitPct}%` }}
                role="slider"
                tabIndex={0}
                aria-label="Drag to compare original and styled preview"
                aria-valuemin={8}
                aria-valuemax={92}
                aria-valuenow={Math.round(splitPct)}
                onKeyDown={handleHandleKeyDown}
              >
                <span className="showcase-handle" aria-hidden="true">
                  ‹ ›
                </span>
              </div>

              <div className="showcase-stage-bar">
                <div className="showcase-stage-meta">
                  <strong>{activeMood.name}</strong>
                  <span>
                    {activeMood.modeTag} · CELL {cellSize}
                  </span>
                </div>
                <span className="showcase-live-tag">LIVE PREVIEW</span>
              </div>
            </div>

            {/* Right: Mood Presets + Controls */}
            <aside className="showcase-sidebar" aria-label="Showcase mood and controls">
              <div className="showcase-mood-list" role="radiogroup" aria-label="Select mood treatment">
                {MOOD_PRESETS.map((mood) => {
                  const isActive = mood.id === activeMood.id;
                  return (
                    <button
                      key={mood.id}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      className={isActive ? "showcase-mood-card active" : "showcase-mood-card"}
                      onClick={() => selectMood(mood)}
                    >
                      <span className="showcase-mood-glyph" aria-hidden="true">
                        {mood.glyph}
                      </span>
                      <span className="showcase-mood-copy">
                        <strong>{mood.name}</strong>
                        <small>{mood.treatment}</small>
                      </span>
                      {isActive && <span className="showcase-mood-active">ACTIVE</span>}
                    </button>
                  );
                })}
              </div>

              <div className="showcase-controls">
                <div className="showcase-controls-title">CONTROLS</div>

                <label className="showcase-slider">
                  <div className="showcase-slider-row">
                    <span>Cell size</span>
                    <output>{cellSize}</output>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={22}
                    step={1}
                    value={cellSize}
                    style={{
                      background: `linear-gradient(90deg, #c9a45c ${cellPct}%, #2c2924 ${cellPct}%)`,
                    }}
                    onChange={(e) => setCellSize(Number(e.target.value))}
                  />
                </label>

                <label className="showcase-slider">
                  <div className="showcase-slider-row">
                    <span>Contrast</span>
                    <output>{contrast >= 0 ? `+${contrast}` : contrast}</output>
                  </div>
                  <input
                    type="range"
                    min={-40}
                    max={80}
                    step={1}
                    value={contrast}
                    style={{
                      background: `linear-gradient(90deg, #c9a45c ${contrastPct}%, #2c2924 ${contrastPct}%)`,
                    }}
                    onChange={(e) => setContrast(Number(e.target.value))}
                  />
                </label>

                <button type="button" className="showcase-cta" onClick={handleOpenInStudio}>
                  Make it yours
                </button>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
