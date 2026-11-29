import type { AppMessages } from "@/i18n/messages";
import type { YoutubeFeaturePreferences } from "./preferences";
import { FeatureCheckbox } from "./settings-controls";

export function YoutubeCleanSettings({ messages, preferences, saving, onChange }: {
  messages: AppMessages;
  preferences: YoutubeFeaturePreferences;
  saving: boolean;
  onChange: (patch: Partial<YoutubeFeaturePreferences>) => Promise<void>;
}) {
  return (
    <div className="plugin-renderer__menu-section">
      <p className="plugin-renderer__menu-title">{messages.youtube.clean.optionsTitle}</p>
      {!preferences.cleanEnabled ? (
        <p className="plugin-renderer__menu-description">{messages.youtube.clean.enableHint}</p>
      ) : null}
      <div className="plugin-renderer__menu-list">
        {([
          ["cleanHideShorts", messages.youtube.clean.hideShorts],
          ["cleanHideComments", messages.youtube.clean.hideComments],
          ["cleanHideHomeFeed", messages.youtube.clean.hideHomeFeed],
          ["cleanHideRelated", messages.youtube.clean.hideRelated],
        ] as const).map(([key, label]) => (
          <div className="plugin-renderer__menu-option-row" key={key}>
            <span className="plugin-renderer__menu-item-label">{label}</span>
            <FeatureCheckbox
              checked={preferences[key]}
              disabled={saving}
              label={label}
              stateOn={messages.youtube.stateOn}
              stateOff={messages.youtube.stateOff}
              onChange={(checked) => void onChange({ [key]: checked })}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
