import { SelectField, SliderField, ToggleField, ColorPickerField } from "./StudioControls";
import type { RetroAlgorithm, StudioState } from "./types";

export const RETRO_ALGORITHMS: RetroAlgorithm[] = ["Bayer 8Ã—8", "Floydâ€“Steinberg", "Atkinson", "Clustered Dot"];

interface Props {
  state: StudioState;
  patch: (p: Partial<StudioState>) => void;
}

/** Retroman: Algorithm + Level + Scale + two colours (Brightness / Contrast live in the shared Intensity group). */
export function RetromanControls({ state, patch }: Props) {
  return (
    <>
      <SelectField
        label="Algorithm"
        value={state.retroAlgorithm}
        options={RETRO_ALGORITHMS}
        onChange={(v) => patch({ retroAlgorithm: v as RetroAlgorithm })}
      />
      <SliderField label="Level" value={state.retroLevel} min={2} max={16} onChange={(retroLevel) => patch({ retroLevel })} />
      <SliderField label="Scale" value={state.retroScale} min={1} max={32} suffix="px" onChange={(retroScale) => patch({ retroScale })} />
      <ColorPickerField label="Dark Colour" value={state.retroColorDark} onChange={(retroColorDark) => patch({ retroColorDark })} />
      <ColorPickerField label="Light Colour" value={state.retroColorLight} onChange={(retroColorLight) => patch({ retroColorLight })} />
    </>
  );
}

/** ImageTrack: blob detection range, region frames, connections, labels and colours. */
export function ImageTrackControls({ state, patch }: Props) {
  return (
    <>
      <div className="gl-section-title">/ DETECTION</div>
      <SliderField label="Range Min" value={state.trackRangeMin} min={0} max={100} suffix="%" onChange={(trackRangeMin) => patch({ trackRangeMin })} />
      <SliderField label="Range Max" value={state.trackRangeMax} min={0} max={100} suffix="%" onChange={(trackRangeMax) => patch({ trackRangeMax })} />
      <ToggleField label="Invert" checked={state.trackInvert} onChange={(trackInvert) => patch({ trackInvert })} />
      <SelectField
        label="Blob Filter"
        value={state.trackFilterMode}
        options={["Count", "Size"]}
        onChange={(v) => patch({ trackFilterMode: v as StudioState["trackFilterMode"] })}
      />
      {state.trackFilterMode === "Count" ? (
        <SliderField label="Max Blobs" value={state.trackBlobCount} min={1} max={120} onChange={(trackBlobCount) => patch({ trackBlobCount })} />
      ) : (
        <SliderField label="Min Size" value={state.trackBlobSize} min={0} max={100} suffix="%" onChange={(trackBlobSize) => patch({ trackBlobSize })} />
      )}
      <ToggleField label="Show Source" checked={state.trackShowSource} onChange={(trackShowSource) => patch({ trackShowSource })} />

      <div className="gl-section-title">/ REGIONS</div>
      <SelectField
        label="Shape"
        value={state.trackShape}
        options={["Rectangle", "Circle", "Diamond", "Cross"]}
        onChange={(v) => patch({ trackShape: v as StudioState["trackShape"] })}
      />
      <SelectField
        label="Region Style"
        value={state.trackRegionStyle}
        options={["Outline", "Filled", "Corners", "Pixelate", "Invert"]}
        onChange={(v) => patch({ trackRegionStyle: v as StudioState["trackRegionStyle"] })}
      />
      <SliderField label="Bounding Size" value={state.trackBoundSize} min={20} max={300} suffix="%" onChange={(trackBoundSize) => patch({ trackBoundSize })} />
      <ToggleField label="Same Size" checked={state.trackSameSize} onChange={(trackSameSize) => patch({ trackSameSize })} />
      <SliderField label="Stroke Width" value={state.trackStroke} min={0.5} max={6} step={0.5} onChange={(trackStroke) => patch({ trackStroke })} />
      <SliderField label="Crazy" value={state.trackCrazy} min={0} max={100} onChange={(trackCrazy) => patch({ trackCrazy })} />

      <div className="gl-section-title">/ CONNECTIONS</div>
      <SelectField
        label="Connection"
        value={state.trackConnection}
        options={["Nearest", "Chain", "Random", "Mesh"]}
        onChange={(v) => patch({ trackConnection: v as StudioState["trackConnection"] })}
      />
      <ToggleField label="Center Hub" checked={state.trackHub} onChange={(trackHub) => patch({ trackHub })} />
      <SelectField
        label="Line Style"
        value={state.trackLineStyle}
        options={["Straight", "Curved", "Snake", "Lightning"]}
        onChange={(v) => patch({ trackLineStyle: v as StudioState["trackLineStyle"] })}
      />
      <SliderField label="Connection Rate" value={state.trackConnRate} min={0} max={100} suffix="%" onChange={(trackConnRate) => patch({ trackConnRate })} />
      <ToggleField label="Dashed" checked={state.trackDashed} onChange={(trackDashed) => patch({ trackDashed })} />
      {state.trackDashed && (
        <>
          <SliderField label="Dash Size" value={state.trackDashSize} min={1} max={30} onChange={(trackDashSize) => patch({ trackDashSize })} />
          <SliderField label="Gap Size" value={state.trackGapSize} min={1} max={30} onChange={(trackGapSize) => patch({ trackGapSize })} />
        </>
      )}

      <div className="gl-section-title">/ LABELS</div>
      <ToggleField label="Text" checked={state.trackText} onChange={(trackText) => patch({ trackText })} />
      {state.trackText && (
        <>
          <SelectField
            label="Text Content"
            value={state.trackTextContent}
            options={["Position", "Random", "Count"]}
            onChange={(v) => patch({ trackTextContent: v as StudioState["trackTextContent"] })}
          />
          <SelectField
            label="Text Position"
            value={state.trackTextPosition}
            options={["Center", "Above", "Below"]}
            onChange={(v) => patch({ trackTextPosition: v as StudioState["trackTextPosition"] })}
          />
          <SliderField label="Font Size" value={state.trackFontSize} min={6} max={40} onChange={(trackFontSize) => patch({ trackFontSize })} />
        </>
      )}

      <div className="gl-section-title">/ COLOUR</div>
      <ToggleField label="Separate Colours" checked={state.trackSeparateColors} onChange={(trackSeparateColors) => patch({ trackSeparateColors })} />
      <ColorPickerField label="Frame Colour" value={state.trackFrameColor} onChange={(trackFrameColor) => patch({ trackFrameColor })} />
      {state.trackSeparateColors && (
        <>
          <ColorPickerField label="Connection Colour" value={state.trackLineColor} onChange={(trackLineColor) => patch({ trackLineColor })} />
          <ColorPickerField label="Text Colour" value={state.trackTextColor} onChange={(trackTextColor) => patch({ trackTextColor })} />
        </>
      )}
    </>
  );
}
