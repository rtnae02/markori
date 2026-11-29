import { useEffect, useState } from "react";
import type { AppMessages } from "@/i18n/messages";
import { readNoteIndex, refreshNoteFolders, subscribeNoteIndex, type NoteIndex } from "@/lib/note-folders";

/** The published note index; it updates whenever a page or the service worker re-reads the folders. */
export function useNoteIndex() {
  const [index, setIndex] = useState<NoteIndex | null>(null);
  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeNoteIndex(next => { if (active) setIndex(next); });
    void readNoteIndex().then(next => { if (active) setIndex(current => current ?? next); });
    return () => { active = false; unsubscribe(); };
  }, []);
  return index;
}

/** Popup header: note-folder state, linking to the page that connects and manages folders. */
export function NoteFolderStatus({ messages }: { messages: AppMessages }) {
  const index = useNoteIndex();
  // Opening the popup re-reads the folders, so notes edited since the last refresh show up.
  useEffect(() => { void refreshNoteFolders().catch(() => undefined); }, []);
  const folders = index?.folders ?? [];
  const state = !folders.length && !index?.app ? "none" : folders.some(folder => folder.access !== "granted") ? "attention" : "ready";
  const label = state === "none" ? messages.notes.statusNone
    : state === "attention" ? messages.notes.statusAttention : messages.notes.statusReady(index?.videoIds.length ?? 0);
  return <a className="youtube-popup__notes" data-state={state} href="note-folders.html" target="_blank" rel="noopener"
    title={messages.notes.manage}>
    <span role="status">{label}</span>
  </a>;
}
