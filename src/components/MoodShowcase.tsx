import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { DEFAULT_STUDIO_STATE, applyStyleDefaults } from "../studio/catalog";
import { drawCoverImage, renderStudioCanvas } from "../studio/renderer";
import type { StudioState } from "../studio/types";

type StudyStyle = "characters" | "braille" | "retro-bayer" | "image-track";
type StudyMedia = "image" | "video";
type StudyAspect = "landscape" | "portrait";

interface ImageStudy {
  id: string;
  number: string;
  title: string;
  label: string;
  styleId: StudyStyle;
  media: StudyMedia;
  aspect: StudyAspect;
  source: string;
  alt: string;
  frameLabel: string;
  initialSplit: number;
  reversed: boolean;
  paragraphs: string[];
}

const BASE = import.meta.env.BASE_URL;

const STUDIES: ImageStudy[] = [
  {
    id: "study-01",
    number: "01",
    title: "Characters",
    label: "CHARACTER VIDEO",
    styleId: "characters",
    media: "video",
    aspect: "landscape",
    source: `${BASE}assets/video/4962914-hd_2048_1080_25fps.mp4`,
    alt: "Landscape video transformed with a randomized Boom character ramp",
    frameLabel: "LANDSCAPE FRAME",
    initialSplit: 52,
    reversed: false,
    paragraphs: [
      "A moving image, re-drawn in a living grid of Boom characters. Randomized glyphs add a second texture while the original image stays visible beneath.",
    ],
  },
  {
    id: "study-02",
    number: "02",
    title: "Braille",
    label: "BRAILLE STILL",
    styleId: "braille",
    media: "image",
    aspect: "portrait",
    source: `${BASE}assets/aistudio/thumbnails/dario-m6OZfN7USVk-unsplash.jpg`,
    alt: "Photograph translated into a Braille character grid",
    frameLabel: "PORTRAIT FRAME",
    initialSplit: 54,
    reversed: true,
    paragraphs: [
      "Photographic detail becomes clusters of Braille dots. Dense rows pick out brighter areas, while open cells let the darkest details recede.",
      "Drag the split to compare the original photograph with its Braille rendering.",
    ],
  },
  {
    id: "study-03",
    number: "03",
    title: "Retro Bayer",
    label: "ORDERED DITHER",
    styleId: "retro-bayer",
    media: "image",
    aspect: "landscape",
    source: `${BASE}assets/aistudio/thumbnails/evija-martina-j7T_8d0EUEM-unsplash.jpg`,
    alt: "Photograph rendered as an ordered dither",
    frameLabel: "LANDSCAPE FRAME",
    initialSplit: 51,
    reversed: false,
    paragraphs: [
      "An ordered Bayer matrix turns subtle shades into a repeatable pattern of light and dark. The regular grain becomes part of the image.",
    ],
  },
  {
    id: "study-04",
    number: "04",
    title: "Image tracking",
    label: "TRACKING VIDEO",
    styleId: "image-track",
    media: "video",
    aspect: "landscape",
    source: `${BASE}assets/video/7170781-uhd_4096_2160_25fps.mp4`,
    alt: "Landscape video with image tracking boxes and motion trails",
    frameLabel: "LANDSCAPE FRAME",
    initialSplit: 52,
    reversed: true,
    paragraphs: [
      "The original footage lets your eye find the subject. Tracking makes that instinct visible: boxes mark points of interest, coordinates record positions, and dotted trails show where a point has just been.",
      "Play the clip to see the annotations shift as the subject moves.",
    ],
  },
];

function matchCoverCrop(
  source: HTMLImageElement | HTMLVideoElement,
  targetAspect: number,
  baseCrop: StudioState["crop"],
): StudioState["crop"] {
  const sourceWidth = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const sourceHeight = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
  if (!sourceWidth || !sourceHeight) return baseCrop;

  const sourceAspect = sourceWidth / sourceHeight;
  if (sourceAspect > targetAspect) {
    const width = targetAspect / sourceAspect;
    return { ...baseCrop, x: (1 - width) / 2, w: width };
  }

  const height = sourceAspect / targetAspect;
  return { ...baseCrop, y: (1 - height) / 2, h: height };
}

