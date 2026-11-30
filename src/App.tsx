import { useEffect, useRef, useState } from "react";
import { Bookmark, BookmarkCheck, BrushCleaning, Camera, Coffee, Download, ExternalLink, FileText, ListChecks, Settings2, TvMinimalPlay } from "lucide-react";
import { getMessages } from "@/i18n/messages";
import { ExtensionSettings } from "./extension-settings";
import { SettingsPopover } from "@/components/settings-popover";
import { NoteFolderStatus } from "@/components/note-folder-status";
import { OverlayScrollArea } from "@/components/overlay-scroll-area";
import { IRUDA_COFFEE_URL, IRUDA_WEBSITE_URL } from "@/lib/support-links";
import {
  getDefaultYoutubeFeaturePreferences,
  loadYoutubeFeaturePreferences,
  saveYoutubeFeaturePreferences,
  subscribeYoutubeFeaturePreferences,
  type YoutubeFeaturePreferences,
} from "@/plugins/youtube/preferences";
import { subscribeExtensionOptions, type ExtensionOptions } from "@/theme/preferences";
import { applyThemeMode } from "@/theme/runtime";
import "./popup.css";
import { openYoutubeUrlSelector } from "@/plugins/youtube/url-selector";
import { YoutubeRegistrationSettings } from "@/plugins/youtube/registration-settings";
import { YoutubeCleanSettings } from "@/plugins/youtube/clean-settings";

const features = [
  { key: "registrationEnabled", copy: "registration", icon: BookmarkCheck, settings: "registration" },
  { key: "transcriptEnabled", copy: "transcript", icon: FileText, settings: null },
  { key: "screenshotEnabled", copy: "screenshot", icon: Camera, settings: null },
  { key: "shortsToWatchEnabled", copy: "shortsToWatch", icon: TvMinimalPlay, settings: null },
  { key: "cleanEnabled", copy: "clean", icon: BrushCleaning, settings: "clean" },
] as const;
type PopupSettings = NonNullable<typeof features[number]["settings"]> | "shell";

