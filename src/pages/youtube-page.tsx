import { FolderOpen, MonitorCheck } from "lucide-react";
import { useEffect, useState } from "react";
import type { AppMessages } from "@/i18n/messages";
import { cn } from "@/lib/cn";
import {
  getDefaultYoutubeFeaturePreferences,
  loadYoutubeFeaturePreferences,
  saveYoutubeFeaturePreferences,
  subscribeYoutubeFeaturePreferences,
  type YoutubeFeaturePreferences,
  type YoutubeWatchedOverlayMode,
} from "@/plugins/youtube/preferences";

function FeatureSwitch({
  checked,
  disabled,
  label,
  onChange,
}: {
  checked: boolean;
  disabled: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={cn(
        "relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-150",
        checked
          ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary))]"
          : "border-[hsl(var(--border))] bg-[hsl(var(--muted))]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring)/0.42)]",
        "disabled:cursor-not-allowed disabled:opacity-50",
      )}
      onClick={() => onChange(!checked)}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-0.5 size-[18px] rounded-full bg-white shadow-sm transition-transform duration-150",
          checked ? "translate-x-[20px]" : "translate-x-0.5",
        )}
      />
    </button>
  );
}

function FeatureCard({
  icon,
  title,
  description,
  help,
  enabled,
  disabled,
  stateOn,
  stateOff,
  onToggle,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  help: string;
  enabled: boolean;
  disabled: boolean;
  stateOn: string;
  stateOff: string;
  onToggle: (enabled: boolean) => void;
  children?: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--surface-1))] p-4 shadow-[var(--elevation-1)]">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-[hsl(var(--state-selected))] text-[hsl(var(--primary))]">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold text-[hsl(var(--foreground))]">
                {title}
              </h2>
              <p className="mt-1 text-xs leading-5 text-[hsl(var(--muted-foreground))]">
                {description}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <FeatureSwitch
                checked={enabled}
                disabled={disabled}
                label={title}
                onChange={onToggle}
              />
              <span className="text-[11px] text-[hsl(var(--muted-foreground))]">
                {enabled ? stateOn : stateOff}
              </span>
            </div>
          </div>
          <p className="mt-3 border-t border-[hsl(var(--border))] pt-3 text-xs leading-5 text-[hsl(var(--foreground)/0.72)]">
            {help}
          </p>
          {children}
        </div>
      </div>
    </section>
  );
}

export default function YoutubePage({
  messages,
}: {
  messages: AppMessages;
}) {
  const [preferences, setPreferences] = useState<YoutubeFeaturePreferences>(
    getDefaultYoutubeFeaturePreferences,
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void loadYoutubeFeaturePreferences()
      .then((next) => {
        if (!cancelled) {
          setPreferences(next);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    const unsubscribe = subscribeYoutubeFeaturePreferences((next) => {
      if (!cancelled) {
        setPreferences(next);
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const updatePreferences = async (
    patch: Partial<YoutubeFeaturePreferences>,
  ) => {
    setSaveError(false);
    setSaving(true);
    setPreferences((current) => ({
      ...current,
      ...patch,
    }));

    try {
      const saved = await saveYoutubeFeaturePreferences(patch);
      setPreferences(saved);
    } catch {
      setSaveError(true);
      setPreferences(await loadYoutubeFeaturePreferences());
    } finally {
      setSaving(false);
    }
  };

  const setOverlayMode = (mode: YoutubeWatchedOverlayMode) => {
    void updatePreferences({
      watchedOverlayMode: mode,
    });
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-5" data-testid="youtube-page">
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-[hsl(var(--foreground))]">
          {messages.youtube.title}
        </h2>
        <p className="mt-1 text-sm leading-6 text-[hsl(var(--muted-foreground))]">
          {messages.youtube.description}
        </p>
      </div>

      {loading ? (
        <p
          className="text-sm text-[hsl(var(--muted-foreground))]"
          role="status"
        >
          {messages.youtube.loading}
        </p>
      ) : (
        <div className="space-y-3">
          <FeatureCard
            icon={<FolderOpen className="size-[18px]" />}
            title={messages.youtube.folder.title}
            description={messages.youtube.folder.description}
            help={messages.youtube.folder.help}
            enabled={preferences.folderEnabled}
            disabled={saving}
            stateOn={messages.youtube.stateOn}
            stateOff={messages.youtube.stateOff}
            onToggle={(folderEnabled) => {
              void updatePreferences({ folderEnabled });
            }}
          />

          <FeatureCard
            icon={<MonitorCheck className="size-[18px]" />}
            title={messages.youtube.watched.title}
            description={messages.youtube.watched.description}
            help={messages.youtube.watched.help}
            enabled={preferences.watchedEnabled}
            disabled={saving}
            stateOn={messages.youtube.stateOn}
            stateOff={messages.youtube.stateOff}
            onToggle={(watchedEnabled) => {
              void updatePreferences({ watchedEnabled });
            }}
          >
            <fieldset
              className="mt-3 border-t border-[hsl(var(--border))] pt-3"
              disabled={saving || !preferences.watchedEnabled}
            >
              <legend className="text-xs font-semibold text-[hsl(var(--foreground))]">
                {messages.youtube.watched.overlayTitle}
              </legend>
              <p className="mt-1 text-xs leading-5 text-[hsl(var(--muted-foreground))]">
                {messages.youtube.watched.overlayDescription}
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {([
                  ["none", messages.youtube.watched.overlayNone],
                  ["dim", messages.youtube.watched.overlayDim],
                  ["full", messages.youtube.watched.overlayFull],
                ] as const).map(([value, label]) => (
                  <label
                    key={value}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs",
                      preferences.watchedOverlayMode === value
                        ? "border-[hsl(var(--primary))] bg-[hsl(var(--state-selected))] text-[hsl(var(--foreground))]"
                        : "border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))]",
                      "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[hsl(var(--ring)/0.42)]",
                      "has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50",
                    )}
                  >
                    <input
                      type="radio"
                      name="youtube-watched-overlay"
                      value={value}
                      checked={preferences.watchedOverlayMode === value}
                      className="accent-[hsl(var(--primary))]"
                      onChange={() => setOverlayMode(value)}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </FeatureCard>
        </div>
      )}

      {saveError ? (
        <p
          className="mt-3 text-xs text-[hsl(var(--destructive,#dc2626))]"
          role="alert"
        >
          {messages.youtube.saveError}
        </p>
      ) : null}
    </div>
  );
}
