import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ArrowRight } from "lucide-react";

const PREVIEW_VIDEO = `${import.meta.env.BASE_URL}assets/video/12aefd93b0b9caac6bfc29d43b29680c_720w.mp4`;
const PREVIEW_POSTER = `${import.meta.env.BASE_URL}assets/aistudio/thumbnails/cesar-rincon-XHVpWcr5grQ-unsplash_0d59cc39.webp`;

type PointerMotion = {
  rx: number;
  ry: number;
  px: number;
  py: number;
  gx: number;
  gy: number;
  glare: number;
};

const neutralMotion = (): PointerMotion => ({
  rx: 0,
  ry: 0,
  px: 0,
  py: 0,
  gx: 50,
  gy: 50,
  glare: 0,
});

export function ParallaxShowcaseCard({ onExplore }: { onExplore: () => void }) {
  const cardRef = useRef<HTMLElement>(null);
  const mediaRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const glareRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const tiltReadoutRef = useRef<HTMLSpanElement>(null);
  const frameRef = useRef<number | null>(null);
  const targetRef = useRef<PointerMotion>(neutralMotion());
  const currentRef = useRef<PointerMotion>(neutralMotion());
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    preference.addEventListener("change", updatePreference);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (reducedMotion) {
      video.pause();
      targetRef.current = neutralMotion();
      currentRef.current = neutralMotion();
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
      if (cardRef.current) cardRef.current.style.transform = "rotateX(0deg) rotateY(0deg)";
      if (mediaRef.current) mediaRef.current.style.transform = "translate3d(0, 0, 0) scale(1.04)";
      if (glareRef.current) glareRef.current.style.opacity = "0";
      if (tiltReadoutRef.current) tiltReadoutRef.current.textContent = "X: 0.0° Y: 0.0°";
      return;
    }

    let cancelled = false;
    void video.play().then(
      () => {
        if (!cancelled) setPreviewError(null);
      },
      () => {
        if (!cancelled && video.error) setPreviewError("Video preview is unavailable.");
      }
    );
    return () => {
      cancelled = true;
    };
  }, [reducedMotion]);

  useEffect(() => () => {
    if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current);
  }, []);

  const animatePointer = () => {
    frameRef.current = null;
    const card = cardRef.current;
    const media = mediaRef.current;
    const glow = glowRef.current;
    const glare = glareRef.current;
    if (!card || !media || !glow || !glare || reducedMotion) return;

    const target = targetRef.current;
    const current = currentRef.current;
    current.rx += (target.rx - current.rx) * 0.08;
    current.ry += (target.ry - current.ry) * 0.08;
    current.px += (target.px - current.px) * 0.08;
    current.py += (target.py - current.py) * 0.08;
    current.gx += (target.gx - current.gx) * 0.08;
    current.gy += (target.gy - current.gy) * 0.08;
    current.glare += (target.glare - current.glare) * 0.08;

    card.style.transform = `rotateX(${current.rx}deg) rotateY(${current.ry}deg)`;
    media.style.transform = `translate3d(${current.px}px, ${current.py}px, 0) scale(1.04)`;
    glow.style.setProperty("--gx", `${current.gx}%`);
    glow.style.setProperty("--gy", `${current.gy}%`);
    glare.style.setProperty("--gx", `${current.gx}%`);
    glare.style.setProperty("--gy", `${current.gy}%`);
    glare.style.opacity = current.glare.toFixed(3);
    if (tiltReadoutRef.current) {
      tiltReadoutRef.current.textContent = `X: ${current.rx.toFixed(1)}° Y: ${current.ry.toFixed(1)}°`;
    }

    if (
      Math.abs(target.rx - current.rx) >= 0.01 ||
      Math.abs(target.ry - current.ry) >= 0.01 ||
      Math.abs(target.px - current.px) >= 0.01 ||
      Math.abs(target.py - current.py) >= 0.01 ||
      Math.abs(target.gx - current.gx) >= 0.01 ||
      Math.abs(target.gy - current.gy) >= 0.01 ||
      Math.abs(target.glare - current.glare) >= 0.001
    ) {
      frameRef.current = window.requestAnimationFrame(animatePointer);
    }
  };

  const schedulePointerAnimation = () => {
    if (frameRef.current === null) {
      frameRef.current = window.requestAnimationFrame(animatePointer);
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (reducedMotion) return;
    const bounds = cardRef.current?.parentElement?.getBoundingClientRect();
    if (!bounds) return;

    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    const nx = x * 2 - 1;
    const ny = y * 2 - 1;
    targetRef.current = {
      rx: -ny * 18,
      ry: nx * 18,
      px: nx * -26,
      py: ny * -26,
      gx: x * 100,
      gy: y * 100,
      glare: 0.38,
    };
    schedulePointerAnimation();
  };

  const resetPointer = () => {
    targetRef.current = neutralMotion();
    schedulePointerAnimation();
  };

  return (
    <div className="hero-card-stage">
      <div ref={glowRef} className="hero-card-glow" aria-hidden="true" />
      <figure
        ref={cardRef}
        className="hero-showcase-card"
        onPointerMove={handlePointerMove}
        onPointerLeave={resetPointer}
        onPointerCancel={resetPointer}
        aria-label="Interactive 3D parallax video card"
      >
        <div className="hero-card-media-clip">
          <div ref={mediaRef} className="hero-card-media">
            <video
              ref={videoRef}
              src={PREVIEW_VIDEO}
              poster={PREVIEW_POSTER}
              autoPlay={!reducedMotion}
              muted
              loop
              playsInline
              preload="metadata"
              aria-hidden="true"
              onPlaying={() => setPreviewError(null)}
              onError={() => setPreviewError("Video preview is unavailable.")}
            />
          </div>
        </div>
        <div ref={glareRef} className="hero-card-glare" aria-hidden="true" />
        <div className="hero-card-content">
          <div className="hero-card-copy">
            <h2 className="hero-card-title">Let images bloom.</h2>
            <p className="hero-card-subtitle">Turn a photo into a world of pixels.</p>
          </div>
          <div className="hero-card-actions">
            <button type="button" className="hero-card-cta" onClick={onExplore}>
              Explore the studio <ArrowRight size={14} />
            </button>
            <span className="hero-card-telemetry" aria-label="Card tilt">
              <span ref={tiltReadoutRef}>X: 0.0° Y: 0.0°</span>
            </span>
          </div>
          {previewError && <p className="hero-card-error" role="alert">{previewError}</p>}
        </div>
      </figure>
    </div>
  );
}
