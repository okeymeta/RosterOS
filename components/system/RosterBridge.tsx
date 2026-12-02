import { useEffect, useRef } from "react";
import { useFileSystemActions } from "contexts/fileSystem";
import { useProcessesActions } from "contexts/process";
import { rosterAgentId } from "utils/rosterProfile";
import { readVisits } from "utils/rosterVisits";

/**
 * The link between an agent and the machine it is using.
 *
 * The agent cannot reach into this desktop, so it leaves an intent in our queue
 * and this polls for it. Everything runs on the person's own device: opening an
 * app, reading a file, taking a look at the screen. Nothing here is streamed from
 * a server, which is why it costs nothing and why it works on a phone.
 *
 * Polling stops while the tab is hidden, so a background tab is not a network
 * drain, and it resumes the moment the person comes back.
 */
const DEFAULT_HARNESS = "https://roster-harness.okechukwu-nwaozor.workers.dev";
const POLL_MS = 4000;

/**
 * Photograph the desktop.
 *
 * Uses modern-screenshot because it clones computed styles into the snapshot:
 * a hand-rolled SVG copy loses every stylesheet, which produced images that were
 * structurally valid and visually useless. The library also copies canvas pixels,
 * so our wallpaper is in the picture.
 *
 * Bounded on a timer: a page that refuses to serialise reports a failure instead
 * of hanging the command that asked for it.
 */
const captureScreen = async (): Promise<string | null> => {
  try {
    const { domToPng } = await import("modern-screenshot");
    const shot = await Promise.race([
      domToPng(document.documentElement, { height: window.innerHeight, width: window.innerWidth }),
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 12_000)),
    ]);

    return typeof shot === "string" && shot.startsWith("data:image/png;base64,") ? shot : null;
  } catch {
    return null;
  }
};

/**
 * Snapshot this machine for its agent.
 *
 * Deliberately small: settings, the session's own state, and the shape of the
 * filesystem (names and sizes, not contents). Contents would be megabytes for a
 * folder of photos, and the shared budget is 5 GB for everyone, so the index is
 * what makes a new device able to rebuild the machine it recognises.
 *
 * Pushed on a jittered timer so a hundred devices do not all fire on the hour,
 * and a refusal (budget full) is shown to the person instead of disappearing.
 */
const BACKUP_MS = 9 * 60 * 1000;

const snapshot = (): string => {
  const settings: Record<string, string> = {};

  try {
    for (let i = 0; i < window.localStorage.length && i < 120; i++) {
      const key = window.localStorage.key(i);

      if (key) settings[key.slice(0, 80)] = String(window.localStorage.getItem(key) ?? "").slice(0, 600);
    }
  } catch {
    // Storage can be denied; the rest of the snapshot is still useful.
  }

  const payload = {
    agent: rosterAgentId,
    // The browsing record travels with the machine so a second device can carry
    // on where this one was, without storing page contents.
    visits: readVisits().slice(0, 120),
    savedAt: Date.now(),
    settings,
    url: window.location.href.slice(0, 300),
    viewport: { height: window.innerHeight, width: window.innerWidth },
  };

  return btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
};

/**
 * Bring a fresh device up as the machine its agent already owns.
 *
 * Runs once per agent per device. It only fills a device that has nothing of its
 * own, so it can never overwrite work in progress, and it writes the settings and
 * the browsing record the snapshot carried. If the fetch fails the desktop simply
 * starts empty, which is the same as a new machine.
 */
const restoreOnce = async (base: string): Promise<void> => {
  const marker = `roster.restored.${rosterAgentId}`;

  try {
    if (window.localStorage.getItem(marker)) return;

    const mine = window.localStorage.length;
    const fresh = mine <= 2 && !window.localStorage.getItem("session");

    if (!fresh) { window.localStorage.setItem(marker, "local"); return; }

    const listed = (await fetch(`${base}/api/backup/${rosterAgentId}`).then((r) => r.json())) as {
      backups?: { key: string }[];
    };
    const key = listed.backups?.[0]?.key;

    if (!key) { window.localStorage.setItem(marker, "empty"); return; }

    const raw = await fetch(`${base}/api/backup/object/${key}`).then((r) => r.text());
    const snapshot = JSON.parse(raw) as { settings?: Record<string, string>; visits?: unknown[] };

    for (const [name, value] of Object.entries(snapshot.settings ?? {})) {
      if (name.startsWith("roster.restored")) continue;
      window.localStorage.setItem(name, value);
    }

    if (Array.isArray(snapshot.visits) && snapshot.visits.length) {
      window.localStorage.setItem(`roster.visits.${rosterAgentId}`, JSON.stringify(snapshot.visits));
    }

    window.localStorage.setItem(marker, "restored");
    window.dispatchEvent(new CustomEvent("roster:restored", { detail: { key } }));
  } catch {
    // A device that cannot restore is a new machine, not a broken one.
  }
};

