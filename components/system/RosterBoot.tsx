import { useEffect, useState } from "react";
import { rosterAgentId } from "utils/rosterProfile";

/**
 * The first couple of seconds of an agent's machine.
 *
 * How hardware actually boots: the maker's mark, centred and calm, a hairline of
 * progress under it, then the desktop. No log, no spinner ring, no version
 * numbers — those belong in a settings screen, not in the moment the machine
 * comes on. The only motion is the mark settling into place and the hairline
 * filling once, which is what a screen that is genuinely initialising looks like.
 *
 * Capped on a timer, so a slow device still reaches the desktop, and rendered
 * after mount so hydration stays clean.
 */
const HOLD_MS = 1700;
const FADE_MS = 400;

const RosterBoot = () => {
  const [name, setName] = useState("");
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (rosterAgentId !== "default") setName(rosterAgentId);
  }, []);

  useEffect(() => {
    const fade = window.setTimeout(() => setLeaving(true), HOLD_MS);
    const remove = window.setTimeout(() => setGone(true), HOLD_MS + FADE_MS);

    return () => {
      window.clearTimeout(fade);
      window.clearTimeout(remove);
    };
  }, []);

  if (gone) return null;

  return (
    <div
      aria-label="Starting"
      role="status"
      style={{
        alignItems: "center",
        background:
          "radial-gradient(120% 90% at 50% 38%, #191310 0%, #0C0A09 58%, #090807 100%)",
        color: "#F4EAE3",
        display: "flex",
        flexDirection: "column",
        inset: 0,
        justifyContent: "center",
        opacity: leaving ? 0 : 1,
        position: "fixed",
        transition: `opacity ${FADE_MS}ms cubic-bezier(0.4, 0, 0.2, 1)`,
        zIndex: 2147483000,
      }}
    >
      <div style={{ animation: "rosterMark 1700ms cubic-bezier(0.16, 1, 0.3, 1) both", alignItems: "center", display: "flex", flexDirection: "column" }}>
        <svg aria-hidden height="104" viewBox="0 0 104 104" width="104">
          <circle cx="52" cy="52" fill="none" r="46" stroke="rgba(244,234,227,0.08)" strokeWidth="2" />
          <circle
            cx="52"
            cy="52"
            fill="none"
            r="46"
            stroke="#E4573F"
            strokeDasharray="289"
            strokeDashoffset="289"
            strokeLinecap="round"
            strokeWidth="2.5"
            style={{ animation: "rosterArc 1700ms cubic-bezier(0.55, 0, 0.25, 1) both" }}
            transform="rotate(-90 52 52)"
          />
          <circle cx="52" cy="52" fill="#E4573F" opacity="0.16" r="34" />
          <circle cx="52" cy="52" fill="#E4573F" r="5" />
        </svg>
        <div
          style={{
            fontFamily: '"Fraunces", "Iowan Old Style", "Palatino Linotype", Georgia, serif',
            fontSize: "clamp(24px, 5vw, 36px)",
            fontVariationSettings: '"SOFT" 70, "WONK" 1, "opsz" 96',
            letterSpacing: "-0.01em",
            lineHeight: 1.1,
            marginTop: 22,
          }}
        >
          RosterOS
        </div>
        {name ? (
          <div
            style={{
              color: "rgba(244,234,227,0.42)",
              fontFamily: '"Instrument Sans", system-ui, -apple-system, sans-serif',
              fontSize: 12,
              letterSpacing: "0.11em",
              marginTop: 12,
            }}
          >
            {name}
          </div>
        ) : null}
      </div>
      <style>{`
        @keyframes rosterMark {
          from { opacity: 0; transform: translateY(10px) scale(0.985); }
          30% { opacity: 1; }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes rosterArc {
          from { stroke-dashoffset: 289; }
          to { stroke-dashoffset: 58; }
        }
        @media (prefers-reduced-motion: reduce) {
          @keyframes rosterMark { from { opacity: 0.4; } to { opacity: 1; } }
          @keyframes rosterArc { from { stroke-dashoffset: 289; } to { stroke-dashoffset: 58; } }
        }
      `}</style>
    </div>
  );
};

export default RosterBoot;
