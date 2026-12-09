import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { BrowserRouter, Link, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  CircleHelp,
  Copy,
  FileImage,
  ImagePlus,
  Menu,
  Moon,
  Play,
  RotateCcw,
  Sparkles,
  Upload,
  WandSparkles,
  X,
} from "lucide-react";
import "./App.css";

type StudioTab = "Realtime" | "Generative";
type Panel = "library" | "recipes" | "export" | "help" | null;
type StyleName =
  | "ASCII"
  | "Dither"
  | "Blocks"
  | "Dots"
  | "Pixel"
  | "Mosaic"
  | "Braille"
  | "Lines"
  | "Mixed"
  | "LEGO"
  | "Voxel"
  | "Glitch";

const STYLES: { name: StyleName; category: string; glyph: string }[] = [
  { name: "ASCII", category: "Characters", glyph: "A" },
  { name: "Dither", category: "Print", glyph: "▦" },
  { name: "Blocks", category: "Geometric", glyph: "▰" },
  { name: "Dots", category: "Geometric", glyph: "⠿" },
  { name: "Pixel", category: "Retro", glyph: "▥" },
  { name: "Mosaic", category: "Geometric", glyph: "◇" },
  { name: "Braille", category: "Characters", glyph: "⠿" },
  { name: "Lines", category: "Print", glyph: "≋" },
  { name: "Mixed", category: "Characters", glyph: "▤" },
  { name: "LEGO", category: "Geometric", glyph: "▦" },
  { name: "Voxel", category: "Geometric", glyph: "▧" },
  { name: "Glitch", category: "Retro", glyph: "⌁" },
];

const RECIPES: { name: string; style: StyleName; color: string; note: string }[] = [
  { name: "After Hours", style: "ASCII", color: "#b8ff65", note: "Terminal green · soft vignette" },
  { name: "Ink & Paper", style: "Dither", color: "#f0d7b2", note: "Warm monochrome · print grain" },
  { name: "Pixel Radio", style: "Pixel", color: "#ed75c8", note: "Arcade pink · chunky pixels" },
  { name: "Blue Hour", style: "Mosaic", color: "#65c7ff", note: "Cool glass · tiled mosaic" },
  { name: "Little Blocks", style: "LEGO", color: "#ffb84d", note: "Bright blocks · toy texture" },
  { name: "Signal Lost", style: "Glitch", color: "#bba2ff", note: "Violet signal · scan lines" },
];