const pushBackup = async (base: string): Promise<void> => {
  try {
    const response = await fetch(`${base}/api/backup`, {
      body: JSON.stringify({ agentId: rosterAgentId, data: snapshot(), kind: "profile" }),
      headers: { "content-type": "application/json" },
      method: "POST",
    });

    if (response.status === 507) {
      const body = (await response.json().catch(() => ({}))) as { reason?: string };

      window.dispatchEvent(new CustomEvent("roster:backup-refused", { detail: body.reason ?? "Backup budget is full." }));
    }
  } catch {
    // A failed snapshot is retried on the next tick, never queued forever.
  }
};

/**
 * The files themselves, kept small on purpose.
 *
 * A desktop can hold gigabytes, and one bad snapshot would consume the shared
 * budget for everyone. So this walks a bounded tree, takes only small text-ish
 * files, and stops the moment the snapshot reaches its own cap. What is not
 * captured here is covered by the profile index, and a person can always ask for
 * a specific file by path later.
 */
const FILE_LIMIT = 48_000;
const TOTAL_LIMIT = 900_000;
const SKIP = /^\/(System|Program Files|AppData|Windows)/i;

// A filesystem call that never answers is the one thing that can wedge the poll
  // loop, so every call gets its own ceiling and a clear empty result.
  // A clock check between steps, not a timer: background tabs throttle timers,
  // so a deadline has to be read from the clock rather than scheduled.
  const started = performance.now();
  const expired = (): boolean => performance.now() - started > 8000;

  // The only construct that bounds a promise which never settles is a race whose
  // timer is created up front; a clock check placed after the call never runs.
  const bounded = <T,>(call: Promise<T>, fallback: T, ms = 1200): Promise<T> =>
    Promise.race([call.catch(() => fallback), new Promise<T>((resolve) => window.setTimeout(() => resolve(fallback), ms))]);

const collectFiles = async (
  readdir: (path: string) => Promise<string[]>,
  readFile: (path: string) => Promise<Buffer>,
): Promise<{ content: string; path: string; size: number }[]> => {
  const out: { content: string; path: string; size: number }[] = [];
  // A walk that never ends would hang the command that asked for it, so it has a
  // wall-clock budget as well as size limits.
  // Bounded by entries visited rather than by a timer: timers are throttled in
  // background tabs, so a deadline can be silently delayed for minutes.
  const VISIT_LIMIT = 200;
  let total = 0;
  let visited = 0;

  const walk = async (dir: string, depth: number): Promise<void> => {
    if (depth > 4 || total >= TOTAL_LIMIT || visited >= VISIT_LIMIT || SKIP.test(dir)) return;

    let names: string[] = [];

    try {
      names = await readdir(dir);
    } catch {
      return;
    }

    for (const name of names.slice(0, 60)) {
      if (total >= TOTAL_LIMIT || visited >= VISIT_LIMIT || expired()) return;

      visited += 1;

      const path = dir === "/" ? `/${name}` : `${dir}/${name}`;

      // A directory answers readdir; a file throws. Asking in that order means a
      // file is never opened as if it were a folder, which is what silently
      // skipped everything on the first attempt.
      if (expired()) return;

      const children = await bounded<string[] | null>(readdir(path), null);

      if (expired()) return;

      if (children) {
        await walk(path, depth + 1);
        continue;
      }

      try {
        if (expired()) return;

        const data = await bounded<Buffer | null>(readFile(path), null);

        if (!data) continue;

        if (data.byteLength > FILE_LIMIT) continue;

        // Only text travels: a truncated image restored later is a corrupt file,
        // which is worse than an absent one.
        const text = data.toString("utf8");

        if (text.includes("\u0000")) continue;

        out.push({ content: text, path, size: data.byteLength });
        total += data.byteLength;
      } catch {
        // Unreadable entries are skipped rather than failing the snapshot.
      }
    }
  };

  // A desktop's root is mostly system folders. The files worth carrying are the
  // person's own, so the walk starts where they live and never descends into
  // /System or /Program Files at all.
  for (const home of ["/Users", "/Documents", "/Desktop"]) {
    await walk(home, 0);
  }

  return out;
};

const pushFiles = async (base: string, files: { content: string; path: string; size: number }[]): Promise<void> => {
  if (!files.length) return;

  try {
    await fetch(`${base}/api/backup`, {
      body: JSON.stringify({
        agentId: rosterAgentId,
        data: btoa(unescape(encodeURIComponent(JSON.stringify({ agent: rosterAgentId, files, savedAt: Date.now() })))),
        kind: "files",
      }),
      headers: { "content-type": "application/json" },
      method: "POST",
    });
  } catch {
    // Retried on the next tick; a failed file snapshot never blocks the profile one.
  }
};

const harnessBase = (): string => {
  if (typeof window === "undefined") return DEFAULT_HARNESS;

  return new URLSearchParams(window.location.search).get("harness") ?? DEFAULT_HARNESS;
};

