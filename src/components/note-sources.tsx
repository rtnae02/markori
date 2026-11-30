import { useState } from "react";
import { FolderOpen, FolderPlus, MonitorPlay } from "lucide-react";
import type { AppMessages } from "@/i18n/messages";
import { Button } from "@/components/ui/button";
import { useNoteIndex } from "@/components/note-folder-status";
import { allowNoteFolders, openNoteFoldersTab, pickNoteFolder, refreshNoteFolders, removeNoteFolder } from "@/lib/note-folders";
import { connectApp, disconnectApp } from "@/lib/youtube-note-app";

/**
 * Connected note folders and the 유튜브_노트 app, shown in the popup and on `note-folders.html`.
 * `inPopup`: Chrome closes the popup when its folder picker or folder access prompt takes focus, so those two
 * open the tab instead; listing, disconnecting and the app connection stay here.
 */
export function NoteSources({ copy, inPopup = false, enableMarks }: {
  copy: AppMessages["notes"];
  inPopup?: boolean;
  enableMarks: () => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const index = useNoteIndex();

  async function run(work: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      setError(cause instanceof Error && cause.message === "folder_picker_unavailable" ? copy.unsupported : copy.failed);
    } finally {
      setBusy(false);
    }
  }
  const folders = index?.folders ?? [], app = index?.app;
  return <div className="space-y-3" aria-busy={busy}>
    <div className="flex flex-wrap items-center gap-2">
      <Button size={inPopup ? "sm" : "md"} disabled={busy} onClick={() => inPopup ? openNoteFoldersTab() : void run(async () => {
        await pickNoteFolder();
        // Connecting a folder is the request to see its marks.
        await enableMarks();
      })}>
        <FolderPlus aria-hidden="true" size={16} className="mr-2" />{copy.add}
      </Button>
      {folders.some(folder => folder.access === "prompt") ? (
        <Button variant="outline" size={inPopup ? "sm" : "md"} disabled={busy}
          onClick={() => inPopup ? openNoteFoldersTab() : void run(allowNoteFolders)}>{copy.allow}</Button>
      ) : null}
      {busy ? <span role="status" className="text-sm text-[hsl(var(--muted-foreground))]">{copy.adding}</span> : null}
    </div>
    <p className="text-xs leading-5 text-[hsl(var(--muted-foreground))]">{copy.allowHint}</p>
    {error ? <p role="alert" className="rounded-[8px] border border-[hsl(var(--destructive)/0.35)] bg-[hsl(var(--destructive)/0.08)] p-3 text-sm text-[hsl(var(--status-error-foreground))]">{error}</p> : null}
    {folders.length ? (
      <ul className="divide-y divide-[hsl(var(--border))] rounded-[8px] border border-[hsl(var(--border))]">
        {folders.map(folder => (
          <li key={folder.id} className="flex items-center gap-3 px-3 py-2" data-note-folder={folder.name}>
            <FolderOpen aria-hidden="true" size={18} className="shrink-0 text-[hsl(var(--muted-foreground))]" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{folder.name}</p>
              <p className="text-xs text-[hsl(var(--muted-foreground))]">{copy.counts(folder.videos, folder.notes)}</p>
              {folder.access !== "granted" ? <p className="text-xs text-[hsl(var(--status-error-foreground))]">
                {folder.access === "prompt" ? copy.needsAccess : folder.access === "missing" ? copy.missing : copy.unreadable}
              </p> : null}
            </div>
            <Button variant="ghost" size="sm" disabled={busy} aria-label={`${copy.remove}: ${folder.name}`}
              onClick={() => void run(() => removeNoteFolder(folder.id))}>{copy.remove}</Button>
          </li>
        ))}
      </ul>
    ) : <p className="text-sm text-[hsl(var(--muted-foreground))]">{copy.empty}</p>}
    <section className="flex items-center gap-3 rounded-[8px] border border-[hsl(var(--border))] px-3 py-2" data-note-app={app ? "connected" : "none"}>
      <MonitorPlay aria-hidden="true" size={18} className="shrink-0 text-[hsl(var(--muted-foreground))]" />
      <div className="min-w-0 flex-1">
        <h2 className="text-sm font-medium">{copy.app}</h2>
        <p className={`text-xs ${app && !app.found ? "text-[hsl(var(--status-error-foreground))]" : "text-[hsl(var(--muted-foreground))]"}`}>
          {!app ? copy.appDescription : app.found ? copy.appVideos(app.videos) : copy.appNotFound}
        </p>
      </div>
      {app ? (
        <Button variant="ghost" size="sm" disabled={busy} aria-label={`${copy.remove}: ${copy.app}`}
          onClick={() => void run(async () => { await disconnectApp(); await refreshNoteFolders(); })}>{copy.remove}</Button>
      ) : (
        <Button variant="outline" size="sm" disabled={busy} onClick={() => {
          // Ask first: Chrome shows the permission prompt only inside the click. If the prompt closes the popup,
          // the grant still holds and the next popup refresh asks the app for its videos.
          const granted = connectApp();
          void run(async () => {
            await enableMarks();
            if (await granted) await refreshNoteFolders();
          });
        }}>{copy.appConnect}</Button>
      )}
    </section>
  </div>;
}
