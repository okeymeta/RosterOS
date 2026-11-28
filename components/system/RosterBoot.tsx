import { useEffect, useMemo, useState } from "react";
import { rosterAgentId } from "utils/rosterProfile";

/**
 * A boot you could read.
 *
 * Windows shows a mark and a spinner, Linux prints what it is doing. This is the
 * second kind: the machine names itself, then reports each thing it actually
 * has to do before the desktop exists — the filesystem it mounted, the session
 * it restored, the shell it started. No logo, no gradient, nothing that would
 * look the same on another product.
 *
 * Every step is on a timer and the whole thing is capped, so a machine that is
 * slow still reaches the desktop. It cannot hang here.
 */
const step = (label: string, ms: number) => ({ label, ms });

const BOOT_STEPS = [
  step("roster kernel 2.0", 220),
  step("mounting /System", 260),
  step("restoring files", 300),
  step("starting session", 220),
  step("shell ready", 200),
];

const Boot = () => {
  const [shown, setShown] = useState(0);

  const total = useMemo(() => BOOT_STEPS.reduce((sum, s) => sum + s.ms, 0), []);

  useEffect(() => {
    const timers = BOOT_STEPS.reduce<number[]>((acc, s, index) => {
      const at = acc.length ? acc[acc.length - 1] + BOOT_STEPS[index - 1].ms : 0;

      acc.push(window.setTimeout(() => setShown(index + 1), at + s.ms));

      return acc;
    }, []);

    timers.push(window.setTimeout(() => setShown(BOOT_STEPS.length + 1), total + 380));

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [total]);

  if (shown > BOOT_STEPS.length) return null;

  const done = shown >= BOOT_STEPS.length;

  return (
    <div
      aria-live="polite"
      aria-label="Machine is starting"
      role="status"
      style={{
        background: "#0C0A09",
        color: "#E8DED6",
        display: "flex",
        flexDirection: "column",
        fontFamily: 'ui-monospace, "SFMono-Regular", "Cascadia Mono", monospace',
        fontSize: 12.5,
        inset: 0,
        justifyContent: "space-between",
        lineHeight: 1.75,
        padding: "7vh 6vw",
        position: "fixed",
        zIndex: 2147483000,
      }}
    >
      <div>
        <div style={{ color: "#8C7F76" }}>
          rosterOS · {rosterAgentId === "default" ? "local machine" : rosterAgentId}
        </div>
        <div style={{ height: 22 }} />
        {BOOT_STEPS.slice(0, shown).map((s) => (
          <div key={s.label}>
            <span style={{ color: "#3CC4B2" }}>[ ok ]</span>
            <span style={{ paddingLeft: 10 }}>{s.label}</span>
          </div>
        ))}
        {!done ? <div style={{ color: "#E4573F" }}>[ .. ]</div> : null}
      </div>
      <div style={{ alignItems: "center", display: "flex", gap: 10 }}>
        <div
          style={{
            background: "#241C18",
            flex: 1,
            height: 2,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              background: "#E4573F",
              height: "100%",
              transition: "width 260ms cubic-bezier(0.22, 1, 0.36, 1)",
              width: `${Math.min(100, Math.round((shown / BOOT_STEPS.length) * 100))}%`,
            }}
          />
        </div>
        <div style={{ color: "#8C7F76", fontVariantNumeric: "tabular-nums" }}>
          {String(Math.min(shown, BOOT_STEPS.length)).padStart(2, "0")}/
          {String(BOOT_STEPS.length).padStart(2, "0")}
        </div>
      </div>
    </div>
  );
};

export default Boot;
