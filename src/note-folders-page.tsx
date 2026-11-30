import { useEffect, useState } from "react";
import { getMessages } from "@/i18n/messages";
import { NoteSources } from "@/components/note-sources";
import { refreshNoteFolders } from "@/lib/note-folders";
import { saveYoutubeFeaturePreferences } from "@/plugins/youtube/preferences";
import { subscribeExtensionOptions, type ExtensionOptions } from "@/theme/preferences";
import { applyThemeMode } from "@/theme/runtime";

// The popup lists the same sources but sends folder picking here: it closes when Chrome's picker takes focus.
export function NoteFoldersPage({ initialOptions }: { initialOptions: ExtensionOptions }) {
  const [options, setOptions] = useState(initialOptions);
  const copy = getMessages(options.lang).notes;
  useEffect(() => subscribeExtensionOptions(setOptions), []);
  useEffect(() => {
    document.documentElement.lang = options.lang;
    document.title = copy.title;
    applyThemeMode(options.themeMode);
  }, [options, copy]);
  useEffect(() => {
    const refresh = () => void refreshNoteFolders().catch(() => undefined);
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);

  return <main className="mx-auto max-w-2xl space-y-5 p-6">
    <header>
      <h1 className="text-2xl font-semibold">{copy.title}</h1>
      <p className="mt-2 text-sm leading-6 text-[hsl(var(--muted-foreground))]">{copy.description}</p>
    </header>
    <NoteSources copy={copy} enableMarks={() => saveYoutubeFeaturePreferences({ registrationEnabled: true })} />
  </main>;
}
