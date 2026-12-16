# GlyphLab Graph — Rules & Render Engine Guide

GlyphLab **Graph** (paired with **Stage**) uses a **typed, non-destructive multi-channel node graph** (`GlyphGraph v2`) inspired by Blender's Shader/Compositor and Unreal's Material Graph. Every wire carries typed data, and nodes can be stacked serially, masked spatially, or routed across regions without destroying the original source image.

---

## 1. Port Types & Connection Rules

Every node exposes color-coded input and output sockets:

| Port Type | Color | Data Carried | Notes |
| :--- | :--- | :--- | :--- |
| **`image`** | Gold | RGBA canvas buffer | Main visual stream. |
| **`mask`** | Cyan | `0.0 – 1.0` scalar field (`Float32Array`) | Spatial weight used for per-pixel blending/routing. |
| **`source`** | Violet | Clean reference canvas | Preserves the unprocessed `Source` image for sampling. |

### Compatibility Rules
* **Same-to-same** always connects (`image → image`, `mask → mask`, `source → source`).
* **`image ↔ mask`** auto-converts:
  * `image → mask`: extracts per-pixel luminance × alpha.
  * `mask → image`: visualizes the mask as a grayscale image.
* **`source ↔ image`** is compatible in both directions.
* **`source` and `mask`** cannot connect directly to each other (route through an `image` or `Mask / Field` node first).

### Topology Rules
* **Strict DAG (No Cycles):** Connections that would form a loop are blocked.
* **No Self-Connections:** A node cannot wire to itself.
* **`Output` is Consumer-Only:** `Output` nodes have no output sockets.
* **No Duplicate Port Pairs:** The exact same `(source, sourcePort) → (target, targetPort)` wire cannot be added twice.
* **Single vs. Multi-Input Ports:**
  * `image` inputs on `Source`, `Style`, `Effect`, and `Output` accept **multiple** incoming wires (composited top-to-bottom by source node `Y` position).
  * `mask`, `source`, `Mix (A, B, Factor)`, `Multi-Mix (Slot 1–4, Driver)`, and `Mask Math (A, B)` read a single stream per port.

---

## 2. Execution & Stacking Rules

### Evaluation Order
1. The engine collects all ancestor nodes of the target `Output` node and sorts them topologically.
2. When multiple branches enter the same multi-input port (such as `Output.IMAGE`), they are drawn **top-to-bottom by the source node's `Y` coordinate**:
   * **Highest node on canvas (`smallest Y`)** = drawn **first** (bottom layer).
   * **Lowest node on canvas (`largest Y`)** = drawn **last** (top layer).

### Parallel vs. Serial Stacking (Important!)
* **Parallel into `Output.IMAGE`:** Each branch is composited using `Output`'s `Layers` blend mode (default `normal` / `source-over`). If a lower branch is **full-frame opaque** (e.g., a `Style` in `replace` mode or an `Effect` wired directly from `Source`), it will **cover** branches above it unless `Layers` is set to a blend mode like `screen`, `add`, `multiply`, or `overlay`.
* **Serial Chaining (`Node A → Node B`):** `Node A`'s output becomes `Node B`'s incoming `IMAGE` (`baseCanvas`). The clean original `Source` image (`originalSource`) is **automatically carried forward** through the chain so downstream `Style` nodes can still sample the clean photo even after multiple stylizations.

### `Style` Node `Stack Mode`
Every `Style` node has a **Stack Mode** selector:
* **`replace`:** Renders an opaque backdrop + style. If a `MASK` is connected (or `Mix < 100%`), it blends per-pixel over the incoming `IMAGE` (`base * (1 - mask) + style * mask`).
* **`overlay`:** Renders with a **transparent backdrop**, sampling the incoming `IMAGE` and compositing glyphs/dots/lines on top.
* **`source-sample`:** Renders with a **transparent backdrop** while sampling luminance and color from the clean **`originalSource`** (or `SOURCE` port), then composites over the incoming `IMAGE`. Ideal for stacking multiple styles without muddying the sampling.

Every `Style` node also has a **`LAYER`** output port that emits only the raw rendered style layer before compositing.

### `Mask` Modulation
When a `mask` (`0..1`) is connected to a `Style`, `Effect`, `Mix`, or `Output` node:
* Blending is computed per pixel:
  $$\text{output} = \text{lerp}(\text{base}, \text{blend}(\text{base}, \text{top}), \text{mask} \times \text{mix})$$
