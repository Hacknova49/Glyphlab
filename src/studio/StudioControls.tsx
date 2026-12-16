import { useRef, useState } from "react";
import { COLOR_TINT_SWATCHES } from "./catalog";
import type { PostFXId, PostFXParams } from "./types";

export function SliderField({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = "",
  disabled = false,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  disabled?: boolean;
  onChange: (val: number) => void;
}) {
  const pct = Math.max(0, Math.min(100, ((value - min) / Math.max(0.0001, max - min)) * 100));
  const formatted = step < 1 ? value.toFixed(2) : String(Math.round(value));
  return (
    <div className={`gl-slider-row ${disabled ? "is-disabled" : ""}`}>
      <div className="gl-slider-head">
        <span className="gl-label">{label}</span>
        <span className="gl-readout">{formatted}{suffix}</span>
      </div>
      <input
        type="range"
        className="gl-range nodrag nowheel"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-label={label}
        style={{
          background: `linear-gradient(90deg, var(--gl-range-fill, #c9a45c) ${pct}%, var(--gl-range-track, #2c2924) ${pct}%)`,
        }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function ToggleField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="gl-toggle-row">
      <span className="gl-label">{label}</span>
      <span className="gl-switch-wrap">
        <input
          type="checkbox"
          className="nodrag"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="gl-switch-track">
          <span className="gl-switch-thumb" />
        </span>
      </span>
    </label>
  );
}

export function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: (string | { label: string; options: string[] })[];
  onChange: (val: string) => void;
}) {
  return (
    <div className="gl-inline-field">
      <span className="gl-label">{label}</span>
      <select
        className="gl-select nodrag"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((opt) =>
          typeof opt === "string" ? (
            <option key={opt} value={opt}>{opt}</option>
          ) : (
            <optgroup key={opt.label} label={opt.label}>
              {opt.options.map((sub) => (
                <option key={sub} value={sub}>{sub}</option>
              ))}
            </optgroup>
          )
        )}
      </select>
    </div>
  );
}

