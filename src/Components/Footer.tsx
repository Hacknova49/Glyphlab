import React from "react";
import { Skiper39 } from "./ui/skiper-ui/skiper39";
import { ArrowRight } from "lucide-react";

interface FooterProps {
  onOpenStudio?: () => void;
}

const Footer = ({ onOpenStudio }: FooterProps) => {
  return (
    <footer
      style={{
        position: "relative",
        width: "100%",
        height: "320px",
        overflow: "hidden",
        background: "#0d100d",
      }}
    >
      {/* ── Animated crowd canvas ── */}
      <Skiper39 />

      {/* Top gradient — crowd fades up from dark */}
      <div
        style={{
          position: "absolute",
          top: 0, left: 0, right: 0,
          height: "35%",
          background: "linear-gradient(to bottom, #030712 0%, transparent 100%)",
          pointerEvents: "none",
          zIndex: 1,
        }}
      />

      {/* Bottom gradient — crowd fades into the page bottom */}
      <div
        style={{
          position: "absolute",
          bottom: 0, left: 0, right: 0,
          height: "20%",
          background: "linear-gradient(to top, #030712 0%, transparent 100%)",
          pointerEvents: "none",
          zIndex: 1,
        }}
      />

      {/* ── CTA overlay — YOUR NEXT HAPPY ACCIDENT ── */}
      <div
        style={{
          position: "absolute",
          top: 0, left: 0, right: 0,
          zIndex: 3,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "24px",
          padding: "44px 6.5%",
          borderBottom: "1px solid rgba(255,255,255,0.05)",
        }}
      >
        <div>
          <span className="eyebrow" style={{ display: "block", marginBottom: "14px" }}>
            YOUR NEXT HAPPY ACCIDENT
          </span>
          <h2
            style={{
              margin: 0,
              fontFamily: "var(--font-display, Inter, sans-serif)",
              fontSize: "clamp(30px, 3.5vw, 44px)",
              fontWeight: 500,
              lineHeight: 1.1,
              letterSpacing: "-1.7px",
              color: "#edece7",
            }}
          >
            Go make a little <em style={{ color: "#38bdf8", fontStyle: "normal" }}>noise.</em>
          </h2>
        </div>

        {onOpenStudio && (
          <button
            className="button-primary"
            onClick={onOpenStudio}
            style={{ flexShrink: 0 }}
          >
            Open the studio <ArrowRight size={16} />
          </button>
        )}
      </div>


    </footer>
  );
};

export default Footer;
