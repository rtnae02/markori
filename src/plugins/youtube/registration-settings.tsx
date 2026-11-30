import type { AppMessages } from "@/i18n/messages";
import { useNoteIndex } from "@/components/note-folder-status";
import { NoteSources } from "@/components/note-sources";
import type { YoutubeFeaturePreferences } from "./preferences";
import { normalizeYoutubeRegistrationOverlayMode } from "./preferences-model";

export function YoutubeRegistrationSettings({ messages, preferences, saving, onChange }: {
  messages: AppMessages;
  preferences: YoutubeFeaturePreferences;
  saving: boolean;
  onChange: (patch: Partial<YoutubeFeaturePreferences>) => Promise<void>;
}) {
  const index = useNoteIndex();
  const folders = index?.folders ?? [];
  const attention = folders.some(folder => folder.access !== "granted");
  return (
    <div className="registration-settings">
      <section className="registration-settings__row">
        <div className="plugin-renderer__menu-heading-row">
          <h3 className="plugin-renderer__menu-title">{messages.youtube.registration.notedTitle}</h3>
          <span className="plugin-renderer__status-badge">
            {messages.youtube.registration.notedCount(index?.videoIds.length ?? 0)}
          </span>
        </div>
        {attention ? <p className="plugin-renderer__menu-status" role="status">{messages.notes.statusAttention}</p> : null}
        <div className="mt-3">
          <NoteSources copy={messages.notes} inPopup enableMarks={() => onChange({ registrationEnabled: true })} />
        </div>
      </section>
      <section className="registration-settings__row">
        <label className="registration-settings__overlay-label" htmlFor="registration-overlay-mode">
          {messages.youtube.registration.overlayTitle}
        </label>
        <select id="registration-overlay-mode" className="registration-settings__select"
          value={preferences.registrationOverlayMode} disabled={saving}
          aria-describedby="registration-overlay-description"
          onChange={event => void onChange({ registrationOverlayMode: normalizeYoutubeRegistrationOverlayMode(event.currentTarget.value) })}>
          <option value="none">{messages.youtube.registration.overlayNone}</option>
          <option value="dim">{messages.youtube.registration.overlayDim}</option>
          <option value="black">{messages.youtube.registration.overlayBlack}</option>
        </select>
        <p id="registration-overlay-description" className="plugin-renderer__menu-description">
          {messages.youtube.registration.overlayDescription}
        </p>
      </section>
    </div>
  );
}
