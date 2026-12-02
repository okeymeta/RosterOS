import { useCallback, useEffect, useState } from "react";
import { rosterAgentId } from "utils/rosterProfile";

/**
 * The machine sleeps when nobody is using it, and wakes on the first input.
 *
 * Idle is measured from real pointer, key and touch events. The overlay is a
 * plain element that stops nothing except the desktop behind it, so a sleeping
 * machine can never wedge the app — waking is one event away, always.
 */
const IDLE_MS = 10 * 60 * 1000;

const RosterSleep = () => {
  // The agent id only exists in the browser, so the first paint shows a neutral
  // label and the name appears after mount. Rendering it during hydration is what
  // produced a React text-mismatch error on every load.
  const [label, setLabel] = useState("This machine is asleep");

  useEffect(() => {
    setLabel(rosterAgentId === "default" ? "This machine is asleep" : `${rosterAgentId} is asleep`);
  }, []);
  const [asleep, setAsleep] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const wake = useCallback(() => setAsleep(false), []);

  useEffect(() => {
    let timer = window.setTimeout(() => setAsleep(true), IDLE_MS);

    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setAsleep(true), IDLE_MS);
    };

    const events = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"];

    events.forEach((name) => window.addEventListener(name, reset, { passive: true }));

    return () => {
      window.clearTimeout(timer);
      events.forEach((name) => window.removeEventListener(name, reset));
    };
  }, []);

  useEffect(() => {
    if (!asleep) return undefined;

    const tick = window.setInterval(() => setNow(new Date()), 30_000);

    return () => window.clearInterval(tick);
  }, [asleep]);

  useEffect(() => {
    if (!asleep) return undefined;

    const onWake = () => wake();

    window.addEventListener("keydown", onWake, { once: true });
    window.addEventListener("pointerdown", onWake, { once: true });

    return () => {
      window.removeEventListener("keydown", onWake);
      window.removeEventListener("pointerdown", onWake);
    };
  }, [asleep, wake]);

  if (!asleep) return null;

  const clock = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <div
      aria-label="Machine asleep. Click or press a key to wake."
      onClick={wake}
      role="button"
      style={{
        alignItems: "center",
        backdropFilter: "blur(22px)",
        background: "radial-gradient(120% 90% at 70% 30%, rgba(228,87,63,0.22) 0%, rgba(20,16,14,0.96) 62%)",
        color: "#F6EDE6",
        cursor: "pointer",
        display: "flex",
        flexDirection: "column",
        fontFamily: '"Instrument Sans", system-ui, sans-serif',
        gap: 10,
        inset: 0,
        justifyContent: "center",
        position: "fixed",
        zIndex: 2147483000,
      }}
      tabIndex={0}
    >
      <div style={{ fontSize: 76, fontVariantNumeric: "tabular-nums", fontWeight: 300, letterSpacing: "-0.03em" }}>
        {clock}
      </div>
      <div style={{ fontSize: 14, opacity: 0.66 }}>
        {label}
      </div>
    </div>
  );
};

export default RosterSleep;