export default function App({ initialOptions }: { initialOptions: ExtensionOptions }) {
  const [options, setOptions] = useState(initialOptions);
  const [preferences, setPreferences] = useState<YoutubeFeaturePreferences>(getDefaultYoutubeFeaturePreferences);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const pending = useRef(false);
  const [selectorOpening, setSelectorOpening] = useState(false);
  const [selectorFeedback, setSelectorFeedback] = useState<"opened" | "failed" | null>(null);
  const [settingsOpen, setSettingsOpen] = useState<PopupSettings | null>(null);
  const settingsTriggers = useRef<Partial<Record<PopupSettings, HTMLButtonElement | null>>>({});
  const returnFocus = useRef<HTMLButtonElement | null>(null);
  const messages = getMessages(options.lang);
  const settingsTitle = settingsOpen === "shell" ? messages.common.extensionSettings
    : settingsOpen === "clean" ? messages.popup.cleanSettings : messages.youtube.registration.title;
  function closeSettings(restoreFocus: boolean) {
    returnFocus.current = restoreFocus && settingsOpen ? settingsTriggers.current[settingsOpen] ?? null : null;
    setSettingsOpen(null);
  }

  useEffect(() => {
    if (!settingsOpen && !saving && !loading && returnFocus.current) {
      returnFocus.current.focus({ preventScroll: true });
      returnFocus.current = null;
    }
  }, [settingsOpen, saving, loading]);

  useEffect(() => {
    document.documentElement.lang = options.lang;
    applyThemeMode(options.themeMode);
  }, [options]);
  useEffect(() => subscribeExtensionOptions(setOptions), []);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    void loadYoutubeFeaturePreferences()
      .then((next) => { if (active) setPreferences(next); })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => { if (active) setLoading(false); });
    const unsubscribe = subscribeYoutubeFeaturePreferences((next) => {
      if (active) setPreferences(next);
    });
    return () => { active = false; unsubscribe(); };
  }, [attempt]);

  async function updatePreferences(patch: Partial<YoutubeFeaturePreferences>) {
    if (pending.current || loading || loadError) return;
    pending.current = true;
    setSaving(true);
    setSaveError(false);
    try {
      // Reflect only accepted writes; a failed save must not look enabled.
      setPreferences(await saveYoutubeFeaturePreferences(patch));
    } catch {
      setSaveError(true);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return (
    <main className="youtube-popup" data-testid="youtube-popup">
      <div className="youtube-popup__base">
        <header className="youtube-popup__header">
          <h1>{messages.common.brandName}</h1>
          <NoteFolderStatus messages={messages} onOpen={() => setSettingsOpen("registration")} />
          <button ref={element => { settingsTriggers.current.shell = element; }} type="button" className="youtube-popup__settings"
            aria-haspopup="dialog" aria-expanded={settingsOpen === "shell"} aria-controls="youtube-shell-settings"
            aria-label={messages.common.extensionSettings} title={messages.common.extensionSettings}
            onClick={() => setSettingsOpen(current => current === "shell" ? null : "shell")}>
            <Settings2 aria-hidden="true" size={18} />
          </button>
        </header>
        <div className="youtube-popup__selection">
          <button type="button" disabled={selectorOpening} aria-busy={selectorOpening}
            onClick={async () => {
              setSelectorOpening(true);
              setSelectorFeedback(null);
              try {
                setSelectorFeedback(await openYoutubeUrlSelector() ? "opened" : "failed");
              } catch {
                setSelectorFeedback("failed");
              } finally {
                setSelectorOpening(false);
              }
            }}>
            <ListChecks aria-hidden="true" size={18} />
            {messages.popup.selectVideos}
          </button>
          <p role="status">{selectorFeedback === "opened" ? messages.popup.selectorOpened
            : selectorFeedback === "failed" ? messages.popup.selectorFailed : messages.popup.selectorDescription}</p>
        </div>
        <OverlayScrollArea className="youtube-popup__features-scroll" viewportAriaLabel={messages.youtube.title}>
        <fieldset className="youtube-popup__features" aria-label={messages.youtube.title}
          disabled={loading || saving || loadError} aria-busy={loading || saving}>
          {features.map(({ key, copy, icon: Icon, settings }) => (
            <div key={key} className="youtube-popup__feature" data-feature={key}>
              <Icon className="youtube-popup__icon" aria-hidden="true" size={18} />
              <label className="youtube-popup__copy" htmlFor={`popup-${key}`}>
                <span className="youtube-popup__title">{messages.youtube[copy].title}</span>
                <span className="youtube-popup__description" id={`${key}-description`}>{messages.youtube[copy].description}</span>
              </label>
              {settings ? (
                <button ref={(element) => { settingsTriggers.current[settings] = element; }}
                  type="button" className="plugin-renderer__icon-button"
                  aria-label={settings === "clean" ? messages.popup.cleanSettings : messages.popup.registrationSettings}
                  title={settings === "clean" ? messages.popup.cleanSettings : messages.popup.registrationSettings}
                  aria-haspopup="dialog" aria-expanded={settingsOpen === settings} aria-controls={`youtube-${settings}-settings`}
                  onClick={() => setSettingsOpen(current => current === settings ? null : settings)}>
                  <Settings2 aria-hidden="true" />
                </button>
              ) : null}
              <span className="youtube-popup__toggle">
                <input id={`popup-${key}`} type="checkbox" role="switch" checked={preferences[key]}
                  aria-label={messages.youtube[copy].title} aria-describedby={`${key}-description`}
                  onChange={(event) => void updatePreferences({ [key]: event.currentTarget.checked })} />
                <span className="youtube-popup__track" aria-hidden="true" />
                <span className="youtube-popup__state" aria-hidden="true">
                  {preferences[key] ? messages.youtube.stateOn : messages.youtube.stateOff}
                </span>
              </span>
            </div>
          ))}
        </fieldset>
        </OverlayScrollArea>
      <footer className="youtube-popup__footer">
        {loadError && !settingsOpen ? (
          <div role="alert">
            <p>{messages.popup.loadError}</p>
            <button type="button" onClick={() => setAttempt(value => value + 1)}>{messages.popup.retry}</button>
          </div>
        ) : saveError && !settingsOpen ? <p role="alert">{messages.youtube.saveError}</p> : (loading || saving) && !settingsOpen ? (
          <p role="status">{loading ? messages.youtube.loading : messages.popup.saving}</p>
        ) : null}
        <div className="youtube-popup__footer-links">
          <a className="youtube-popup__footer-link youtube-popup__support" href={IRUDA_COFFEE_URL} target="_blank" rel="noopener noreferrer"
            title={messages.popup.supportDescription}>
            <Coffee aria-hidden="true" size={16} />
            <span>{messages.popup.supportTitle}</span>
            <ExternalLink aria-hidden="true" size={12} />
          </a>
          <a className="youtube-popup__footer-link" href={IRUDA_WEBSITE_URL} target="_blank" rel="noopener noreferrer">
            <Download aria-hidden="true" size={16} />
            <span>{messages.popup.desktopDownload}</span>
            <ExternalLink aria-hidden="true" size={12} />
          </a>
        </div>
      </footer>
      </div>
      {settingsOpen ? (
        <SettingsPopover key={settingsOpen} id={`youtube-${settingsOpen}-settings`} title={settingsTitle}
          subtitle={settingsOpen === "registration" ? messages.popup.registrationSubtitle : undefined}
          icon={settingsOpen === "registration" ? <Bookmark aria-hidden="true" /> : undefined}
          anchor={settingsTriggers.current[settingsOpen]!} onClose={closeSettings}>
          {settingsOpen === "shell" ? <ExtensionSettings initialOptions={options} /> : (
            <>
              <div className="youtube-popup__settings-body" aria-busy={loading || saving}>
                {settingsOpen === "clean" ? (
                  <YoutubeCleanSettings messages={messages} preferences={preferences}
                    saving={loading || saving || loadError} onChange={updatePreferences} />
                ) : (
                  <YoutubeRegistrationSettings messages={messages} preferences={preferences}
                    saving={loading || saving || loadError} onChange={updatePreferences} />
                )}
              </div>
              {loadError || saveError || loading || saving ? <div className="youtube-popup__footer">
                {loadError ? <div role="alert">
                  <p>{messages.popup.loadError}</p>
                  <button type="button" onClick={() => setAttempt(value => value + 1)}>{messages.popup.retry}</button>
                </div> : saveError ? <p role="alert">{messages.youtube.saveError}</p>
                  : <p role="status">{loading ? messages.youtube.loading : messages.popup.saving}</p>}
              </div> : null}
            </>
          )}
        </SettingsPopover>
      ) : null}
    </main>
  );
}
