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

/** Popup header: note-folder state, opening the popup's note bookmark settings that list the folders. */
export function NoteFolderStatus({ messages, onOpen }: { messages: AppMessages; onOpen: () => void }) {
  const index = useNoteIndex();
  // Opening the popup re-reads the folders, so notes edited since the last refresh show up.
  useEffect(() => { void refreshNoteFolders().catch(() => undefined); }, []);
  const folders = index?.folders ?? [];
  const state = !folders.length && !index?.app ? "none" : folders.some(folder => folder.access !== "granted") ? "attention" : "ready";
  const label = state === "none" ? messages.notes.statusNone
    : state === "attention" ? messages.notes.statusAttention : messages.notes.statusReady(index?.videoIds.length ?? 0);
  return <button type="button" className="youtube-popup__notes" data-state={state} title={messages.notes.manage} onClick={onOpen}>
    <span role="status">{label}</span>
  </button>;
}
