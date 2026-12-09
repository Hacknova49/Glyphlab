import React, { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowDownToLine, Check, ImagePlus, Plus, X, ZoomIn, ZoomOut } from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────

type StyleName =
  | "ASCII" | "Dither" | "Blocks" | "Dots" | "Pixel" | "Mosaic" | "Braille"
  | "Lines" | "Mixed" | "LEGO" | "Voxel" | "Glitch" | "Cross" | "Diamond"
  | "Diagonal" | "Disco" | "Keycap" | "Block";

type CharacterSetName =
  | "Standard" | "Classic" | "Ink" | "Binary"
  | "Hacker" | "Math" | "Katakana" | "Blocks";

type NodeKind = "source" | "style" | "output" | "extra";

interface FlowNode {
  id:    string;
  kind:  NodeKind;
  label: string;
  pos:   { x: number; y: number };
}

// ─── Constants ───────────────────────────────────────────────────────────────

const FLOW_STYLES: StyleName[] = [
  "ASCII","Dither","Blocks","Dots","Pixel","Mosaic","Braille",
  "Lines","Mixed","LEGO","Voxel","Glitch","Cross","Diamond","Diagonal","Disco",
];

const STYLE_GLYPHS: Partial<Record<StyleName, string>> = {
  ASCII:"@", Dither:"░", Blocks:"▉", Dots:"⠿", Pixel:"▥", Mosaic:"◇",
  Braille:"⠿", Lines:"≋", Mixed:"▤", LEGO:"▦", Voxel:"▧", Glitch:"⌁",
  Cross:"+", Diamond:"◇", Diagonal:"╱", Disco:"✦",
};

const CHARACTER_SETS: CharacterSetName[] = [
  "Standard","Classic","Ink","Binary","Hacker","Math","Katakana","Blocks",
];

const EFFECT_GROUPS = [
  {
    group: "COLOUR",
    items: [
      { name: "Grayscale",  glyph: "⬜" },
      { name: "Saturation", glyph: "◈" },
      { name: "Color",      glyph: "🌈" },
    ],
  },
  {
    group: "BLUR & LENS",
    items: [
      { name: "Gaussian Blur", glyph: "○" },
      { name: "Lens Blur",     glyph: "◎" },
      { name: "Tilt-Shift",    glyph: "⊟" },
      { name: "Directional",   glyph: "→" },
      { name: "Radial Blur",   glyph: "◉" },
      { name: "Zoom Blur",     glyph: "⊕" },
      { name: "Glassy",        glyph: "◻" },
      { name: "Perspective",   glyph: "⌗" },
    ],
  },
  {
    group: "POST FX",
    items: [
      { name: "Levels",        glyph: "▬", pro: true },
      { name: "Curves",        glyph: "〰", pro: true },
      { name: "Vignette",      glyph: "⬛" },
      { name: "Scan Lines",    glyph: "≡" },
      { name: "CRT Curvature", glyph: "▬" },
      { name: "Chromatic",     glyph: "⊕" },
      { name: "Bloom",         glyph: "✦" },
      { name: "Film Grain",    glyph: "▒" },
      { name: "Glitch",        glyph: "⌁" },
      { name: "RGB Split",     glyph: "⊕" },
      { name: "Pixelate",      glyph: "▥" },
      { name: "Halftone",      glyph: "○" },
      { name: "Film Dust",     glyph: "·" },
      { name: "Noise",         glyph: "▓" },
      { name: "Sharpen",       glyph: "◆" },
    ],
  },
];

const DEFAULT_NODES: FlowNode[] = [
  { id: "source", kind: "source", label: "SOURCE", pos: { x:  50, y: 100 } },
  { id: "style",  kind: "style",  label: "STYLE",  pos: { x: 400, y:  60 } },
  { id: "output", kind: "output", label: "OUTPUT", pos: { x: 750, y: 100 } },
];

// ─── Shared style tokens ──────────────────────────────────────────────────────

const T = {
  bg:         "#0e0e0e",
  bgPanel:    "#161616",
  bgControl:  "#1e1e1e",
  bgHover:    "#28282a",
  border:     "rgba(255,255,255,0.07)",
  borderSel:  "rgba(245,245,245,0.85)",
  text:       "#f5f5f5",
  textMuted:  "rgba(255,255,255,0.45)",
  textDim:    "rgba(255,255,255,0.28)",
  accent:     "#b8ff65",
  blue:       "#38bdf8",
};