function StudyPreview({ study }: { study: ImageStudy }) {
  const [split, setSplit] = useState(study.initialSplit);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showFrame, setShowFrame] = useState(true);
  const [playbackError, setPlaybackError] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const hasPresentedVideoFrameRef = useRef(false);
  const originalRef = useRef<HTMLCanvasElement>(null);
  const outputRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const canvasWidth = study.aspect === "portrait" ? 520 : 820;
  const canvasHeight = study.aspect === "portrait" ? 780 : 460;
  const styleState = useMemo<StudioState>(
    () => {
      const state = applyStyleDefaults(DEFAULT_STUDIO_STATE, study.styleId);
      if (study.styleId === "characters") {
        return {
          ...state,
          characterSetName: "Boom",
          customChars: "Boom",
          backdropMode: "Original Image",
          randomizeCharacters: true,
        };
      }
      if (study.styleId === "braille") {
        return {
          ...state,
          backdropMode: "None (Transparent)",
          backdropSoftness: 8,
          backdropOpacity: 100,
          fontSize: 4,
          characterSetName: "Braille",
          customChars: "⣿⣷⣦⣤⣠⣄⡄⠆ ",
          characterColorMode: "Original Palette",
          blendMode: "Normal",
          charOpacity: 100,
          invertMapping: false,
          dotGridOverlay: false,
          randomizeCharacters: false,
          coverage: 100,
          hideShadows: 27,
          brightness: 0,
          contrast: 20,
          blurType: "Off",
        };
      }
      if (study.styleId === "retro-bayer") {
        return {
          ...state,
          backdropMode: "Original Image",
          backdropSoftness: 8,
          backdropOpacity: 100,
          retroAlgorithm: "Bayer 8×8",
          retroLevel: 7,
          retroScale: 2,
          retroColorDark: "#0B0B0F",
          retroColorLight: "#F2EFE6",
          coverage: 100,
          hideShadows: 35,
          brightness: 0,
          contrast: 10,
          blurType: "Off",
        };
      }
      return state;
    },
    [study.styleId],
  );

  const drawFrames = useCallback((timeMs = 0) => {
    const video = videoRef.current;
    const source = study.media === "video"
      ? video && video.readyState >= 2 && hasPresentedVideoFrameRef.current ? video : null
      : imageRef.current;
    if (!source) return;

    const originalCanvas = originalRef.current;
    const outputCanvas = outputRef.current;
    if (!originalCanvas || !outputCanvas) return;

    const state: StudioState = {
      ...styleState,
      crop: matchCoverCrop(source, canvasWidth / canvasHeight, styleState.crop),
    };
    originalCanvas.width = canvasWidth;
    originalCanvas.height = canvasHeight;
    const originalContext = originalCanvas.getContext("2d");
    if (!originalContext) return;
    originalContext.clearRect(0, 0, canvasWidth, canvasHeight);
    drawCoverImage(originalContext, source, canvasWidth, canvasHeight);

    if (study.styleId === "image-track" && !showFrame) {
      const outputContext = outputCanvas.getContext("2d");
      if (!outputContext) return;
      outputCanvas.width = canvasWidth;
      outputCanvas.height = canvasHeight;
      outputContext.clearRect(0, 0, canvasWidth, canvasHeight);
      drawCoverImage(outputContext, source, canvasWidth, canvasHeight);
      return;
    }

    renderStudioCanvas(outputCanvas, source, state, timeMs, null, {
      width: canvasWidth,
      height: canvasHeight,
    });
  }, [canvasHeight, canvasWidth, showFrame, study.media, study.styleId, styleState]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let videoFrameId: number | undefined;
    let animationFrameId = 0;
    let lastDraw = 0;
    const stopRendering = () => {
      if (videoFrameId !== undefined) {
        video.cancelVideoFrameCallback(videoFrameId);
        videoFrameId = undefined;
      }
      cancelAnimationFrame(animationFrameId);
    };
    const renderVideoFrame: VideoFrameRequestCallback = (_now, metadata) => {
      hasPresentedVideoFrameRef.current = true;
      drawFrames(metadata.mediaTime * 1000);
      if (!video.paused && !video.ended) {
        videoFrameId = video.requestVideoFrameCallback(renderVideoFrame);
      }
    };
    const renderFallbackFrame = (now: number) => {
      if (now - lastDraw >= 1000 / 30) {
        hasPresentedVideoFrameRef.current = true;
        drawFrames(video.currentTime * 1000);
        lastDraw = now;
      }
      if (!video.paused && !video.ended) {
        animationFrameId = requestAnimationFrame(renderFallbackFrame);
      }
    };
    const startRendering = () => {
      stopRendering();
      if (typeof video.requestVideoFrameCallback === "function") {
        videoFrameId = video.requestVideoFrameCallback(renderVideoFrame);
      } else {
        animationFrameId = requestAnimationFrame(renderFallbackFrame);
      }
    };
    const handleFrameChange = () => drawFrames(video.currentTime * 1000);
    const handleInitialSeek = () => {
      if (hasPresentedVideoFrameRef.current) return;
      hasPresentedVideoFrameRef.current = true;
      handleFrameChange();
    };
    const seekToInitialFrame = () => {
      if (
        hasPresentedVideoFrameRef.current
        || video.currentTime !== 0
        || !Number.isFinite(video.duration)
        || video.duration <= 0
      ) return;
      video.currentTime = Math.min(0.04, video.duration / 2);
    };
    const handlePlay = () => startRendering();
    const handlePause = () => {
      stopRendering();
      handleFrameChange();
    };

    video.addEventListener("loadeddata", handleFrameChange);
    video.addEventListener("loadedmetadata", seekToInitialFrame);
    video.addEventListener("play", handlePlay);
    video.addEventListener("pause", handlePause);
    video.addEventListener("seeked", handleInitialSeek);
    if (video.readyState >= 1) seekToInitialFrame();
    handleFrameChange();
    if (!video.paused && !video.ended) startRendering();

    return () => {
      video.removeEventListener("loadeddata", handleFrameChange);
      video.removeEventListener("loadedmetadata", seekToInitialFrame);
      video.removeEventListener("play", handlePlay);
      video.removeEventListener("pause", handlePause);
      video.removeEventListener("seeked", handleInitialSeek);
      stopRendering();
    };
  }, [drawFrames]);

  const setSplitFromClientX = (clientX: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width) return;
    setSplit(Math.max(5, Math.min(95, ((clientX - rect.left) / rect.width) * 100)));
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    setSplitFromClientX(event.clientX);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (draggingRef.current) setSplitFromClientX(event.clientX);
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleCompareKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.stopPropagation();
    }
  };

  const togglePlayback = async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      if (video.paused) {
        await video.play();
      } else {
        video.pause();
      }
      setPlaybackError("");
    } catch (error) {
      setPlaybackError(error instanceof Error ? error.message : "Video playback could not start.");
    }
  };

  return (
    <figure className={`study-visual study-visual--${study.aspect}`}>
      <div
        ref={stageRef}
        className="study-frame"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ touchAction: "pan-y" }}
      >
        {study.media === "video" ? (
          <video
            ref={videoRef}
            className="study-source"
            src={study.source}
            muted
            autoPlay
            loop
            playsInline
            preload="metadata"
            aria-label={study.alt}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onLoadedData={() => drawFrames((videoRef.current?.currentTime ?? 0) * 1000)}
          />
        ) : (
          <img
            ref={imageRef}
            className="study-source"
            src={study.source}
            alt={study.alt}
            loading="lazy"
            decoding="async"
            onLoad={() => drawFrames()}
          />
        )}
        <canvas
          ref={originalRef}
          className="study-original"
          width={canvasWidth}
          height={canvasHeight}
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
          aria-hidden="true"
        />
        <canvas
          ref={outputRef}
          className="study-output"
          width={canvasWidth}
          height={canvasHeight}
          style={{ clipPath: `inset(0 0 0 ${split}%)` }}
          aria-hidden="true"
        />
        <span className="study-corner study-corner--before">BEFORE</span>
        <span className="study-corner study-corner--after">AFTER</span>
        <span className="study-divider" style={{ left: `${split}%` }} aria-hidden="true">
          <span>‹ ›</span>
        </span>
      </div>

      <div className="study-compare">
        <div className="study-compare-track">
          <div className="study-compare-stops" aria-hidden="true">
            {[0, 25, 50, 75, 100].map((position) => (
              <span key={position} style={{ left: `${position}%` }} />
            ))}
          </div>
          <input
            className="study-compare-range"
            type="range"
            min={5}
            max={95}
            step={1}
            value={split}
            onKeyDown={handleCompareKeyDown}
            onChange={(event) => setSplit(Number(event.target.value))}
            aria-label={`Compare original and ${study.title} treatment`}
          />
        </div>
        <div className="study-compare-note">
          <span>SELECT A STOP TO COMPARE</span>
          <span>5 POSITIONS</span>
        </div>
      </div>

      <figcaption className="study-figure-caption">
        <span>FIG. {study.number} / {study.label}</span>
        {study.styleId === "image-track" ? (
          <button type="button" className="study-frame-toggle" onClick={() => setShowFrame((shown) => !shown)}>
            {showFrame ? "HIDE FRAME" : "SHOW FRAME"}
          </button>
        ) : (
          <span>{study.frameLabel}</span>
        )}
      </figcaption>

      {study.media === "video" && (
        <div className="study-video-controls">
          <button
            type="button"
            className="study-play-button"
            onClick={togglePlayback}
            aria-label={isPlaying ? "Pause video" : "Play video"}
          >
            <span aria-hidden="true">{isPlaying ? "Ⅱ" : "▶"}</span>
            PLAY / PAUSE
          </button>
          {playbackError && <span className="study-playback-error" role="status">{playbackError}</span>}
        </div>
      )}
    </figure>
  );
}

