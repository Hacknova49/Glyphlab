/**
 * TechText Component Usage Examples
 * 
 * These examples show different ways to use the TechText component
 * in your DataExplorer application.
 */

import TechText from './TechText';

/**
 * Example 1: Basic Hero Text (Current Implementation)
 * - Type animation on load
 * - Interactive hover and click effects
 * - Letter-by-letter reveal on hover
 */
export function HeroExample() {
  return (
    <div className="w-full h-48">
      <TechText
        text="DataExplorer"
        fontSize={120}
        fontWeight={700}
        reveal="letter"
        dashLength={4}
        dashGap={2}
        specks={12}
        intro="type"
        introDuration={2.5}
        clickKick
        guides={false}
        align="center"
      />
    </div>
  );
}

/**
 * Example 2: Assembling Animation
 * - Pixel particles animate in and assemble to form text
 * - Great for emphasizing content
 * - More specks for visual impact
 */
export function AssemblingExample() {
  return (
    <div className="w-full h-40">
      <TechText
        text="Insights"
        fontSize={100}
        fontWeight={700}
        intro="assemble"
        introDuration={3}
        specks={20}
        reveal="letter"
        clickKick
        align="center"
      />
    </div>
  );
}

/**
 * Example 3: Minimal Design
 * - No entrance animation
 * - Clean, simple interaction
 * - Good for section headings
 */
export function MinimalExample() {
  return (
    <div className="w-full h-32">
      <TechText
        text="Analysis"
        fontSize={80}
        fontWeight={600}
        intro="none"
        reveal="letter"
        specks={8}
        clickKick={false}
        draggable={false}
        align="center"
      />
    </div>
  );
}

/**
 * Example 4: Area Reveal Effect
 * - Circular reveal zone around cursor
 * - Creates a "spotlight" effect on text
 * - Useful for focus-drawing
 */
export function AreaRevealExample() {
  return (
    <div className="w-full h-32">
      <TechText
        text="Explore"
        fontSize={90}
        fontWeight={700}
        reveal="area"
        reach={300}
        softness={0.5}
        intro="type"
        introDuration={1.5}
        specks={15}
        align="center"
      />
    </div>
  );
}

/**
 * Example 5: Metrics Display
 * - Shows typography metrics (baseline, cap height, etc.)
 * - Educational and visually interesting
 * - Good for design-focused sections
 */
export function MetricsExample() {
  return (
    <div className="w-full h-40">
      <TechText
        text="Typography"
        fontSize={100}
        fontWeight={600}
        intro="metrics"
        introDuration={3.5}
        guides={true}
        labels={true}
        reveal="letter"
        specks={12}
        align="center"
      />
    </div>
  );
}

/**
 * Example 6: Draggable Text
 * - Letters can be dragged around
 * - Spring physics bring them back
 * - Very interactive and playful
 */
export function DraggableExample() {
  return (
    <div className="w-full h-40">
      <TechText
        text="Play"
        fontSize={100}
        fontWeight={700}
        intro="type"
        introDuration={1}
        draggable={true}
        bounce={0.6}
        clickKick={true}
        reveal="letter"
        specks={10}
        align="center"
      />
    </div>
  );
}

/**
 * Example 7: Static Text with Hover Effects
 * - No animations on load
 * - Only responsive to user interaction
 * - Minimal performance impact
 */
export function StaticExample() {
  return (
    <div className="w-full h-32">
      <TechText
        text="Results"
        fontSize={80}
        fontWeight={600}
        intro="none"
        reveal="letter"
        sweep={false}
        specks={5}
        clickKick={false}
        draggable={false}
        align="center"
      />
    </div>
  );
}

/**
 * Example 8: Custom Colors
 * - Uses custom text and accent colors
 * - Follows theme variables
 */
export function CustomColorsExample() {
  return (
    <div className="w-full h-40">
      <TechText
        text="Styled"
        fontSize={100}
        fontWeight={700}
        color="hsl(var(--primary))"
        accentColor="hsl(var(--accent))"
        intro="type"
        introDuration={2}
        reveal="letter"
        specks={12}
        clickKick
        align="center"
      />
    </div>
  );
}

/**
 * Example 9: Large Display
 * - Prominent hero text
 * - Full feature set enabled
 * - Impressive entry animation
 */
export function LargeDisplayExample() {
  return (
    <div className="w-full h-64">
      <TechText
        text="Welcome"
        fontSize={180}
        fontWeight={900}
        intro="assemble"
        introDuration={4}
        reveal="area"
        reach={400}
        softness={0.6}
        specks={30}
        clickKick={true}
        draggable={true}
        bounce={0.5}
        guides={false}
        align="center"
      />
    </div>
  );
}

/**
 * Example 10: Right-Aligned Text
 * - Demonstrates alignment prop
 * - Good for sidebar or card layouts
 */
export function RightAlignedExample() {
  return (
    <div className="w-full h-32">
      <TechText
        text="Advanced"
        fontSize={90}
        fontWeight={700}
        intro="type"
        introDuration={2}
        reveal="letter"
        specks={12}
        align="right"
        clickKick
      />
    </div>
  );
}

/**
 * Example 11: Reduced Motion Respect
 * - Automatically disables animations if user prefers
 * - Respects system accessibility settings
 * - Text still interactive but without motion
 */
export function AccessibleExample() {
  return (
    <div className="w-full h-32">
      <TechText
        text="Accessible"
        fontSize={90}
        fontWeight={700}
        intro="type"
        introDuration={1.5}
        reveal="letter"
        specks={10}
        // Automatically respects prefers-reduced-motion
        clickKick
        align="center"
      />
    </div>
  );
}

/**
 * Integration Example: Complete Section
 * Shows how to combine TechText with other elements
 */
export function CompleteSection() {
  return (
    <section className="border-b bg-gradient-to-br from-background to-accent/5">
      <div className="container mx-auto px-4 py-16">
        <div className="text-center space-y-6 max-w-4xl mx-auto">
          {/* Animated Title */}
          <div className="w-full h-48 mb-8">
            <TechText
              text="DataExplorer"
              fontSize={120}
              fontWeight={700}
              reveal="letter"
              dashLength={4}
              dashGap={2}
              specks={12}
              intro="type"
              introDuration={2.5}
              clickKick
              guides={false}
              align="center"
            />
          </div>

          {/* Supporting Text */}
          <p className="text-xl text-muted-foreground">
            Your friendly data science companion
          </p>

          {/* Call-to-Action */}
          <button className="px-6 py-3 bg-primary text-primary-foreground rounded-lg hover:opacity-90 transition">
            Get Started
          </button>
        </div>
      </div>
    </section>
  );
}

/**
 * Usage Tips:
 * 
 * 1. Container Size: TechText adapts to parent container
 *    - Set explicit width/height on wrapper div
 *    - Use aspect ratios for responsive scaling
 * 
 * 2. Performance: 
 *    - Reduce `specks` on mobile (8-10 instead of 15-20)
 *    - Disable `sweep` if performance is an issue
 *    - Use `intro="none"` for rapid multiple instances
 * 
 * 3. Accessibility:
 *    - Always provide `aria-label` via text prop
 *    - Component respects prefers-reduced-motion
 *    - Ensure sufficient color contrast
 * 
 * 4. Customization:
 *    - Match colors to your design system
 *    - Adjust intro duration for pacing
 *    - Use different intro types for different sections
 * 
 * 5. Mobile:
 *    - Touch events work naturally
 *    - Reduce reach/softness for smaller screens
 *    - Consider simpler intro on mobile
 */
