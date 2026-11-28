import { useEffect, useState } from "react";
import { rosterAgentId } from "utils/rosterProfile";

/**
 * The first second of an agent's machine.
 *
 * Hardware OEMs do not print a log on boot — they put their mark on a dark
 * field, let one light pass over it, and hand over to the desktop. That is the
 * whole vocabulary here: our wordmark, one ember that swells behind it, and a
 * hairline that fills once. No terminal text, no spinner, nothing borrowed.
 *
 * It is capped on a timer and unmounts itself, so a slow device still reaches
 * the desktop. It also fits a phone: everything is centred and scales with the
 * viewport, which is where the Android app will show it.
 */
const HOLD_MS = 1500;
const FADE_MS = 320;

const RosterBoot = () => {
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);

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
        background: "#0B0908",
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
      <div
        aria-hidden
        style={{
          animation: "rosterSwel 1500ms cubic-bezier(0.22, 1, 0.36, 1) forwards",
          background: "radial-gradient(closest-side, rgba(228,87,63,0.30), rgba(228,87,63,0) 72%)",
          height: "min(64vw, 520px)",
          pointerEvents: "none",
          position: "absolute",
          width: "min(64vw, 520px)",
        }}
      />
      <div
        style={{
          fontFamily: '"Fraunces", "Iowan Old Style", "Palatino Linotype", Georgia, serif',
          fontSize: "clamp(30px, 6vw, 52px)",
          fontVariationSettings: '"SOFT" 60, "WONK" 1, "opsz" 96',
          letterSpacing: "-0.015em",
          position: "relative",
        }}
      >
        Roster
      </div>
      <div
        style={{
          color: "rgba(244,234,227,0.52)",
          fontFamily: '"Instrument Sans", system-ui, -apple-system, sans-serif',
          fontSize: "clamp(11px, 2.6vw, 13px)",
          letterSpacing: "0.10em",
          marginTop: 10,
          position: "relative",
          textTransform: "lowercase",
        }}
      >
        {rosterAgentId === "default" ? "your machine" : rosterAgentId}
      </div>
      <div
        style={{
          background: "rgba(244,234,227,0.10)",
          borderRadius: 999,
          bottom: "max(9vh, 44px)",
          height: 2,
          overflow: "hidden",
          position: "absolute",
          width: "min(30vw, 148px)",
        }}
      >
        <div
          style={{
            animation: "rosterFill 1500ms cubic-bezier(0.32, 0.72, 0, 1) forwards",
            background: "#E4573F",
            height: "100%",
            width: "100%",
          }}
        />
      </div>
      <style>{`
        @keyframes rosterSwel {
          from { opacity: 0; transform: scale(0.86); }
          45% { opacity: 1; }
          to { opacity: 0.55; transform: scale(1); }
        }
        @keyframes rosterFill {
          from { transform: translateX(-101%); }
          to { transform: translateX(0); }
        }
        @media (prefers-reduced-motion: reduce) {
          @keyframes rosterSwel { from { opacity: 0.2; } to { opacity: 0.55; } }
          @keyframes rosterFill { from { opacity: 0.35; } to { opacity: 1; } }
        }
      `}</style>
    </div>
  );
};

export default RosterBoot;