function StudyCard({ study, nextStudy }: { study: ImageStudy; nextStudy?: ImageStudy }) {
  return (
    <article
      id={study.id}
      className={`image-study${study.reversed ? " image-study--reversed" : ""}`}
      aria-labelledby={`${study.id}-title`}
    >
      <div className="image-study-copy">
        <div className="image-study-index">
          <span>{study.number} / 04</span>
          <span>{study.label}</span>
        </div>
        <h3 id={`${study.id}-title`}>{study.title}</h3>
        <div className="image-study-description">
          {study.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </div>
        {nextStudy ? (
          <a className="image-study-next" href={`#${nextStudy.id}`}>
            NEXT STUDY <span aria-hidden="true">↓</span>
          </a>
        ) : (
          <a className="image-study-next" href="#image-studies-index">
            BACK TO INDEX <span aria-hidden="true">↑</span>
          </a>
        )}
      </div>
      <StudyPreview study={study} />
    </article>
  );
}

export default function MoodShowcase() {
  return (
    <section id="image-studies-index" className="image-studies-gallery" aria-labelledby="image-studies-heading">
      <div className="image-studies-inner">
        <header className="image-studies-intro">
          <div>
            <span className="image-studies-kicker">FIELD NOTES&nbsp; / &nbsp;IMAGE EFFECTS</span>
            <h2 id="image-studies-heading">
              Pick a mood,<br />
              then make it <em>yours.</em>
            </h2>
          </div>
          <div className="image-studies-intro-aside">
            <span className="image-studies-kicker">FOUR STUDIES IN IMAGE MAKING</span>
            <p>From character grids to motion tracking, explore four ways to change how an image reads.</p>
            <a href="#study-01">SCROLL TO EXPLORE <span aria-hidden="true">↓</span></a>
          </div>
        </header>

        <nav className="image-studies-index" aria-label="Image studies">
          {STUDIES.map((study) => (
            <a key={study.id} href={`#${study.id}`}>
              <span>{study.number}</span> {study.title}
            </a>
          ))}
        </nav>

        <div className="image-studies-list">
          {STUDIES.map((study, index) => (
            <StudyCard key={study.id} study={study} nextStudy={STUDIES[index + 1]} />
          ))}
        </div>
      </div>
    </section>
  );
}
