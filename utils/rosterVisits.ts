/**
 * The machine's browsing record.
 *
 * The desktop does not keep one today: the browser app holds a session stack and
 * forgets it on reload. This is the durable version, capped hard at 200 visits so
 * it can never become the biggest thing in a backup, and keyed per agent so one
 * agent's history cannot appear in another's.
 *
 * Small on purpose: a URL, a title, a timestamp. Enough for a second device to
 * continue where the first one was, and for the agent to answer "what was I
 * reading yesterday" without storing page contents.
 */
import { rosterAgentId } from "utils/rosterProfile";

const KEY = `roster.visits.${rosterAgentId}`;
const CAP = 200;

export type Visit = { at: number; title: string; url: string };

export const readVisits = (): Visit[] => {
  try {
    const raw = window.localStorage.getItem(KEY);

    return raw ? (JSON.parse(raw) as Visit[]) : [];
  } catch {
    return [];
  }
};

export const recordVisit = (url: string, title = ""): void => {
  if (!url || url.startsWith("about:") || url.startsWith("data:")) return;

  try {
    const visits = readVisits().filter((visit) => visit.url !== url);

    visits.unshift({ at: Date.now(), title: title.slice(0, 120), url: url.slice(0, 300) });
    window.localStorage.setItem(KEY, JSON.stringify(visits.slice(0, CAP)));
  } catch {
    // A denied storage write must not take the page down with it.
  }
};