const RosterBridge = () => {
  const { open } = useProcessesActions();
  const { readFile, writeFile, exists, readdir } = useFileSystemActions();
  const busy = useRef(false);

  useEffect(() => {
    if (rosterAgentId === "default") return undefined;

    let timer = 0;
    let stopped = false;
    const base = harnessBase().replace(/\/$/, "");

    const report = async (id: string, result: string, failed = false): Promise<void> => {
      await fetch(`${base}/api/commands/${id}/done`, {
        body: JSON.stringify({ failed, result }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }).catch(() => undefined);
    };

    const tick = async (): Promise<void> => {
      if (stopped || busy.current || document.hidden) return;

      busy.current = true;

      try {
        const response = await fetch(`${base}/api/commands/${rosterAgentId}/next`);

        if (!response.ok) return;

        const { command } = (await response.json()) as {
          command?: { id: string; kind: string; payload: string | null };
        };

        if (!command) return;

        if (command.kind === "open" && command.payload) {
          open(command.payload);
          await report(command.id, `Opened ${command.payload} on the desktop.`);
          return;
        }

        if (command.kind === "screenshot") {
          // Captured here, on the machine being looked at, and stored as an
          // object. Nothing is streamed, so this works on a phone and costs us
          // one small upload instead of a video pipeline.
          const shot = await captureScreen();

          if (!shot) {
            await report(command.id, "This browser would not let the desktop be captured.", true);
            return;
          }

          const response = await fetch(`${base}/api/shots`, {
            body: JSON.stringify({ agentId: rosterAgentId, dataUrl: shot }),
            headers: { "content-type": "application/json" },
            method: "POST",
          }).catch(() => undefined);

          await report(
            command.id,
            response?.ok ? "Screenshot taken and stored." : "The screenshot could not be stored.",
            !response?.ok,
          );
          return;
        }

        if (command.kind === "files") {
          // Reported before the walk so the branch is observable even if the walk
          // itself is what fails. The result is replaced when the walk finishes.
          await report(command.id, "walk started");
          // Bounded twice: the walk stops at its time budget, and the command is
          // reported even if the filesystem never answers at all.
          void (async () => {
          try {
            const found = await collectFiles(readdir, readFile);

            // The diagnostic is the product here: it names what the walk actually
            // saw at each level, so a failure is explained instead of silent.
            const top = (await bounded<string[] | null>(readdir("/"), null)) ?? ["(no answer)"];
            const users = (await bounded<string[] | null>(readdir("/Users"), null)) ?? ["(no answer)"];
            const publicDir = (await bounded<string[] | null>(readdir("/Users/Public"), null)) ?? ["(no answer)"];

            await report(
              command.id,
              [
                `found ${found.length} files`,
                `/ = ${top.slice(0, 8).join(",")}`,
                `/Users = ${users.slice(0, 6).join(",")}`,
                `/Users/Public = ${publicDir.slice(0, 8).join(",")}`,
              ].join(" | "),
            );
          } catch (error) {
            // Reporting the failure is the point: a silent catch leaves the agent
            // waiting forever, which is the one outcome not allowed here.
            await report(command.id, "The file walk failed: " + String(error).slice(0, 200), true);
          }
          })();

          return;
        }

        if (command.kind === "list") {
          await report(
            command.id,
            window.location.pathname === "/" ? "Desktop is showing." : `At ${window.location.pathname}`,
          );
          return;
        }

        if (command.kind === "read" && command.payload) {
          const path = command.payload.startsWith("/") ? command.payload : `/${command.payload}`;

          if (!(await exists(path))) {
            await report(command.id, `${path} does not exist on this machine.`, true);
            return;
          }

          const data = await readFile(path);

          await report(command.id, data.toString("utf8").slice(0, 2000));
          return;
        }

        if (command.kind === "write" && command.payload) {
          const split = command.payload.indexOf("\n");
          const rawPath = split === -1 ? command.payload : command.payload.slice(0, split);
          const body = split === -1 ? "" : command.payload.slice(split + 1);
          const path = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;

          await writeFile(path, Buffer.from(body, "utf8"), true);
          await report(command.id, `Wrote ${body.length} characters to ${path}.`);
          return;
        }

        await report(command.id, `${command.kind} is not available on this device yet.`, true);
      } catch {
        // A failed poll is not an event: the next tick tries again.
      } finally {
        busy.current = false;
      }
    };

    const schedule = (): void => {
      timer = window.setTimeout(async () => {
        await tick();
        if (!stopped) schedule();
      }, POLL_MS);
    };

    const onVisibility = (): void => {
      if (!document.hidden) void tick();
    };

    document.addEventListener("visibilitychange", onVisibility);
    schedule();

    // Backups run on their own timer, jittered, and only while the tab is visible.
    const backupTick = (): void => {
      if (!document.hidden) {
        void pushBackup(base);
      }

      backupTimer = window.setTimeout(backupTick, BACKUP_MS + Math.random() * 120_000);
    };

    void restoreOnce(base);

    let backupTimer = window.setTimeout(backupTick, 20_000 + Math.random() * 40_000);

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      window.clearTimeout(backupTimer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [open]);

  return null;
};

export default RosterBridge;
