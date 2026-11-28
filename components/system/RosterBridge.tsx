import { useEffect, useRef } from "react";
import { useFileSystemActions } from "contexts/fileSystem";
import { useProcessesActions } from "contexts/process";
import { rosterAgentId } from "utils/rosterProfile";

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

const harnessBase = (): string => {
  if (typeof window === "undefined") return DEFAULT_HARNESS;

  return new URLSearchParams(window.location.search).get("harness") ?? DEFAULT_HARNESS;
};

const RosterBridge = () => {
  const { open } = useProcessesActions();
  const { readFile, writeFile, exists } = useFileSystemActions();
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

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [open]);

  return null;
};

export default RosterBridge;