export function ColorPickerField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="gl-color-field">
      <div className="gl-inline-field">
        <span className="gl-label">{label}</span>
        <div className="gl-color-trigger-wrap">
          <button
            type="button"
            className="gl-color-swatch nodrag"
            style={{ backgroundColor: value }}
            aria-label={`${label} color ${value}`}
            onClick={() => setOpen((o) => !o)}
          />
          <span className="gl-readout">{value.replace("#", "").toUpperCase()}</span>
        </div>
      </div>
      {open && (
        <div className="gl-color-pop nodrag">
          <div className="gl-color-pop-head">
            <input
              type="text"
              className="gl-text-input"
              value={value}
              aria-label={`${label} hex`}
              onChange={(e) => onChange(e.target.value)}
            />
            <input
              type="color"
              className="gl-native-color"
              value={/^#[\da-f]{6}$/i.test(value) ? value : "#ffffff"}
              onChange={(e) => onChange(e.target.value.toUpperCase())}
            />
          </div>
          <div className="gl-color-swatches">
            {COLOR_TINT_SWATCHES.map((sw) => (
              <button
                key={sw}
                type="button"
                className={`gl-swatch-btn ${value.toUpperCase() === sw ? "active" : ""}`}
                style={{ backgroundColor: sw }}
                aria-label={`Select color ${sw}`}
                onClick={() => {
                  onChange(sw);
                  setOpen(false);
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function XYPadField({
  label,
  x,
  y,
  previewDataUrl,
  onChange,
}: {
  label: string;
  x: number;
  y: number;
  previewDataUrl?: string;
  onChange: (nx: number, ny: number) => void;
}) {
  const padRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = Math.round(Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)));
    const ny = Math.round(Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100)));
    onChange(nx, ny);
  };

  return (
    <div className="gl-xy-wrap nodrag">
      <div className="gl-slider-head">
        <span className="gl-label">{label}</span>
        <span className="gl-readout">{Math.round(x)}%, {Math.round(y)}%</span>
      </div>
      <div
        ref={padRef}
        className="gl-xy-pad"
        style={previewDataUrl ? { backgroundImage: `url(${previewDataUrl})` } : undefined}
        onPointerDown={(e) => {
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (dragging.current) updateFromPointer(e.clientX, e.clientY);
        }}
        onPointerUp={() => {
          dragging.current = false;
        }}
        onPointerCancel={() => {
          dragging.current = false;
        }}
      >
        <div className="gl-xy-cross-x" style={{ left: `${x}%` }} />
        <div className="gl-xy-cross-y" style={{ top: `${y}%` }} />
        <div className="gl-xy-dot" style={{ left: `${x}%`, top: `${y}%` }} />
      </div>
    </div>
  );
}

export function PostFXPopover({
  effectId,
  label,
  params,
  previewDataUrl,
  onUpdate,
  onClose,
}: {
  effectId: PostFXId;
  label: string;
  params: PostFXParams;
  previewDataUrl?: string;
  onUpdate: <K extends PostFXId>(id: K, patch: Partial<PostFXParams[K]>) => void;
  onClose: () => void;
}) {
  return (
    <div className="pfx-pop" role="dialog" aria-label={`${label} parameters`}>
      <div className="pfx-pop-head">
        <span>/ {label.toUpperCase()}</span>
        <button type="button" className="gl-icon-btn" aria-label="Close effect settings" onClick={onClose}>
          ✕
        </button>
      </div>
      <div className="pfx-pop-body">
        {effectId === "vignette" && (
          <>
            <XYPadField
              label="Position"
              x={params.vignette.positionX}
              y={params.vignette.positionY}
              previewDataUrl={previewDataUrl}
              onChange={(positionX, positionY) => onUpdate("vignette", { positionX, positionY })}
            />
            <SliderField label="Amount" value={params.vignette.amount} min={0} max={100} onChange={(amount) => onUpdate("vignette", { amount })} />
            <SliderField label="Size" value={params.vignette.size} min={5} max={100} onChange={(size) => onUpdate("vignette", { size })} />
            <SliderField label="Feather" value={params.vignette.feather} min={0} max={100} onChange={(feather) => onUpdate("vignette", { feather })} />
            <SliderField label="Roundness" value={params.vignette.roundness} min={0} max={100} onChange={(roundness) => onUpdate("vignette", { roundness })} />
            <SelectField label="Shape" value={params.vignette.shape} options={["Round", "Rectangular"]} onChange={(shape) => onUpdate("vignette", { shape: shape as "Round" | "Rectangular" })} />
            <ColorPickerField label="Colour" value={params.vignette.colour} onChange={(colour) => onUpdate("vignette", { colour })} />
          </>
        )}
        {effectId === "scanLines" && (
          <>
            <SliderField label="Intensity" value={params.scanLines.intensity} min={0} max={100} onChange={(intensity) => onUpdate("scanLines", { intensity })} />
            <SliderField label="Spacing" value={params.scanLines.spacing} min={1} max={10} onChange={(spacing) => onUpdate("scanLines", { spacing })} />
            <SliderField label="Thickness" value={params.scanLines.thickness} min={1} max={6} onChange={(thickness) => onUpdate("scanLines", { thickness })} />
            <ColorPickerField label="Colour" value={params.scanLines.colour} onChange={(colour) => onUpdate("scanLines", { colour })} />
          </>
        )}
        {effectId === "crtCurvature" && (
          <SliderField label="Curvature" value={params.crtCurvature.curvature} min={0} max={100} onChange={(curvature) => onUpdate("crtCurvature", { curvature })} />
        )}
        {effectId === "chromatic" && (
          <>
            <XYPadField
              label="Center"
              x={params.chromatic.centerX}
              y={params.chromatic.centerY}
              previewDataUrl={previewDataUrl}
              onChange={(centerX, centerY) => onUpdate("chromatic", { centerX, centerY })}
            />
            <SliderField label="Offset" value={params.chromatic.offset} min={0} max={25} onChange={(offset) => onUpdate("chromatic", { offset })} />
            <SliderField label="Angle" value={params.chromatic.angle} min={0} max={360} suffix="°" onChange={(angle) => onUpdate("chromatic", { angle })} />
            <SliderField label="Radial" value={params.chromatic.radial} min={0} max={100} onChange={(radial) => onUpdate("chromatic", { radial })} />
          </>
        )}
        {effectId === "bloom" && (
          <>
            <XYPadField
              label="Spotlight"
              x={params.bloom.spotlightX}
              y={params.bloom.spotlightY}
              previewDataUrl={previewDataUrl}
              onChange={(spotlightX, spotlightY) => onUpdate("bloom", { spotlightX, spotlightY })}
            />
            <SliderField label="Spotlight Radius" value={params.bloom.spotlightRadius} min={10} max={100} onChange={(spotlightRadius) => onUpdate("bloom", { spotlightRadius })} />
            <SliderField label="Threshold" value={params.bloom.threshold} min={0} max={100} onChange={(threshold) => onUpdate("bloom", { threshold })} />
            <SliderField label="Intensity" value={params.bloom.intensity} min={0} max={100} onChange={(intensity) => onUpdate("bloom", { intensity })} />
            <SliderField label="Softness" value={params.bloom.softness} min={0} max={100} onChange={(softness) => onUpdate("bloom", { softness })} />
            <SliderField label="Spread" value={params.bloom.spread} min={0} max={100} onChange={(spread) => onUpdate("bloom", { spread })} />
            <SliderField label="Glow" value={params.bloom.glow} min={0} max={100} onChange={(glow) => onUpdate("bloom", { glow })} />
            <ColorPickerField label="Tint" value={params.bloom.tint} onChange={(tint) => onUpdate("bloom", { tint })} />
            <SliderField label="Tint Amount" value={params.bloom.tintAmount} min={0} max={100} onChange={(tintAmount) => onUpdate("bloom", { tintAmount })} />
            <SliderField label="Vignette" value={params.bloom.vignette} min={0} max={100} onChange={(vignette) => onUpdate("bloom", { vignette })} />
            <SliderField label="Vignette Softness" value={params.bloom.vignetteSoftness} min={0} max={100} onChange={(vignetteSoftness) => onUpdate("bloom", { vignetteSoftness })} />
          </>
        )}
        {effectId === "characterBloom" && (
          <SliderField label="Intensity" value={params.characterBloom.intensity} min={0} max={100} onChange={(intensity) => onUpdate("characterBloom", { intensity })} />
        )}
        {effectId === "characterChromatic" && (
          <SliderField label="Offset" value={params.characterChromatic.offset} min={1} max={20} onChange={(offset) => onUpdate("characterChromatic", { offset })} />
        )}
        {effectId === "filmGrain" && (
          <>
            <SliderField label="Intensity" value={params.filmGrain.intensity} min={0} max={100} onChange={(intensity) => onUpdate("filmGrain", { intensity })} />
            <SliderField label="Colour" value={params.filmGrain.colour} min={0} max={100} onChange={(colour) => onUpdate("filmGrain", { colour })} />
          </>
        )}
        {effectId === "glitch" && (
          <>
            <SliderField label="Intensity" value={params.glitch.intensity} min={0} max={100} onChange={(intensity) => onUpdate("glitch", { intensity })} />
            <SliderField label="Slice Size" value={params.glitch.sliceSize} min={2} max={80} onChange={(sliceSize) => onUpdate("glitch", { sliceSize })} />
            <SliderField label="RGB Split" value={params.glitch.rgbSplit} min={0} max={100} onChange={(rgbSplit) => onUpdate("glitch", { rgbSplit })} />
          </>
        )}
        {effectId === "rgbSplit" && (
          <SliderField label="Offset" value={params.rgbSplit.offset} min={1} max={20} onChange={(offset) => onUpdate("rgbSplit", { offset })} />
        )}
        {effectId === "pixelate" && (
          <SliderField label="Size" value={params.pixelate.size} min={2} max={30} onChange={(size) => onUpdate("pixelate", { size })} />
        )}
        {effectId === "halftone" && (
          <>
            <SliderField label="Size" value={params.halftone.size} min={2} max={20} onChange={(size) => onUpdate("halftone", { size })} />
            <SelectField label="Shape" value={params.halftone.shape} options={["Dots", "Squares", "Lines"]} onChange={(shape) => onUpdate("halftone", { shape: shape as "Dots" | "Squares" | "Lines" })} />
            <SelectField label="Colour" value={params.halftone.colour} options={["From image", "Black", "White"]} onChange={(colour) => onUpdate("halftone", { colour: colour as "From image" | "Black" | "White" })} />
          </>
        )}
        {effectId === "filmDust" && (
          <SliderField label="Density" value={params.filmDust.density} min={0} max={100} onChange={(density) => onUpdate("filmDust", { density })} />
        )}
        {effectId === "noise" && (
          <>
            <SliderField label="Amount" value={params.noise.amount} min={0} max={100} onChange={(amount) => onUpdate("noise", { amount })} />
            <SliderField label="Size" value={params.noise.size} min={1} max={10} onChange={(size) => onUpdate("noise", { size })} />
            <SliderField label="Colour" value={params.noise.colour} min={0} max={100} onChange={(colour) => onUpdate("noise", { colour })} />
          </>
        )}
        {effectId === "sharpen" && (
          <SliderField label="Amount" value={params.sharpen.amount} min={0} max={100} onChange={(amount) => onUpdate("sharpen", { amount })} />
        )}
        {effectId === "blur" && (
          <>
            <SelectField label="Type" value={params.blur.type} options={["Gaussian", "Lens", "Tilt-Shift", "Directional", "Radial", "Zoom", "Glassy", "Perspective", "Progressive"]} onChange={(type) => onUpdate("blur", { type: type as PostFXParams["blur"]["type"] })} />
            <SliderField label="Amount" value={params.blur.amount} min={0} max={100} onChange={(amount) => onUpdate("blur", { amount })} />
            <SliderField label="Focus (Zoom)" value={params.blur.focus} min={0} max={100} onChange={(focus) => onUpdate("blur", { focus })} />
            <SliderField label="Near (Progressive)" value={params.blur.near} min={0} max={100} onChange={(near) => onUpdate("blur", { near })} />
            <SliderField label="Far (Progressive)" value={params.blur.far} min={0} max={100} onChange={(far) => onUpdate("blur", { far })} />
            <SliderField label="Angle (Progressive)" value={params.blur.angle} min={0} max={360} suffix="°" onChange={(angle) => onUpdate("blur", { angle })} />
          </>
        )}
        {effectId === "levels" && (
          <>
            <SliderField label="Black Point" value={params.levels.blackPoint} min={0} max={120} onChange={(blackPoint) => onUpdate("levels", { blackPoint })} />
            <SliderField label="White Point" value={params.levels.whitePoint} min={130} max={255} onChange={(whitePoint) => onUpdate("levels", { whitePoint })} />
          </>
        )}
        {effectId === "curves" && (
          <>
            <SliderField label="Lift" value={params.curves.lift} min={-40} max={40} onChange={(lift) => onUpdate("curves", { lift })} />
            <SliderField label="Gamma" value={params.curves.gamma} min={0.4} max={2.2} step={0.05} onChange={(gamma) => onUpdate("curves", { gamma })} />
            <SliderField label="Gain" value={params.curves.gain} min={0.5} max={1.8} step={0.05} onChange={(gain) => onUpdate("curves", { gain })} />
          </>
        )}
        {effectId === "ascii" && (
          <>
            <SliderField label="Density" value={params.ascii.density} min={10} max={100} onChange={(density) => onUpdate("ascii", { density })} />
            <SliderField label="Opacity" value={params.ascii.opacity} min={0} max={100} suffix="%" onChange={(opacity) => onUpdate("ascii", { opacity })} />
          </>
        )}
        {effectId === "diffuse" && <SliderField label="Amount" value={params.diffuse.amount} min={0} max={100} onChange={(amount) => onUpdate("diffuse", { amount })} />}
        {effectId === "threshold" && <SliderField label="Level" value={params.threshold.level} min={5} max={95} onChange={(level) => onUpdate("threshold", { level })} />}
        {effectId === "reduceNoise" && <SliderField label="Strength" value={params.reduceNoise.strength} min={0} max={100} onChange={(strength) => onUpdate("reduceNoise", { strength })} />}
        {effectId === "pinch" && <SliderField label="Amount" value={params.pinch.amount} min={0} max={100} onChange={(amount) => onUpdate("pinch", { amount })} />}
        {effectId === "spherize" && <SliderField label="Amount" value={params.spherize.amount} min={0} max={100} onChange={(amount) => onUpdate("spherize", { amount })} />}
        {effectId === "twirl" && <SliderField label="Angle" value={params.twirl.angle} min={-180} max={180} suffix="°" onChange={(angle) => onUpdate("twirl", { angle })} />}
        {effectId === "zigZag" && (
          <>
            <SliderField label="Amplitude" value={params.zigZag.amplitude} min={0} max={100} onChange={(amplitude) => onUpdate("zigZag", { amplitude })} />
            <SliderField label="Frequency" value={params.zigZag.frequency} min={5} max={100} onChange={(frequency) => onUpdate("zigZag", { frequency })} />
          </>
        )}
        {effectId === "ripple" && (
          <>
            <SliderField label="Amplitude" value={params.ripple.amplitude} min={0} max={100} onChange={(amplitude) => onUpdate("ripple", { amplitude })} />
            <SliderField label="Wavelength" value={params.ripple.wavelength} min={5} max={100} onChange={(wavelength) => onUpdate("ripple", { wavelength })} />
          </>
        )}
        {effectId === "polar" && <SliderField label="Amount" value={params.polar.amount} min={0} max={100} suffix="%" onChange={(amount) => onUpdate("polar", { amount })} />}
        {effectId === "shear" && <SliderField label="Amount" value={params.shear.amount} min={-100} max={100} onChange={(amount) => onUpdate("shear", { amount })} />}
        {effectId === "fragment" && <SliderField label="Offset" value={params.fragment.offset} min={0} max={100} onChange={(offset) => onUpdate("fragment", { offset })} />}
        {effectId === "objectTrack" && (
          <>
            <SliderField label="Range Min" value={params.objectTrack.rangeMin} min={0} max={100} suffix="%" onChange={(rangeMin) => onUpdate("objectTrack", { rangeMin })} />
            <SliderField label="Range Max" value={params.objectTrack.rangeMax} min={0} max={100} suffix="%" onChange={(rangeMax) => onUpdate("objectTrack", { rangeMax })} />
            <SliderField label="Max Objects" value={params.objectTrack.maxObjects} min={1} max={120} onChange={(maxObjects) => onUpdate("objectTrack", { maxObjects })} />
            <SliderField label="Frame Size" value={params.objectTrack.boundSize} min={20} max={300} suffix="%" onChange={(boundSize) => onUpdate("objectTrack", { boundSize })} />
            <SliderField label="Connection Rate" value={params.objectTrack.connectionRate} min={0} max={100} suffix="%" onChange={(connectionRate) => onUpdate("objectTrack", { connectionRate })} />
            <SelectField label="Line Style" value={params.objectTrack.lineStyle} options={["Straight", "Curved", "Snake", "Lightning"]} onChange={(lineStyle) => onUpdate("objectTrack", { lineStyle: lineStyle as PostFXParams["objectTrack"]["lineStyle"] })} />
            <ToggleField label="Coordinates" checked={params.objectTrack.showCoordinates} onChange={(showCoordinates) => onUpdate("objectTrack", { showCoordinates })} />
            <ToggleField label="Motion Trails" checked={params.objectTrack.showTrails} onChange={(showTrails) => onUpdate("objectTrack", { showTrails })} />
            <ColorPickerField label="Track Colour" value={params.objectTrack.color} onChange={(color) => onUpdate("objectTrack", { color })} />
            <SliderField label="Animation Speed" value={params.objectTrack.animationSpeed} min={0} max={3} step={0.1} onChange={(animationSpeed) => onUpdate("objectTrack", { animationSpeed })} />
          </>
        )}
        {effectId === "faceMapping" && (
          <>
            <XYPadField
              label="Mapping Center"
              x={params.faceMapping.positionX}
              y={params.faceMapping.positionY}
              previewDataUrl={previewDataUrl}
              onChange={(positionX, positionY) => onUpdate("faceMapping", { positionX, positionY })}
            />
            <SliderField label="Radius" value={params.faceMapping.radius} min={5} max={100} suffix="%" onChange={(radius) => onUpdate("faceMapping", { radius })} />
            <SliderField label="Amount" value={params.faceMapping.amount} min={0} max={100} onChange={(amount) => onUpdate("faceMapping", { amount })} />
            <SliderField label="Guide Mesh" value={params.faceMapping.mesh} min={0} max={100} onChange={(mesh) => onUpdate("faceMapping", { mesh })} />
          </>
        )}
        {effectId === "splitRender" && (
          <>
            <SliderField label="Segments" value={params.splitRender.segments} min={2} max={24} onChange={(segments) => onUpdate("splitRender", { segments })} />
            <SliderField label="Offset" value={params.splitRender.offset} min={0} max={100} onChange={(offset) => onUpdate("splitRender", { offset })} />
            <SliderField label="Jitter" value={params.splitRender.jitter} min={0} max={100} onChange={(jitter) => onUpdate("splitRender", { jitter })} />
            <SelectField label="Direction" value={params.splitRender.direction} options={["Horizontal", "Vertical"]} onChange={(direction) => onUpdate("splitRender", { direction: direction as PostFXParams["splitRender"]["direction"] })} />
          </>
        )}
        {effectId === "segmentedBlur" && (
          <>
            <SliderField label="Segments" value={params.segmentedBlur.segments} min={2} max={24} onChange={(segments) => onUpdate("segmentedBlur", { segments })} />
            <SliderField label="Amount" value={params.segmentedBlur.amount} min={0} max={100} onChange={(amount) => onUpdate("segmentedBlur", { amount })} />
            <SliderField label="Focus" value={params.segmentedBlur.focus} min={0} max={100} suffix="%" onChange={(focus) => onUpdate("segmentedBlur", { focus })} />
            <SelectField label="Direction" value={params.segmentedBlur.direction} options={["Horizontal", "Vertical"]} onChange={(direction) => onUpdate("segmentedBlur", { direction: direction as PostFXParams["segmentedBlur"]["direction"] })} />
          </>
        )}
        {effectId === "datamosh" && (
          <>
            <SliderField label="Block Size" value={params.datamosh.blockSize} min={4} max={96} onChange={(blockSize) => onUpdate("datamosh", { blockSize })} />
            <SliderField label="Amount" value={params.datamosh.amount} min={0} max={100} onChange={(amount) => onUpdate("datamosh", { amount })} />
            <SliderField label="Drift" value={params.datamosh.drift} min={0} max={100} onChange={(drift) => onUpdate("datamosh", { drift })} />
          </>
        )}
        {effectId === "flashLight" && (
          <>
            <XYPadField
              label="Light Position"
              x={params.flashLight.positionX}
              y={params.flashLight.positionY}
              previewDataUrl={previewDataUrl}
              onChange={(positionX, positionY) => onUpdate("flashLight", { positionX, positionY })}
            />
            <SliderField label="Radius" value={params.flashLight.radius} min={5} max={100} suffix="%" onChange={(radius) => onUpdate("flashLight", { radius })} />
            <SliderField label="Intensity" value={params.flashLight.intensity} min={0} max={100} onChange={(intensity) => onUpdate("flashLight", { intensity })} />
            <ColorPickerField label="Light Colour" value={params.flashLight.color} onChange={(color) => onUpdate("flashLight", { color })} />
          </>
        )}
        {effectId === "receiptTicket" && (
          <>
            <SliderField label="Contrast" value={params.receiptTicket.contrast} min={0} max={100} onChange={(contrast) => onUpdate("receiptTicket", { contrast })} />
            <SliderField label="Paper Texture" value={params.receiptTicket.texture} min={0} max={100} onChange={(texture) => onUpdate("receiptTicket", { texture })} />
            <ColorPickerField label="Ink" value={params.receiptTicket.ink} onChange={(ink) => onUpdate("receiptTicket", { ink })} />
            <ColorPickerField label="Paper" value={params.receiptTicket.paper} onChange={(paper) => onUpdate("receiptTicket", { paper })} />
          </>
        )}
        {effectId === "crt" && (
          <>
            <SliderField label="Curvature" value={params.crt.curvature} min={0} max={100} onChange={(curvature) => onUpdate("crt", { curvature })} />
            <SliderField label="Scanlines" value={params.crt.scanlines} min={0} max={100} onChange={(scanlines) => onUpdate("crt", { scanlines })} />
            <SliderField label="Glow" value={params.crt.glow} min={0} max={100} onChange={(glow) => onUpdate("crt", { glow })} />
            <ColorPickerField label="Tint" value={params.crt.tint} onChange={(tint) => onUpdate("crt", { tint })} />
          </>
        )}
        {effectId === "oneBitDither" && (
          <>
            <SliderField label="Threshold" value={params.oneBitDither.threshold} min={0} max={255} onChange={(threshold) => onUpdate("oneBitDither", { threshold })} />
            <SliderField label="Contrast" value={params.oneBitDither.contrast} min={0} max={100} onChange={(contrast) => onUpdate("oneBitDither", { contrast })} />
            <ToggleField label="Invert" checked={params.oneBitDither.invert} onChange={(invert) => onUpdate("oneBitDither", { invert })} />
          </>
        )}
        {effectId === "pinkPhosphor" && (
          <>
            <SliderField label="Glow" value={params.pinkPhosphor.glow} min={0} max={100} onChange={(glow) => onUpdate("pinkPhosphor", { glow })} />
            <SliderField label="Scanlines" value={params.pinkPhosphor.scanlines} min={0} max={100} onChange={(scanlines) => onUpdate("pinkPhosphor", { scanlines })} />
            <SliderField label="Contrast" value={params.pinkPhosphor.contrast} min={0} max={100} onChange={(contrast) => onUpdate("pinkPhosphor", { contrast })} />
            <ColorPickerField label="Tint" value={params.pinkPhosphor.tint} onChange={(tint) => onUpdate("pinkPhosphor", { tint })} />
          </>
        )}
      </div>
    </div>
  );
}