const css = {
  iconBtn: {
    width: 28, height: 28, border: "none", background: "transparent",
    color: T.textMuted, cursor: "pointer",
    display: "flex", alignItems: "center", justifyContent: "center",
  } as React.CSSProperties,
  ghostBtn: {
    height: 30, padding: "0 10px", border: `1px solid rgba(255,255,255,0.12)`,
    background: "transparent", color: "rgba(255,255,255,0.65)",
    fontSize: 11, cursor: "pointer", borderRadius: 3,
  } as React.CSSProperties,
  barBtn: {
    height: 32, padding: "0 14px", border: `1px solid rgba(255,255,255,0.1)`,
    background: "transparent", color: "rgba(255,255,255,0.65)",
    fontSize: 11, cursor: "pointer",
    display: "flex", alignItems: "center", gap: 6,
  } as React.CSSProperties,
  sel: {
    height: 22, padding: "0 6px",
    background: "#111", border: `1px solid rgba(255,255,255,0.1)`,
    color: "rgba(255,255,255,0.75)", fontSize: 10, cursor: "pointer",
  } as React.CSSProperties,
  inlineSel: {
    flex: 1, height: 20, padding: "0 4px",
    background: T.bgControl, border: `1px solid rgba(255,255,255,0.1)`,
    color: "rgba(255,255,255,0.7)", fontSize: 9,
  } as React.CSSProperties,
  fieldLabel: {
    width: 94, fontSize: 9, color: T.textMuted, flexShrink: 0,
  } as React.CSSProperties,
  sectionHead: {
    fontSize: 8, letterSpacing: 1.3, color: T.textDim, marginBottom: 10, marginTop: 2,
  } as React.CSSProperties,
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function SliderRow({ label, value, min = 0, max = 100, onChange }: {
  label: string; value: number; min?: number; max?: number;
  onChange: (v: number) => void;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
      <span style={css.fieldLabel}>{label}</span>
      <input type="range" min={min} max={max} value={value}
        onMouseDown={e => e.stopPropagation()}
        onChange={e => onChange(Number(e.target.value))}
        style={{ flex: 1, accentColor: T.accent }}
      />
      <span style={{ width: 24, fontSize: 9, color: T.textMuted, textAlign: "right" }}>{value}</span>
    </div>
  );
}

function TogRow({ label, checked, onChange }: {
  label: string; checked: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 5, cursor: "pointer" }}
      onMouseDown={e => e.stopPropagation()}>
      <span style={{ fontSize: 9, color: T.textMuted }}>{label}</span>
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} style={{ accentColor: T.accent }} />
    </label>
  );
}

function Port({ side }: { side: "left" | "right" }) {
  return (
    <div style={{
      position: "absolute", top: 28, [side]: -5,
      width: 9, height: 9,
      background: T.bgPanel, border: `1px solid rgba(255,255,255,0.45)`,
      zIndex: 2,
    }} />
  );
}

function NodeShell({ node, selected, onSelect, onDrag, hasIn = true, hasOut = true, header, children }: {
  node: FlowNode; selected: boolean;
  onSelect: (e: React.MouseEvent) => void;
  onDrag: (e: React.MouseEvent) => void;
  hasIn?: boolean; hasOut?: boolean;
  header: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div style={{
      position: "absolute", left: node.pos.x, top: node.pos.y,
      width: 290, background: T.bgPanel,
      border: `1px solid ${selected ? T.borderSel : T.border}`,
      userSelect: "none", zIndex: selected ? 10 : 1,
    }} onClick={onSelect}>
      {hasIn  && <Port side="left"  />}
      {hasOut && <Port side="right" />}
      {/* Drag handle */}
      <div onMouseDown={onDrag}
        style={{ display: "flex", alignItems: "center", gap: 7, padding: "7px 10px", borderBottom: `1px solid ${T.border}`, cursor: "grab", background: "#1a1a1a", minHeight: 36 }}>
        <span style={{ color: T.textDim, fontSize: 10, letterSpacing: 3, flexShrink: 0 }}>⠿⠿</span>
        {header}
      </div>
      {children && <div>{children}</div>}
    </div>
  );
}