* White (`1.0`) = full effect/layer; Black (`0.0`) = keeps incoming `base` untouched.

### Mute / Bypass (`M`)
Clicking **`M`** in a node's header (or pressing `M` with a node selected) bypasses that node, passing `IMAGE`, `originalSource`, and `MASK` straight through without rewiring.

---

## 3. Node Reference

| Node | Inputs | Outputs | What It Does |
| :--- | :--- | :--- | :--- |
| **`Source`** | `Image` (optional) | `Image`, `Source` | Loads Image, Video, or Gradient; sets clean `originalSource`. |
| **`Style`** | `Image`, `Mask`, `Source` | `Image`, `Layer` | Runs any GlyphLab style engine (`replace`, `overlay`, or `source-sample`). |
| **`Effect`** | `Image`, `Mask` | `Image` | Applies Post FX / Colour / Blur / Tracking (`Object Track`, `Glitch`, `CRT`, etc.). |
| **`Mask / Field`** | `Image` (optional) | `Mask`, `Image` (Preview) | Generates spatial masks: `luminance`, `edge` (Sobel), `chroma`, `voronoi`, `subject`, `radial`, `linear`, `noise`, `checker`. |
| **`Mask Math`** | `Mask A`, `Mask B` | `Mask`, `Image` (Preview) | Combines or shapes masks: `invert`, `multiply` (AND), `max` (OR), `subtract`, `ramp`, `feather`. |
| **`Mix / Composite`** | `Image A`, `Image B`, `Factor` (Mask) | `Image` | Blends `A` and `B` using 9 blend modes (`mix`, `add`, `multiply`, `screen`, `overlay`, `difference`, `darken`, `lighten`, `color-dodge`) modulated by `Factor`. |
| **`Multi-Zone Router`** | `Slot 1..4`, `Driver` (Mask) | `Image` | Routes **2 to 4 arbitrary Style/Effect chains** across regions using `bands`, `radial`, `linear`, `voronoi`, `checker`, or an external `Driver` mask. |
| **`Output`** | `Image` (multi), `Mask` | — | Final render target, aspect ratio, live preview, and PNG/JPG/GIF/MP4 export. |

---

## 4. What You Can Build (Compositing Patterns)

1. **Two Styles Split by Any Mask (`Mix` Pattern):**
   * Wire `Source` → `Style A` → `Mix.A`
   * Wire `Source` → `Style B` → `Mix.B`
   * Wire `Source` → `Mask` (`luminance`, `edge`, `chroma`, `radial`, `linear`, `checker`, `voronoi`, or `subject`) → `Mix.Factor`
   * Result: `Style A` appears where the mask is black, `Style B` appears where the mask is white, with smooth `Feather` transitions.

2. **Up to 4 Styles/Effects Across Regions (`Multi-Zone Router` Pattern):**
   * Wire 2–4 different `Style` or `Effect` branches into `Multi-Mix` (`Slot 1`–`Slot 4`).
   * Choose a `Region Driver` (`bands` for tonal zones, `voronoi` for cellular patches, `radial` for rings, `linear` for stripes, `checker` for tiles, or `mask` for a custom `Mask Math` field).

3. **Stacked Transparent Styles + Effects (Serial Chain):**
   * `Source` → `Style 1 (replace)` → `Style 2 (source-sample)` → `Effect (Object Track / Bloom / CRT)` → `Output`.
   * Because `Style 2` uses `source-sample`, it reads the clean `Source` photo while drawing transparently over `Style 1`.

4. **Boolean & Feathered Masking (`Mask Math` Pattern):**
   * Combine two fields (e.g., `Edge` × `Subject`, or `Luminance` − `Radial`) with `Mask Math`, smooth the edges with `feather`, and drive any `Style`, `Effect`, or `Mix` node.

---

## 5. Keyboard Shortcuts

* **`Shift + A`**: Open the `+ Add node` menu
* **`M`**: Mute / unmute the selected node
* **`B`**: Toggle enabled/disabled on the selected `Style` or `Effect` node
* **`Ctrl/Cmd + D`**: Duplicate the selected node
* **`Delete` / `Backspace`**: Delete selected node (auto-rebridges single incoming/outgoing wires) or selected edge
* **`Ctrl/Cmd + Z` / `Ctrl/Cmd + Shift + Z`**: Undo / Redo