const CATEGORIES = ["All", "Characters", "Geometric", "Print", "Retro"];
const RAMP = " .,:;irsXA253hMHGS#9B&@";
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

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
) {
  const width = 960;
  const height = 600;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const sample = document.createElement("canvas");
  const cols = Math.max(42, Math.round(54 + density * 0.8));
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
  sampleCtx.drawImage(source, (cols - drawWidth) / 2, (rows - drawHeight) / 2, drawWidth, drawHeight);
  const pixels = sampleCtx.getImageData(0, 0, cols, rows).data;
  const cellW = width / cols;
  const cellH = height / rows;
  const monochrome = ["ASCII", "Dither", "Braille", "Lines"].includes(style);
  const chars = style === "Mixed" ? " .-+*#@" : RAMP;
  const font = Math.max(5, cellH * 1.05);

  ctx.fillStyle = "#101411";
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${font}px ui-monospace, SFMono-Regular, Menlo, monospace`;

  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const offset = (y * cols + x) * 4;
      const red = pixels[offset];
      const green = pixels[offset + 1];
      const blue = pixels[offset + 2];
      const originalLuma = (red * 0.2126 + green * 0.7152 + blue * 0.0722) / 255;
      const luma = Math.max(0, Math.min(1, (originalLuma - 0.5) * (contrast / 50) + 0.5));
      const adjustedSaturation = saturation / 100;
      const gray = Math.round(luma * 255);
      const r = monochrome ? Math.round(gray * (color === "#b8ff65" ? 0.48 : 1)) : red * adjustedSaturation + gray * (1 - adjustedSaturation);
      const g = monochrome ? gray : green * adjustedSaturation + gray * (1 - adjustedSaturation);
      const b = monochrome ? Math.round(gray * (color === "#b8ff65" ? 0.72 : 1)) : blue * adjustedSaturation + gray * (1 - adjustedSaturation);
      const cellX = x * cellW;
      const cellY = y * cellH;
      const fill = monochrome ? color : `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
      const charIndex = Math.max(0, Math.min(chars.length - 1, Math.round(luma * (chars.length - 1))));

      if (style === "ASCII" || style === "Mixed") {
        ctx.fillStyle = fill;
        if (style === "Mixed" && (x + y) % 4 === 0) {
          ctx.fillRect(cellX, cellY, cellW, cellH);
        } else {
          ctx.fillText(chars[charIndex], cellX + cellW / 2, cellY + cellH / 2);
        }
      } else if (style === "Braille") {
        const code = Math.max(0, Math.min(255, Math.round(luma * 255)));
        ctx.fillStyle = color;
        ctx.fillText(String.fromCharCode(0x2800 + code), cellX + cellW / 2, cellY + cellH / 2);
      } else if (style === "Dither") {
        const threshold = BAYER[y % 4][x % 4] / 16;
        if (luma > threshold) {
          ctx.fillStyle = color;
          ctx.fillRect(cellX, cellY, cellW * 0.88, cellH * 0.88);
        }
      } else if (style === "Dots") {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(cellX + cellW / 2, cellY + cellH / 2, Math.max(1, luma * cellH * 0.45), 0, Math.PI * 2);
        ctx.fill();
      } else if (style === "Lines") {
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.15 + luma * 0.85;
        ctx.lineWidth = Math.max(1, cellH * 0.09);
        ctx.beginPath();
        ctx.moveTo(cellX, cellY + cellH / 2);
        ctx.lineTo(cellX + cellW, cellY + cellH / 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = fill;
        const gap = style === "Pixel" ? 0 : cellW * 0.08;
        const size = cellW * (0.25 + luma * 0.72);
        ctx.fillRect(cellX + gap, cellY + gap, style === "Blocks" ? cellW - gap : size, style === "Blocks" ? cellH - gap : size);
        if (style === "Voxel" || style === "LEGO") {
          ctx.fillStyle = "rgba(255,255,255,.18)";
          ctx.fillRect(cellX + gap, cellY + gap, Math.max(1, size * 0.16), Math.max(1, size * 0.16));
          if (style === "LEGO" && luma > 0.48) {
            ctx.beginPath();
            ctx.arc(cellX + cellW / 2, cellY + cellH * 0.29, Math.max(1, cellH * 0.11), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        if (style === "Mosaic") {
          ctx.save();
          ctx.translate(cellX + cellW / 2, cellY + cellH / 2);
          ctx.rotate((x + y) % 2 ? Math.PI / 4 : 0);
          ctx.fillRect(-size / 2, -size / 2, size, size);
          ctx.restore();
        }
        if (style === "Glitch" && (x * 7 + y * 11) % 37 === 0) {
          ctx.fillStyle = "#ff5d7a";
          ctx.fillRect(cellX - cellW, cellY, cellW * 2, cellH);
        }
      }
    }
  }

  if (effects.scanlines) {
    ctx.fillStyle = "rgba(0,0,0,.22)";
    for (let y = 0; y < height; y += 5) ctx.fillRect(0, y, width, 1);
  }
  if (effects.glitch && style !== "Glitch") {
    ctx.fillStyle = "rgba(255,55,120,.16)";
    for (let y = 19; y < height; y += 83) ctx.fillRect(0, y, width, 3);
  }
  if (effects.vignette) {
    const vignette = ctx.createRadialGradient(width / 2, height / 2, height * 0.2, width / 2, height / 2, width * 0.68);
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(1, "rgba(0,0,0,.68)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  }
}

function Header({ studio = false }: { studio?: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className={menuOpen ? "topbar menu-open" : "topbar"}>
      <Link to="/" className="brand" aria-label="Glyph Lab home">
        <span className="brand-mark">g<span>.</span></span>
        <span>glyph<span className="brand-light">lab</span></span>
      </Link>
      <nav className={menuOpen ? "top-links open" : "top-links"}>
        <Link to="/app" className={studio ? "top-link active" : "top-link"}>Studio</Link>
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
            <h1>Make images<br />speak in <em>pixels.</em></h1>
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
        <section className="bottom-cta">
          <div><span className="eyebrow">YOUR NEXT HAPPY ACCIDENT</span><h2>Go make a little <em>noise.</em></h2></div>
          <button className="button-primary" onClick={() => navigate("/app")}>Open the studio <ArrowRight size={16} /></button>
        </section>
      </main>
      <footer className="site-footer"><Link to="/" className="brand"><span className="brand-mark">g<span>.</span></span><span>glyph<span className="brand-light">lab</span></span></Link><span>Made for images that want to be something else.</span><span>Runs in your browser · Keep the pixels close</span></footer>
    </div>
  );
}

function StudioPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const styleSearchRef = useRef<HTMLInputElement>(null);
  const [style, setStyle] = useState<StyleName>("Dither");
  const [tab, setTab] = useState<StudioTab>("Realtime");
  const [category, setCategory] = useState("All");
  const [panel, setPanel] = useState<Panel>(null);
  const [styleSearch, setStyleSearch] = useState("");
  const [promptText, setPromptText] = useState("");
  const [color, setColor] = useState("#b8ff65");
  const [density, setDensity] = useState(55);
  const [contrast, setContrast] = useState(58);
  const [saturation, setSaturation] = useState(92);
  const [effects, setEffects] = useState({ scanlines: false, vignette: true, glitch: false });
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceReady, setSourceReady] = useState(false);
  const [isVideo, setIsVideo] = useState(false);
  const [fileName, setFileName] = useState("");
  const [exportScale, setExportScale] = useState("1× · 960 × 600");
  const [notice, setNotice] = useState("");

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
    const draw = () => {
      let source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | null = null;
      if (sourceUrl && sourceReady && isVideo && videoRef.current?.readyState && videoRef.current.readyState >= 2) {
        source = videoRef.current;
      } else if (sourceUrl && sourceReady && !isVideo && imageRef.current?.complete && imageRef.current.naturalWidth > 0) {
        source = imageRef.current;
      }
      renderArtwork(canvas, source, style, color, density, contrast, saturation, effects);
      if (isVideo && sourceReady && sourceUrl) frame = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(frame); };
  }, [sourceUrl, sourceReady, isVideo, style, color, density, contrast, saturation, effects]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 2600);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(() => () => {
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
  }, [sourceUrl]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPanel(null);
      if (event.key === "/" && !["INPUT", "TEXTAREA"].includes((event.target as HTMLElement).tagName)) {
        event.preventDefault();
        styleSearchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const selectStyle = (nextStyle: StyleName) => {
    setStyle(nextStyle);
    setTab("Realtime");
  };

  const loadFile = (file: File) => {
    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
      setNotice("Choose an image or video file.");
      return;
    }
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    setSourceUrl(URL.createObjectURL(file));
    setSourceReady(false);
    setIsVideo(file.type.startsWith("video/"));
    setFileName(file.name);
    setPanel(null);
  };

  const handleUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) loadFile(file);
    event.target.value = "";
  };

  const chooseRecipe = (recipe: typeof RECIPES[number]) => {
    setStyle(recipe.style);
    setColor(recipe.color);
    setEffects({ scanlines: recipe.style === "Glitch", vignette: true, glitch: recipe.style === "Glitch" });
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
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("Your PNG is ready.");
      setPanel(null);
    }, "image/png");
  };

  const copyArtwork = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    const width = 96;
    const height = 40;
    const temp = document.createElement("canvas");
    temp.width = width;
    temp.height = height;
    const tempCtx = temp.getContext("2d", { willReadFrequently: true });
    if (!tempCtx) return;
    tempCtx.drawImage(canvas, 0, 0, width, height);
    const pixels = tempCtx.getImageData(0, 0, width, height).data;
    const output: string[] = [];
    for (let y = 0; y < height; y += 1) {
      let line = "";
      for (let x = 0; x < width; x += 1) {
        const at = (y * width + x) * 4;
        const luma = (pixels[at] * 0.2126 + pixels[at + 1] * 0.7152 + pixels[at + 2] * 0.0722) / 255;
        line += RAMP[Math.round(luma * (RAMP.length - 1))];
      }
      output.push(line);
    }
    try {
      await navigator.clipboard.writeText(output.join("\n"));
      setNotice("ASCII text copied to clipboard.");
    } catch {
      setNotice("Clipboard access is unavailable in this browser.");
    }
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
            <div className="panel-title"><span>01 / TEXTURE</span><button className="tiny-action" onClick={() => { setCategory("All"); setStyleSearch(""); }} aria-label="Reset style filters"><RotateCcw size={13} /></button></div>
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
            <div className="preview-frame" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const file = event.dataTransfer.files[0]; if (file) loadFile(file); }}>
              <canvas ref={canvasRef} className="art-canvas" aria-label={`${style} artwork preview`} />
              {sourceUrl && isVideo && <video ref={videoRef} className="hidden-media" src={sourceUrl} muted loop autoPlay playsInline onLoadedData={() => { setSourceReady(true); setNotice("Video loaded. Preview is animating."); }} />}
              {sourceUrl && !isVideo && <img ref={imageRef} className="hidden-media" src={sourceUrl} alt="" onLoad={() => { setSourceReady(true); setNotice("Image loaded into the studio."); }} />}
              <div className="canvas-badge">{style.toUpperCase()} / LIVE</div>
              <button className="canvas-expand" aria-label="Open export options" onClick={() => setPanel("export")}><ArrowDownToLine size={15} /></button>
            </div>
            <div className="preview-footer"><span>PREVIEW · 960 × 600</span><span>Drop an image or clip into the window to begin</span></div>
            <div className="action-dock">
              <button onClick={() => setPanel("library")}><Upload size={16} /><span>Upload</span></button>
              <button onClick={() => setPanel("recipes")}><FileImage size={16} /><span>Looks</span></button>
              <button onClick={() => { const next = STYLES[Math.floor(Math.random() * STYLES.length)]; selectStyle(next.name); setNotice(`A little inspiration: ${next.name}.`); }}><WandSparkles size={16} /><span>Surprise me</span></button>
              <span className="dock-divider" />
              <button className="dock-export" onClick={() => setPanel("export")}><ArrowDownToLine size={16} /><span>Export</span></button>
            </div>
          </section>

          <aside className="control-rail">
            <div className="panel-title"><span>02 / MAKE IT YOURS</span><button className="tiny-action" onClick={() => { setDensity(55); setContrast(58); setSaturation(92); setEffects({ scanlines: false, vignette: true, glitch: false }); }} aria-label="Reset adjustments"><RotateCcw size={13} /></button></div>
            <div className="control-section">
              <div className="control-heading"><span>Ink color</span><span className="hex-label">{color.toUpperCase()}</span></div>
              <div className="swatch-row">
                {["#b8ff65", "#65c7ff", "#ed75c8", "#ffb84d", "#f0eee3", "#15191b"].map((swatch) => <button key={swatch} className={color === swatch ? "color-swatch selected" : "color-swatch"} style={{ backgroundColor: swatch }} onClick={() => setColor(swatch)} aria-label={`Set ink to ${swatch}`} />)}
                <label className="custom-color" title="Choose a custom color"><span>+</span><input type="color" value={color} onChange={(event) => setColor(event.target.value)} aria-label="Choose custom ink color" /></label>
              </div>
            </div>
            <SliderControl label="Texture density" value={density} min={10} max={90} suffix="%" onChange={setDensity} />
            <SliderControl label="Contrast" value={contrast} min={10} max={100} onChange={setContrast} />
            <SliderControl label="Color" value={saturation} min={0} max={150} suffix="%" onChange={setSaturation} />
            <div className="control-section effects-section">
              <div className="control-heading"><span>Finishing touches</span><span className="subtle-count">03</span></div>
              {([
                ["scanlines", "Scan lines"],
                ["vignette", "Soft vignette"],
                ["glitch", "Signal drift"],
              ] as const).map(([key, label]) => (
                <label className="toggle-row" key={key}><span>{label}</span><input type="checkbox" checked={effects[key]} onChange={(event) => setEffects({ ...effects, [key]: event.target.checked })} /><span className="toggle-ui" /></label>
              ))}
            </div>
            <div className="hint-card"><Moon size={14} /><span>Small tweaks are the fun part.</span></div>
          </aside>
        </div>
        <input ref={fileInputRef} className="hidden-input" type="file" accept="image/*,video/*" aria-label="Upload an image or video file" onChange={handleUpload} />
      </main>

      {panel && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setPanel(null)}>
        <section className="studio-modal" role="dialog" aria-modal="true" aria-labelledby="modal-heading">
          <div className="modal-head"><div><span className="eyebrow">GLYPHLAB / STUDIO</span><h2 id="modal-heading">{panel === "library" ? "Bring in a picture" : panel === "recipes" ? "A few ready-made looks" : panel === "export" ? "Save your creation" : "A quick note"}</h2></div><button className="icon-button" aria-label="Close dialog" onClick={() => setPanel(null)}><X size={18} /></button></div>
          {panel === "library" && <div className="upload-drop" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const file = event.dataTransfer.files[0]; if (file) loadFile(file); }}>
            <div className="upload-mark"><ImagePlus size={25} /></div><h3>Drop it right here</h3><p>JPG, PNG, GIF, WEBP, MP4, or WEBM. Your files stay in this browser.</p><button className="button-primary" onClick={() => fileInputRef.current?.click()}>Browse files <ArrowRight size={15} /></button>
            <span className="upload-or">or try the built-in sunset sample</span><button className="text-button" onClick={() => { setSourceUrl(""); setSourceReady(false); setFileName(""); setIsVideo(false); setPanel(null); }}>Use sample image</button>
          </div>}
          {panel === "recipes" && <div className="recipe-grid">{RECIPES.map((recipe, index) => <button className={`recipe-card recipe-${index}`} key={recipe.name} onClick={() => chooseRecipe(recipe)}><span className="recipe-art" style={{ color: recipe.color }}>{recipe.style === "ASCII" ? "@#%+=:." : recipe.style === "Dither" ? "░▒▓▒░" : recipe.style === "Pixel" ? "▉ ▉ ▉" : recipe.style === "Mosaic" ? "◇ ◆ ◇" : recipe.style === "LEGO" ? "▦ ▦ ▦" : "⌁ ╳ ⌁"}</span><span className="recipe-name">{recipe.name}</span><span className="recipe-note">{recipe.note}</span><span className="recipe-use">Use this look <ArrowRight size={12} /></span></button>)}</div>}
          {panel === "export" && <div className="export-body"><div className="export-preview"><canvas ref={(element) => { if (element && canvasRef.current) { element.width = 160; element.height = 100; element.getContext("2d")?.drawImage(canvasRef.current, 0, 0, 160, 100); } }} /></div><div className="export-details"><strong>PNG image</strong><span>Ready to save · {style} finish</span><label className="export-select-label">Image size<select value={exportScale} onChange={(event) => setExportScale(event.target.value)}><option>1× · 960 × 600</option><option>2× · 1920 × 1200</option><option>3× · 2880 × 1800</option></select><ChevronDown size={14} /></label><button className="button-primary full-button" onClick={saveArtwork}><ArrowDownToLine size={15} /> Download PNG</button><button className="copy-button" onClick={copyArtwork}><Copy size={14} /> Copy ASCII text</button></div></div>}
          {panel === "help" && <div className="help-copy"><CircleHelp size={20} /><p>Pick a texture from the left, adjust the controls on the right, and use Export to save a PNG or copy a text rendering. Image and video previews are processed locally in your browser.</p></div>}
        </section>
      </div>}
      {notice && <div role="status" className="toast-message"><Check size={15} />{notice}<button onClick={() => setNotice("")} aria-label="Dismiss notification"><X size={13} /></button></div>}
      <button className="help-fab" aria-label="Help" onClick={() => setPanel("help")}><CircleHelp size={17} /></button>
    </div>
  );
}