function Wires({ nodes }: { nodes: FlowNode[] }) {
  const W = 290;
  const portOut = (n: FlowNode) => ({ x: n.pos.x + W, y: n.pos.y + 29 });
  const portIn  = (n: FlowNode) => ({ x: n.pos.x,     y: n.pos.y + 29 });
  const ordered = ["source","style","output"]
    .map(id => nodes.find(n => n.id === id))
    .filter((n): n is FlowNode => !!n);

  return (
    <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible", pointerEvents: "none" }}>
      {ordered.slice(0,-1).map((a, i) => {
        const b  = ordered[i+1];
        const fr = portOut(a);
        const to = portIn(b);
        return (
          <path key={`${a.id}-${b.id}`}
            d={`M${fr.x},${fr.y} C${fr.x+70},${fr.y} ${to.x-70},${to.y} ${to.x},${to.y}`}
            fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.3" />
        );
      })}
    </svg>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export default function FlowPage() {
  const navigate = useNavigate();
  const outputRef  = useRef<HTMLCanvasElement>(null);
  const imageRef   = useRef<HTMLImageElement>(null);
  const fileRef    = useRef<HTMLInputElement>(null);

  // State
  const [zoom,           setZoom]           = useState(91);
  const [leftTab,        setLeftTab]        = useState<"Styles"|"Effects">("Styles");
  const [nodes,          setNodes]          = useState<FlowNode[]>(DEFAULT_NODES);
  const [selId,          setSelId]          = useState<string>("style");
  const [sourceMode,     setSourceMode]     = useState<"Image"|"Video"|"Gradient">("Image");
  const [srcUrl,         setSrcUrl]         = useState("");
  const [srcReady,       setSrcReady]       = useState(false);
  const [fileName,       setFileName]       = useState("bg-2.jpg");
  const [style,          setStyle]          = useState<StyleName>("ASCII");
  const [charSet,        setCharSet]        = useState<CharacterSetName>("Standard");
  const [fontSize,       setFontSize]       = useState(11);
  const [charOpacity,    setCharOpacity]    = useState(100);
  const [coverage,       setCoverage]       = useState(100);
  const [hideShadows,    setHideShadows]    = useState(42);
  const [brightness,     setBrightness]     = useState(0);
  const [contrastVal,    setContrastVal]    = useState(100);
  const [invertMap,      setInvertMap]      = useState(false);
  const [dotGrid,        setDotGrid]        = useState(false);
  const [randChars,      setRandChars]      = useState(false);
  const [animated,       setAnimated]       = useState(false);
  const [depthOn,        setDepthOn]        = useState(false);
  const [styleTab,       setStyleTab]       = useState<"Characters"|"Depth"|"Intensity"|"Animation">("Characters");
  const [notice,         setNotice]         = useState("");
  const [exportOpen,     setExportOpen]     = useState(false);
  const [exportFmt,      setExportFmt]      = useState<"PNG"|"JPG">("PNG");
  const [exportRes,      setExportRes]      = useState<"1x"|"2x">("2x");

  // Drag
  const dragRef = useRef<{ id: string; ox: number; oy: number } | null>(null);

  const startDrag = useCallback((id: string, e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    dragRef.current = { id, ox: e.clientX, oy: e.clientY };
  }, []);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragRef.current) return;
      const { id, ox, oy } = dragRef.current;
      const scale = zoom / 100;
      const dx = (e.clientX - ox) / scale;
      const dy = (e.clientY - oy) / scale;
      dragRef.current.ox = e.clientX;
      dragRef.current.oy = e.clientY;
      setNodes(p => p.map(n => n.id === id
        ? { ...n, pos: { x: Math.max(0, n.pos.x + dx), y: Math.max(0, n.pos.y + dy) } }
        : n
      ));
    };
    const onUp = () => { dragRef.current = null; };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup",   onUp);
    return () => { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
  }, [zoom]);

  // Output canvas — deterministic render, no flicker
  useEffect(() => {
    const canvas = outputRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = 300, H = 300;
    canvas.width = W; canvas.height = H;

    const img = imageRef.current;
    if (img && srcReady && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, 0, 0, W, H);
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.fillStyle = "#0a0a0a";
      ctx.fillRect(0, 0, W, H);
    }

    const ramp = "@#S08Xx+=-;:.";
    const fSize = Math.max(6, fontSize);
    const cols = Math.floor(W / (fSize * 0.6));
    const rows = Math.floor(H / fSize);
    ctx.font = `${fSize}px monospace`;
    ctx.textAlign = "left";

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const luma = ((r * 97 + c * 31) % 100) / 100;
        if (luma < 0.1) continue;
        const seed = (r * 97 + c * 31 + style.charCodeAt(0)) % ramp.length;
        const cx = c * fSize * 0.6;
        const cy = (r + 1) * fSize;
        const size = fSize * luma;

        if (style === "Cross") {
          ctx.strokeStyle = T.accent;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(cx - size/2, cy - fSize/2); ctx.lineTo(cx + size/2, cy - fSize/2);
          ctx.moveTo(cx, cy - fSize); ctx.lineTo(cx, cy);
          ctx.stroke();
        } else if (style === "Diamond") {
          ctx.fillStyle = T.accent;
          ctx.beginPath();
          ctx.moveTo(cx, cy - size); ctx.lineTo(cx + size/2, cy - fSize/2);
          ctx.lineTo(cx, cy);        ctx.lineTo(cx - size/2, cy - fSize/2);
          ctx.closePath(); ctx.fill();
        } else if (style === "Dots" || style === "Braille") {
          ctx.fillStyle = T.accent;
          ctx.beginPath();
          ctx.arc(cx + fSize*0.3, cy - fSize/2, Math.max(1, size*0.4), 0, Math.PI*2);
          ctx.fill();
        } else if (style === "Lines" || style === "Diagonal") {
          ctx.strokeStyle = T.accent;
          ctx.lineWidth = 0.8;
          ctx.globalAlpha = luma;
          ctx.beginPath();
          if (style === "Diagonal") { ctx.moveTo(cx, cy); ctx.lineTo(cx + fSize*0.6, cy - fSize); }
          else { ctx.moveTo(cx, cy - fSize/2); ctx.lineTo(cx + fSize*0.6, cy - fSize/2); }
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else if (style === "Disco") {
          ctx.fillStyle = `hsl(${(r*23+c*17)%360},80%,55%)`;
          ctx.beginPath();
          ctx.arc(cx + fSize*0.3, cy - fSize/2, Math.max(1, size*0.4), 0, Math.PI*2);
          ctx.fill();
        } else {
          ctx.fillStyle = T.accent;
          ctx.fillText(ramp[seed], cx, cy);
        }
      }
    }
  }, [srcUrl, srcReady, style, fontSize]);

  // Notice dismiss
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 2600);
    return () => clearTimeout(t);
  }, [notice]);

  const loadFile = (file?: File) => {
    if (!file || !file.type.startsWith("image/")) return;
    if (srcUrl.startsWith("blob:")) URL.revokeObjectURL(srcUrl);
    setSrcUrl(URL.createObjectURL(file));
    setSrcReady(false);
    setFileName(file.name);
  };

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    loadFile(e.target.files?.[0]);
    e.target.value = "";
  };

  const selectNode = useCallback((id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelId(id);
  }, []);

  const addNode = () => {
    setNodes(p => [...p, {
      id: `extra-${Date.now()}`, kind: "extra", label: "STYLE",
      pos: { x: 400, y: Math.max(...p.map(n => n.pos.y + 400)) },
    }]);
    setNotice("New node added — drag it into position.");
  };

  const fitContent = () => {
    setZoom(73);
    setNodes(p => p.map((n, i) => ({ ...n, pos: { x: 40 + i * 320, y: 150 } })));
  };

  const doExport = () => {
    const canvas = outputRef.current;
    if (!canvas) return;
    canvas.toBlob(blob => {
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `glyphlab-flow.${exportFmt.toLowerCase()}`;
      a.click();
      setExportOpen(false);
      setNotice("Exported.");
    }, exportFmt === "PNG" ? "image/png" : "image/jpeg");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", background: T.bg, color: T.text, overflow: "hidden" }}>

      {/* TOP BAR */}
      <header style={{ height: 48, flexShrink: 0, display: "flex", alignItems: "center", padding: "0 16px", gap: 14, background: T.bg, borderBottom: `1px solid ${T.border}`, zIndex: 20 }}>
        <Link to="/" style={{ display: "flex", alignItems: "center", gap: 7, color: T.text, textDecoration: "none", fontWeight: 600, fontSize: 14, letterSpacing: -0.5 }}>
          <span style={{ width: 22, height: 22, display: "grid", placeItems: "center", border: "1px solid #59604f", borderRadius: 6, color: T.blue, fontSize: 13 }}>g</span>
          glyph<span style={{ color: "#9da39a", fontWeight: 400 }}>lab</span>
        </Link>

        <nav style={{ display: "flex", gap: 2 }}>
          {(["Studio","Flow"] as const).map(t => (
            <button key={t} onClick={() => t === "Studio" ? navigate("/app") : undefined}
              style={{ height: 28, padding: "0 12px", border: "none", borderRadius: 3, cursor: "pointer", fontSize: 11, background: t === "Flow" ? T.bgHover : "transparent", color: t === "Flow" ? T.text : T.textMuted }}>
              {t}
            </button>
          ))}
        </nav>

        <div style={{ display: "flex", alignItems: "center", gap: 2, marginLeft: "auto", background: T.bgControl, border: `1px solid ${T.border}`, padding: "0 4px", height: 30 }}>
          <button onClick={() => setZoom(z => Math.max(40, z-10))} style={css.iconBtn}><ZoomOut size={12} /></button>
          <span style={{ fontSize: 11, minWidth: 32, textAlign: "center", color: T.textMuted }}>{zoom}%</span>
          <button onClick={() => setZoom(z => Math.min(160, z+10))} style={css.iconBtn}><ZoomIn size={12} /></button>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button style={{ ...css.ghostBtn, background: T.blue, color: "#0a1628", border: "none", fontWeight: 700 }}>✦ Go Pro</button>
          <button style={css.ghostBtn}>Help</button>
          <button style={css.ghostBtn}>Sign in</button>
        </div>
      </header>

      {/* BODY */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>

        {/* LEFT RAIL */}
        <aside style={{ width: 198, flexShrink: 0, borderRight: `1px solid ${T.border}`, background: T.bgPanel, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <div style={{ display: "flex", borderBottom: `1px solid ${T.border}` }}>
            {(["Styles","Effects"] as const).map(t => (
              <button key={t} onClick={() => setLeftTab(t)}
                style={{ flex: 1, height: 36, border: "none", background: "transparent", cursor: "pointer", fontSize: 11, color: leftTab === t ? T.text : T.textMuted, borderBottom: leftTab === t ? `2px solid ${T.text}` : "2px solid transparent" }}>
                {t}
              </button>
            ))}
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: 10 }}>
            {leftTab === "Styles" ? (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                {FLOW_STYLES.map(s => (
                  <button key={s} onClick={() => setStyle(s)}
                    style={{ padding: "10px 4px", display: "flex", flexDirection: "column", alignItems: "center", gap: 4, background: style === s ? T.bgHover : T.bgControl, border: `1px solid ${style === s ? "rgba(255,255,255,0.3)" : T.border}`, color: T.text, fontSize: 9, cursor: "pointer" }}>
                    <span style={{ fontSize: 18, fontFamily: "monospace" }}>{STYLE_GLYPHS[s] ?? "▤"}</span>
                    {s}
                  </button>
                ))}
              </div>
            ) : (
              <>
                {EFFECT_GROUPS.map(g => (
                  <div key={g.group} style={{ marginBottom: 14 }}>
                    <div style={{ fontSize: 8, color: T.textDim, letterSpacing: 1.1, marginBottom: 7 }}>{g.group}</div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5 }}>
                      {g.items.map(item => (
                        <button key={item.name} title={item.name}
                          style={{ padding: "8px 4px", display: "flex", flexDirection: "column", alignItems: "center", gap: 3, background: T.bgControl, border: `1px solid ${T.border}`, color: "rgba(255,255,255,0.65)", fontSize: 8, cursor: "pointer", position: "relative" }}>
                          <span style={{ fontSize: 14, fontFamily: "monospace", fontWeight: 700, color: T.accent }}>{item.glyph}</span>
                          <span style={{ textAlign: "center", lineHeight: 1.3 }}>{item.name}</span>
                          {"pro" in item && item.pro && <span style={{ position: "absolute", top: 2, right: 3, fontSize: 7, color: T.blue }}>PRO</span>}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                <p style={{ fontSize: 9, color: T.textDim, textAlign: "center", marginTop: 6 }}>
                  Drag one onto the graph, then wire it up.
                </p>
              </>
            )}
          </div>
        </aside>

        {/* CANVAS */}
        <div style={{ flex: 1, position: "relative", overflow: "hidden", background: "#0a0a0a", backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.07) 1px, transparent 1px)", backgroundSize: "22px 22px" }}
          onClick={() => setSelId("")}>

          <div style={{ position: "absolute", inset: 0, transformOrigin: "top left", transform: `scale(${zoom/100})` }}>
            <Wires nodes={nodes} />

            {nodes.map(node => {
              if (node.kind === "source") return (
                <NodeShell key={node.id} node={node} selected={selId===node.id}
                  onSelect={e => selectNode(node.id,e)} onDrag={e => startDrag(node.id,e)}
                  hasIn={false}
                  header={<>
                    <select value="SOURCE" style={css.sel} onMouseDown={e=>e.stopPropagation()} onChange={()=>{}}>
                      <option>SOURCE</option><option>STYLE</option><option>OUTPUT</option>
                    </select>
                    <select value={sourceMode} style={{...css.sel, marginLeft:"auto"}} onMouseDown={e=>e.stopPropagation()} onChange={e=>setSourceMode(e.target.value as typeof sourceMode)}>
                      <option>Image</option><option>Video</option><option>Gradient</option>
                    </select>
                  </>}
                >
                  <div style={{ padding: "10px 10px 8px" }}>
                    <div style={{ width:"100%", aspectRatio:"4/3", background:"#0a0a0a", overflow:"hidden", marginBottom:8, display:"flex", alignItems:"center", justifyContent:"center" }}>
                      {srcUrl
                        ? <img ref={imageRef} src={srcUrl} alt="source" style={{ width:"100%", height:"100%", objectFit:"cover" }} onLoad={()=>setSrcReady(true)} />
                        : <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:6, color:T.textDim }}>
                            <ImagePlus size={20}/><span style={{fontSize:9}}>Drop or upload</span>
                          </div>}
                    </div>
                    <div style={{ fontSize:9, color:T.textDim, display:"flex", justifyContent:"space-between", marginBottom:6 }}>
                      <span>Options</span><span>∧</span>
                    </div>
                    <div style={{ display:"flex", alignItems:"center", gap:6, padding:"5px 0", borderTop:`1px solid ${T.border}` }}>
                      <div style={{ width:24, height:16, background:T.bgControl, flexShrink:0 }}/>
                      <span style={{ fontSize:9, color:T.textMuted, flex:1, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{fileName}</span>
                      <button style={{ fontSize:9, color:T.blue, background:"none", border:"none", cursor:"pointer" }}
                        onMouseDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();fileRef.current?.click();}}>›</button>
                    </div>
                  </div>
                </NodeShell>
              );

              if (node.kind === "style") return (
                <NodeShell key={node.id} node={node} selected={selId===node.id}
                  onSelect={e=>selectNode(node.id,e)} onDrag={e=>startDrag(node.id,e)}
                  header={<>
                    <select value="STYLE" style={css.sel} onMouseDown={e=>e.stopPropagation()} onChange={()=>{}}>
                      <option>SOURCE</option><option>STYLE</option><option>OUTPUT</option>
                    </select>
                    <select value={style} style={{...css.sel, marginLeft:"auto"}} onMouseDown={e=>e.stopPropagation()} onChange={e=>setStyle(e.target.value as StyleName)}>
                      {FLOW_STYLES.map(s=><option key={s}>{s}</option>)}
                    </select>
                    <span style={{ width:8, height:8, borderRadius:"50%", background:T.accent, flexShrink:0 }}/>
                  </>}
                >
                  <div style={{ padding:"10px 10px 8px" }}>
                    {/* Tabs */}
                    <div style={{ display:"flex", gap:1, marginBottom:10, borderBottom:`1px solid ${T.border}`, paddingBottom:8 }}>
                      {(["Characters","Depth","Intensity","Animation"] as const).map(t=>(
                        <button key={t} onMouseDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();setStyleTab(t);}}
                          style={{ flex:1, height:20, border:"none", cursor:"pointer", fontSize:7.5, background:styleTab===t?T.bgHover:"transparent", color:styleTab===t?T.text:T.textDim }}>
                          {t}
                        </button>
                      ))}
                    </div>

                    {styleTab==="Characters" && <>
                      <div style={css.sectionHead}>/ CHARACTERS</div>
                      <SliderRow label="Font Size" value={fontSize} min={3} max={80} onChange={setFontSize}/>
                      <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:6 }}>
                        <span style={css.fieldLabel}>Character Set</span>
                        <select value={charSet} style={css.inlineSel} onMouseDown={e=>e.stopPropagation()} onChange={e=>setCharSet(e.target.value as CharacterSetName)}>
                          {CHARACTER_SETS.map(c=><option key={c}>{c}</option>)}
                        </select>
                      </div>
                      <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:6 }}>
                        <span style={css.fieldLabel}>Chars</span>
                        <span style={{ fontSize:9, color:T.textMuted, fontFamily:"monospace" }}>@#S08Xx+=-;:.</span>
                      </div>
                      <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:6 }}>
                        <span style={css.fieldLabel}>Blend Mode</span>
                        <select style={css.inlineSel} defaultValue="Normal" onMouseDown={e=>e.stopPropagation()}>
                          {["Normal","Overlay","Color Dodge","Screen","Lighter"].map(m=><option key={m}>{m}</option>)}
                        </select>
                      </div>
                      <SliderRow label="Char Opacity" value={charOpacity} onChange={setCharOpacity}/>
                      <TogRow label="Invert Mapping"       checked={invertMap}  onChange={setInvertMap}/>
                      <TogRow label="Dot Grid Overlay"     checked={dotGrid}    onChange={setDotGrid}/>
                      <TogRow label="Randomize Characters" checked={randChars}  onChange={setRandChars}/>
                    </>}
                    {styleTab==="Depth" && <>
                      <div style={css.sectionHead}>/ DEPTH</div>
                      <p style={{ fontSize:9, color:T.textMuted, lineHeight:1.6, marginBottom:10 }}>Heavy effect. First use downloads a 25–50 MB AI model.</p>
                      <TogRow label="Depth Effects" checked={depthOn} onChange={setDepthOn}/>
                    </>}
                    {styleTab==="Intensity" && <>
                      <div style={css.sectionHead}>/ INTENSITY</div>
                      <SliderRow label="Coverage"     value={coverage}    onChange={setCoverage}/>
                      <SliderRow label="Hide shadows" value={hideShadows} onChange={setHideShadows}/>
                      <SliderRow label="Brightness"   value={brightness}  min={-100} max={100} onChange={setBrightness}/>
                      <SliderRow label="Contrast"     value={contrastVal} onChange={setContrastVal}/>
                    </>}
                    {styleTab==="Animation" && <>
                      <div style={css.sectionHead}>/ ANIMATION</div>
                      <TogRow label="Animated" checked={animated} onChange={setAnimated}/>
                    </>}
                  </div>
                </NodeShell>
              );

              if (node.kind === "output") return (
                <NodeShell key={node.id} node={node} selected={selId===node.id}
                  onSelect={e=>selectNode(node.id,e)} onDrag={e=>startDrag(node.id,e)}
                  hasOut={false}
                  header={
                    <select value="OUTPUT" style={css.sel} onMouseDown={e=>e.stopPropagation()} onChange={()=>{}}>
                      <option>SOURCE</option><option>STYLE</option><option>OUTPUT</option>
                    </select>
                  }
                >
                  <div style={{ padding:"10px 10px 8px" }}>
                    <canvas ref={outputRef}
                      style={{ width:"100%", aspectRatio:"1/1", display:"block", imageRendering:"pixelated", background:"#0a0a0a" }}/>
                    <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginTop:8 }}>
                      <span style={{ fontSize:9, background:T.bgControl, border:`1px solid rgba(255,255,255,0.1)`, color:T.textMuted, padding:"3px 8px" }}>☐ 1:1</span>
                      <span style={{ fontSize:9, color:T.textDim }}>1000 × 1000</span>
                    </div>
                  </div>
                </NodeShell>
              );

              return (
                <NodeShell key={node.id} node={node} selected={selId===node.id}
                  onSelect={e=>selectNode(node.id,e)} onDrag={e=>startDrag(node.id,e)}
                  header={
                    <select value="STYLE" style={css.sel} onMouseDown={e=>e.stopPropagation()} onChange={()=>{}}>
                      <option>SOURCE</option><option>STYLE</option><option>OUTPUT</option>
                    </select>
                  }
                >
                  <div style={{ padding:"10px", fontSize:9, color:T.textDim }}>
                    Wire this node between SOURCE and OUTPUT.
                  </div>
                </NodeShell>
              );
            })}
          </div>
        </div>
      </div>

      {/* BOTTOM BAR */}
      <nav style={{ height:48, flexShrink:0, borderTop:`1px solid ${T.border}`, background:T.bgPanel, display:"flex", alignItems:"center", justifyContent:"center", gap:12, position:"relative" }}>
        <button onClick={addNode}    style={css.barBtn}><Plus size={13}/> Add node</button>
        <button onClick={fitContent} style={css.barBtn}>Fit content</button>
        <div style={{ position:"relative" }}>
          <button onClick={()=>setExportOpen(o=>!o)} style={{...css.barBtn, background:T.bgControl, border:`1px solid rgba(255,255,255,0.15)`}}>
            <ArrowDownToLine size={13}/> Export
          </button>
          {exportOpen && (
            <div style={{ position:"absolute", bottom:52, left:"50%", transform:"translateX(-50%)", width:220, background:T.bgControl, border:`1px solid rgba(255,255,255,0.1)`, padding:14, zIndex:30 }}>
              <div style={{ fontSize:9, color:T.textDim, letterSpacing:1, marginBottom:8 }}>FORMAT</div>
              <div style={{ display:"flex", gap:6, marginBottom:14 }}>
                {(["PNG","JPG"] as const).map(f=>(
                  <button key={f} onClick={()=>setExportFmt(f)}
                    style={{ flex:1, height:28, border:`1px solid ${exportFmt===f?"rgba(255,255,255,0.4)":"rgba(255,255,255,0.1)"}`, background:exportFmt===f?T.bgHover:"transparent", color:exportFmt===f?T.text:T.textMuted, fontSize:10, cursor:"pointer" }}>
                    {f}
                  </button>
                ))}
              </div>
              <div style={{ fontSize:9, color:T.textDim, letterSpacing:1, marginBottom:8 }}>RESOLUTION</div>
              <div style={{ display:"flex", gap:6, marginBottom:12 }}>
                {(["1x","2x"] as const).map(r=>(
                  <button key={r} onClick={()=>setExportRes(r)}
                    style={{ flex:1, height:28, border:`1px solid ${exportRes===r?"rgba(255,255,255,0.4)":"rgba(255,255,255,0.1)"}`, background:exportRes===r?T.bgHover:"transparent", color:exportRes===r?T.text:T.textMuted, fontSize:10, cursor:"pointer" }}>
                    {r}
                  </button>
                ))}
              </div>
              {exportRes==="2x" && <p style={{ fontSize:9, color:T.textDim, margin:"0 0 10px" }}>2000 × 2000 px</p>}
              <button onClick={doExport} style={{ width:"100%", height:32, background:T.text, color:T.bg, border:"none", fontSize:11, fontWeight:700, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", gap:7 }}>
                <ArrowDownToLine size={13}/> Export {exportFmt}
              </button>
            </div>
          )}
        </div>
      </nav>

      <input ref={fileRef} type="file" accept="image/*" style={{ display:"none" }} onChange={handleUpload}/>

      {notice && (
        <div role="status" style={{ position:"fixed", bottom:70, right:20, background:"#1c2318", border:"1px solid #526147", color:"#d9e8ca", fontSize:10, padding:"0 10px", height:40, display:"flex", alignItems:"center", gap:8, zIndex:50 }}>
          <Check size={13} style={{ color:T.accent }}/> {notice}
          <button onClick={()=>setNotice("")} style={{ background:"none", border:"none", color:T.textMuted, cursor:"pointer", marginLeft:4 }}><X size={12}/></button>
        </div>
      )}
    </div>
  );
}
