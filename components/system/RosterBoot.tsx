import { useEffect, useState } from "react";
import { rosterAgentId } from "utils/rosterProfile";

/**
 * The moment an agent's machine comes up.
 *
 * Deliberately quiet: a mark, the agent's own name, and a line that fills as the
 * filesystem mounts. It is not a loading spinner over a blank page, and it
 * disappears on its own so nothing can hang here.
 */
const SHOW_MS = 1800;

const RosterBoot = () => {
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setGone(true), SHOW_MS);

    return () => window.clearTimeout(timer);
  }, []);

  if (gone) return null;

  return (
    <div
      aria-label="Starting"
      aria-live="polite"
      role="status"
      style={{
        alignItems: "center",
        background: "linear-gradient(160deg, #1B1512 0%, #2A1D18 55%, #3A2118 100%)",
        color: "#F6EDE6",
        display: "flex",
        flexDirection: "column",
        fontFamily: '"Instrument Sans", system-ui, sans-serif',
        gap: 18,
        inset: 0,
        justifyContent: "center",
        position: "fixed",
        zIndex: 2147483000,
      }}
    >
      <div
        style={{
          background: "#E4573F",
          borderRadius: 14,
          boxShadow: "0 0 0 1px rgba(255,255,255,0.08), 0 18px 50px rgba(228,87,63,0.35)",
          height: 44,
          width: 44,
        }}
      />
      <div style={{ fontSize: 13, letterSpacing: "0.14em", opacity: 0.72, textTransform: "uppercase" }}>
        {rosterAgentId === "default" ? "Starting your machine" : `${rosterAgentId} is starting`}
      </div>
      <div style={{ background: "rgba(246,237,230,0.12)", borderRadius: 999, height: 3, overflow: "hidden", width: 168 }}>
        <div
          style={{
            animation: "rosterBootFill 1.8s cubic-bezier(0.22, 1, 0.36, 1) forwards",
            background: "#E4573F",
            height: "100%",
            width: "100%",
          }}
        />
      </div>
      <style>{`
        @keyframes rosterBootFill {
          from { transform: translateX(-100%); }
          to { transform: translateX(0); }
        }
        @media (prefers-reduced-motion: reduce) {
          @keyframes rosterBootFill { from { opacity: 0.4; } to { opacity: 1; } }
        }
      `}</style>
    </div>
  );
};

export default RosterBoot;
