import React, { useEffect, useRef } from "react";

interface CrowdCanvasProps {
  src: string;
  rows?: number;
  cols?: number;
}

function easeIn(t: number): number {
  return t * t;
}

const CrowdCanvas = ({ src, rows = 15, cols = 7 }: CrowdCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // --- types ---
    type Peep = {
      // sprite sheet slice
      sx: number; sy: number; sw: number; sh: number;
      // rendered size (scaled)
      w: number; h: number;
      // world position (bottom-anchored: y is the bottom edge)
      x: number; bottomY: number;
      // walk
      dir: 1 | -1;
      speed: number;         // px/s
      // bob
      bobPhase: number;      // 0..2π
      bobSpeed: number;      // rad/s
      bobAmp: number;        // px
    };

    let stageW = 0;
    let stageH = 0;
    const img = new Image();
    img.crossOrigin = "anonymous";
    let sprites: Array<{ sx: number; sy: number; sw: number; sh: number }> = [];
    let crowd: Peep[] = [];
    let rafId = 0;
    let last = 0;

    // Target rendered height for a peep — fits cleanly below the raised footer CTA
    // while extending flush to the bottom edge of the viewport.
    const peepScale = () => stageH * 0.72;

    const makePeep = (spriteIdx: number, startProgress = 0): Peep => {
      const sp = sprites[spriteIdx];
      const h  = peepScale();
      const w  = sp.sw * (h / sp.sh);
      const dir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
      const speed = 18 + Math.random() * 22; // px/s — slow, crowd-like

      // Anchor slightly past stageH to absorb sprite cell bottom padding & bobbing
      const bottomY = stageH + h * 0.06 + Math.random() * 6;

      const totalDist = stageW + w;
      let startX: number;
      if (dir === 1) {
        startX = -w + totalDist * startProgress;
        if (startX > stageW) startX = -w;
      } else {
        startX = stageW + w - totalDist * startProgress;
        if (startX < -w) startX = stageW;
      }

      return {
        sx: sp.sx, sy: sp.sy, sw: sp.sw, sh: sp.sh,
        w, h,
        x: startX,
        bottomY,
        dir,
        speed,
        bobPhase: Math.random() * Math.PI * 2,
        bobSpeed: 6 + Math.random() * 4,
        bobAmp:   2 + Math.random() * 3,
      };
    };

    const buildCrowd = () => {
      if (!sprites.length) return;
      crowd = [];

      // How many peeps to show simultaneously — enough to fill the width densely
      const avgW  = peepScale() * 0.55; // approx average rendered width
      const count = Math.ceil((stageW / avgW) * 3.5);

      // Shuffle sprite indices so we get variety
      const indices = Array.from({ length: count }, (_, i) =>
        i % sprites.length
      ).sort(() => Math.random() - 0.5);

      for (let i = 0; i < count; i++) {
        crowd.push(makePeep(indices[i], i / count));
      }

      // Sort so shorter (further back) figures render first
      crowd.sort((a, b) => a.bottomY - b.bottomY);
    };

    const resize = () => {
      stageW = canvas.clientWidth;
      stageH = canvas.clientHeight;
      canvas.width  = stageW * devicePixelRatio;
      canvas.height = stageH * devicePixelRatio;
      if (sprites.length) buildCrowd();
    };

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.scale(devicePixelRatio, devicePixelRatio);

      for (const p of crowd) {
        p.x += p.dir * p.speed * dt;
        p.bobPhase += p.bobSpeed * dt;

        // Recycle when off-screen
        if (p.dir === 1 && p.x > stageW + p.w) {
          p.x = -p.w;
          p.bottomY = stageH + p.h * 0.06 + Math.random() * 6;
        } else if (p.dir === -1 && p.x < -p.w) {
          p.x = stageW;
          p.bottomY = stageH + p.h * 0.06 + Math.random() * 6;
        }

        const bobY = Math.sin(p.bobPhase) * p.bobAmp;
        const drawY = p.bottomY - p.h + bobY;

        ctx.save();
        // flip horizontally for left-walking peeps
        if (p.dir === -1) {
          ctx.translate(p.x + p.w, drawY);
          ctx.scale(-1, 1);
          ctx.drawImage(img, p.sx, p.sy, p.sw, p.sh, 0, 0, p.w, p.h);
        } else {
          ctx.drawImage(img, p.sx, p.sy, p.sw, p.sh, p.x, drawY, p.w, p.h);
        }
        ctx.restore();
      }

      ctx.restore();
    };

    const init = () => {
      const { naturalWidth: iw, naturalHeight: ih } = img;
      const sw = iw / rows;
      const sh = ih / cols;
      sprites = [];
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          sprites.push({ sx: r * sw, sy: c * sh, sw, sh });
        }
      }
      resize();
      last = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    img.onload = init;
    img.src = src;

    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(rafId);
    };
  }, [src, rows, cols]);

  return <canvas ref={canvasRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
};

const Skiper39 = () => (
  <div style={{ position: "absolute", inset: 0 }}>
    <CrowdCanvas src="/images/peeps/all-peeps.png" rows={15} cols={7} />
  </div>
);

export { CrowdCanvas, Skiper39 };