function SliderControl({ label, value, min, max, suffix = "", onChange }: { label: string; value: number; min: number; max: number; suffix?: string; onChange: (value: number) => void }) {
  return <div className="range-control"><div className="control-heading"><label>{label}</label><span className="hex-label">{value}{suffix}</span></div><input type="range" min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} aria-label={label} /></div>;
}

function RecipesPage() {
  const navigate = useNavigate();
  return <div className="marketing"><Header /><main className="directory-page"><Link to="/" className="back-link"><ArrowLeft size={14} /> Home</Link><span className="eyebrow">A STARTING POINT, NOT A RULEBOOK</span><h1>Little recipes for <em>big moods.</em></h1><p>Pick a treatment and open it in the studio. Your own photo will make it yours.</p><div className="directory-grid">{RECIPES.map((recipe, index) => <button key={recipe.name} className={`recipe-card recipe-${index}`} onClick={() => navigate(`/app?style=${recipe.style}&color=${encodeURIComponent(recipe.color)}`)}><span className="recipe-art" style={{ color: recipe.color }}>{recipe.style === "ASCII" ? "@#%+=:." : recipe.style === "Dither" ? "░▒▓▒░" : recipe.style === "Pixel" ? "▉ ▉ ▉" : recipe.style === "Mosaic" ? "◇ ◆ ◇" : recipe.style === "LEGO" ? "▦ ▦ ▦" : "⌁ ╳ ⌁"}</span><span className="recipe-name">{recipe.name}</span><span className="recipe-note">{recipe.note}</span><span className="recipe-use">Open in studio <ArrowRight size={12} /></span></button>)}</div></main><footer className="site-footer"><Link to="/" className="brand"><span className="brand-mark">g<span>.</span></span><span>glyph<span className="brand-light">lab</span></span></Link><span>Made for images that want to be something else.</span><span>Runs in your browser · Keep the pixels close</span></footer></div>;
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
  return <div className="marketing"><Header /><main className="directory-page"><Link to="/" className="back-link"><ArrowLeft size={14} /> Home</Link><span className="eyebrow">A GALLERY OF HAPPY ACCIDENTS</span><h1>Made of little <em>pixels.</em></h1><p>A handful of directions to try. Pick one to open its texture in the studio, then bring your own image.</p><div className="directory-grid">{examples.map((example) => <button key={example.title} className="recipe-card" onClick={() => navigate(`/app?style=${example.style}&color=${encodeURIComponent(example.color)}`)}><span className="recipe-art" style={{ color: example.color }}>{example.glyphs}</span><span className="recipe-name">{example.title}</span><span className="recipe-note">{example.style} texture · made in the browser</span><span className="recipe-use">Try this texture <ArrowRight size={12} /></span></button>)}</div></main><footer className="site-footer"><Link to="/" className="brand"><span className="brand-mark">g<span>.</span></span><span>glyph<span className="brand-light">lab</span></span></Link><span>Made for images that want to be something else.</span><span>Runs in your browser · Keep the pixels close</span></footer></div>;
}

function AppRoutes() {
  return <Routes><Route path="/" element={<HomePage />} /><Route path="/app" element={<StudioPage />} /><Route path="/recipes" element={<RecipesPage />} /><Route path="/community" element={<CommunityPage />} /><Route path="*" element={<HomePage />} /></Routes>;
}

export default function App() {
  return <BrowserRouter><AppRoutes /></BrowserRouter>;
}
