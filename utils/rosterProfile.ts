/**
 * Every agent runs its own machine.
 *
 * The files and the desktop are keyed by the agent id the app passes in, so two
 * agents on one device share nothing: no file, no folder, no wallpaper, no
 * history. Without an id the machine is "default", which is what the OS opens
 * when it is visited on its own.
 */
const readAgentId = (): string => {
  if (typeof window === "undefined") return "default";

  const fromUrl = new URLSearchParams(window.location.search).get("agent");

  let stored: string | null = null;

  try {
    stored = window.localStorage.getItem("roster.agent");
  } catch {
    stored = null;
  }

  const raw = (fromUrl ?? stored ?? "default").trim();

  // The id becomes a database name, so keep it filesystem-safe.
  return raw.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 64) || "default";
};

export const rosterAgentId = readAgentId();

export const rosterProfileSuffix =
  rosterAgentId === "default" ? "" : `-${rosterAgentId}`;
