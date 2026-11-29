import {
  BookmarkPlus,
  BrushCleaning,
  Camera,
  FileText,
  Info,
  Settings2,
  TvMinimalPlay,
  X,
} from "lucide-react";
import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { AppMessages } from "@/i18n/messages";
import {
  getDefaultYoutubeFeaturePreferences,
  loadYoutubeFeaturePreferences,
  saveYoutubeFeaturePreferences,
  subscribeYoutubeFeaturePreferences,
  type YoutubeFeaturePreferences,
} from "@/plugins/youtube/preferences";
import { FeatureCheckbox } from "@/plugins/youtube/settings-controls";
import { YoutubeRegistrationSettings } from "@/plugins/youtube/registration-settings";
import { YoutubeCleanSettings } from "@/plugins/youtube/clean-settings";
import "./youtube-page.css";

function useDismissablePopover(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !ref.current?.contains(event.target)) {
        close();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [close, open]);

  return ref;
}

type PluginPopoverPlacement = "bottom-end" | "top-end";

function usePluginPopoverPosition(
  open: boolean,
  triggerRef: RefObject<HTMLElement | null>,
  popoverRef: RefObject<HTMLElement | null>,
) {
  const [placement, setPlacement] =
    useState<PluginPopoverPlacement>("bottom-end");
  const [floatingStyle, setFloatingStyle] = useState<CSSProperties>({
    visibility: "hidden",
  });

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    const popover = popoverRef.current;
    if (!trigger || !popover) return;

    const mainPanel = trigger.closest<HTMLElement>(".main-panel");
    const boundary = mainPanel?.getBoundingClientRect();
    const boundaryLeft = boundary?.left ?? 0;
    const boundaryRight = boundary?.right ?? window.innerWidth;
    const boundaryTop = boundary?.top ?? 0;
    const boundaryBottom = boundary?.bottom ?? window.innerHeight;
    const triggerRect = trigger.getBoundingClientRect();
    const boundaryPadding = 8;
    const gap = 8;
    const width = Math.min(
      320,
      Math.max(0, boundaryRight - boundaryLeft - boundaryPadding * 2),
    );
    const left = Math.min(
      Math.max(boundaryLeft + boundaryPadding, triggerRect.right - width),
      boundaryRight - boundaryPadding - width,
    );
    const popoverStyle = window.getComputedStyle(popover);
    const borderHeight =
      Number.parseFloat(popoverStyle.borderTopWidth)
      + Number.parseFloat(popoverStyle.borderBottomWidth);
    const naturalHeight = Math.min(
      popover.scrollHeight + borderHeight,
      460,
    );
    const availableAbove = Math.max(
      0,
      triggerRect.top - boundaryTop - gap - boundaryPadding,
    );
    const availableBelow = Math.max(
      0,
      boundaryBottom - triggerRect.bottom - gap - boundaryPadding,
    );
    const opensAbove =
      naturalHeight > availableBelow && availableAbove > availableBelow;
    const maxHeight = Math.min(
      naturalHeight,
      opensAbove ? availableAbove : availableBelow,
    );
    const top = opensAbove
      ? triggerRect.top - gap - maxHeight
      : triggerRect.bottom + gap;

    setPlacement(opensAbove ? "top-end" : "bottom-end");
    setFloatingStyle({
      left,
      top,
      width,
      maxHeight,
      visibility: "visible",
    });
  }, [popoverRef, triggerRef]);

  useLayoutEffect(() => {
    if (!open) {
      setFloatingStyle({ visibility: "hidden" });
      return;
    }

    updatePosition();
    const popover = popoverRef.current;
    const resizeObserver = typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(updatePosition);
    if (popover) resizeObserver?.observe(popover);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, popoverRef, updatePosition]);

  return { floatingStyle, placement };
}

function InfoPopover({
  id,
  title,
  help,
  helpLabel,
  closeLabel,
}: {
  id: string;
  title: string;
  help: string;
  helpLabel: string;
  closeLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const ref = useDismissablePopover(open, close);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const { floatingStyle, placement } = usePluginPopoverPosition(
    open,
    triggerRef,
    popoverRef,
  );
  const titleId = `${id}-title`;

  return (
    <div ref={ref} className="plugin-renderer__info-wrap">
      <button
        ref={triggerRef}
        type="button"
        className="plugin-renderer__info"
        aria-label={helpLabel}
        aria-controls={id}
        aria-expanded={open}
        title={helpLabel}
        onClick={() => setOpen((current) => !current)}
      >
        <Info />
      </button>
      {open ? (
        <div
          ref={popoverRef}
          id={id}
          className="plugin-renderer__info-popover"
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          data-floating-placement={placement}
          style={floatingStyle}
        >
          <div className="plugin-renderer__info-popover-header">
            <strong id={titleId} className="plugin-renderer__info-popover-title">
              {title}
            </strong>
            <button
              type="button"
              className="plugin-renderer__info-close"
              aria-label={closeLabel}
              onClick={close}
            >
              <X />
            </button>
          </div>
          <p className="plugin-renderer__info-popover-body">{help}</p>
        </div>
      ) : null}
    </div>
  );
}

function SettingsPopover({
  label,
  disabled,
  initialOpen = false,
  children,
}: {
  label: string;
  disabled: boolean;
  initialOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(initialOpen);
  const close = () => setOpen(false);
  const ref = useDismissablePopover(open, close);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const { floatingStyle, placement } = usePluginPopoverPosition(
    open,
    triggerRef,
    popoverRef,
  );

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  return (
    <div ref={ref} className="plugin-renderer__settings-wrap">
      <button
        ref={triggerRef}
        type="button"
        className="plugin-renderer__icon-button"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
      >
        <Settings2 />
      </button>
      {open ? (
        <div
          ref={popoverRef}
          className="plugin-renderer__menu"
          role="dialog"
          aria-label={label}
          data-floating-placement={placement}
          style={floatingStyle}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

function PluginRow({
  id,
  icon,
  title,
  description,
  help,
  helpLabel,
  closeLabel,
  controls,
  feedback,
  testId,
}: {
  id: string;
  icon: ReactNode;
  title: string;
  description: string;
  help: string;
  helpLabel: string;
  closeLabel: string;
  controls: ReactNode;
  feedback?: string | null;
  testId?: string;
}) {
  return (
    <section className="plugin-renderer__card" data-testid={testId}>
      <div className="plugin-renderer__main">
        <div className="plugin-renderer__title-row">
          <span className="plugin-renderer__icon" aria-hidden="true">
            {icon}
          </span>
          <h2 className="plugin-renderer__title">{title}</h2>
          <InfoPopover
            id={`${id}-section-help-popover`}
            title={title}
            help={help}
            helpLabel={helpLabel}
            closeLabel={closeLabel}
          />
        </div>
        <p className="plugin-renderer__description">{description}</p>
        {feedback ? (
          <p className="plugin-renderer__feedback" role="status">
            {feedback}
          </p>
        ) : null}
      </div>
      <div className="plugin-renderer__controls">{controls}</div>
    </section>
  );
}

function PluginDivider() {
  return <div className="plugin-renderer__divider" aria-hidden="true" />;
}

export default function YoutubePage({ messages, openAppConnection = false }: { messages: AppMessages; openAppConnection?: boolean }) {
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
        if (!cancelled) setPreferences(next);
      })
      .catch(() => { if (!cancelled) setSaveError(true); })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    const unsubscribe = subscribeYoutubeFeaturePreferences((next) => {
      if (!cancelled) setPreferences(next);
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
    setPreferences((current) => ({ ...current, ...patch }));
    try {
      const saved = await saveYoutubeFeaturePreferences(patch);
      setPreferences(saved);
    } catch {
      setSaveError(true);
      await loadYoutubeFeaturePreferences().then(setPreferences).catch(() => {});
    } finally {
      setSaving(false);
    }
  };

  const pluginCheckbox = (
    checked: boolean,
    label: string,
    onChange: (checked: boolean) => void,
  ) => (
    <FeatureCheckbox
      checked={checked}
      disabled={saving}
      label={label}
      stateOn={messages.youtube.stateOn}
      stateOff={messages.youtube.stateOff}
      onChange={onChange}
    />
  );

  return (
    <div
      className="plugin-renderer plugin-renderer--youtube"
      data-testid="youtube-page"
    >
      {loading ? (
        <p className="plugin-renderer__loading" role="status">
          {messages.youtube.loading}
        </p>
      ) : (
        <div className="plugin-renderer__page">
          <PluginRow
            id="youtube-registration"
            icon={<BookmarkPlus />}
            title={messages.youtube.registration.title}
            description={messages.youtube.registration.description}
            help={messages.youtube.registration.help}
            helpLabel={messages.youtube.helpLabel(messages.youtube.registration.title)}
            closeLabel={messages.youtube.closeHelp}
            testId="youtube-registration-card"
            controls={(
              <>
                <SettingsPopover label={messages.youtube.settingsLabel} disabled={false} initialOpen={openAppConnection}>
                  <YoutubeRegistrationSettings messages={messages} preferences={preferences}
                    saving={saving} onChange={updatePreferences} />
                </SettingsPopover>
                {pluginCheckbox(
                  preferences.registrationEnabled,
                  messages.youtube.registration.title,
                  (registrationEnabled) => void updatePreferences({ registrationEnabled }),
                )}
              </>
            )}
          />
          <PluginDivider />

          <PluginRow
            id="youtube-transcript"
            icon={<FileText />}
            title={messages.youtube.transcript.title}
            description={messages.youtube.transcript.description}
            help={messages.youtube.transcript.help}
            helpLabel={messages.youtube.helpLabel(messages.youtube.transcript.title)}
            closeLabel={messages.youtube.closeHelp}
            testId="youtube-transcript-card"
            controls={(
              <>
                {pluginCheckbox(
                  preferences.transcriptEnabled,
                  messages.youtube.transcript.title,
                  (transcriptEnabled) => void updatePreferences({
                    transcriptEnabled,
                  }),
                )}
              </>
            )}
          />
          <PluginDivider />

          <PluginRow
            id="youtube-screenshot"
            icon={<Camera />}
            title={messages.youtube.screenshot.title}
            description={messages.youtube.screenshot.description}
            help={messages.youtube.screenshot.help}
            helpLabel={messages.youtube.helpLabel(messages.youtube.screenshot.title)}
            closeLabel={messages.youtube.closeHelp}
            controls={pluginCheckbox(
              preferences.screenshotEnabled,
              messages.youtube.screenshot.title,
              (screenshotEnabled) => void updatePreferences({ screenshotEnabled }),
            )}
          />
          <PluginDivider />

          <PluginRow
            id="youtube-shorts-to-watch"
            icon={<TvMinimalPlay />}
            title={messages.youtube.shortsToWatch.title}
            description={messages.youtube.shortsToWatch.description}
            help={messages.youtube.shortsToWatch.help}
            helpLabel={messages.youtube.helpLabel(messages.youtube.shortsToWatch.title)}
            closeLabel={messages.youtube.closeHelp}
            controls={pluginCheckbox(
              preferences.shortsToWatchEnabled,
              messages.youtube.shortsToWatch.title,
              (shortsToWatchEnabled) => void updatePreferences({ shortsToWatchEnabled }),
            )}
          />
          <PluginDivider />

          <PluginRow
            id="youtube-clean"
            icon={<BrushCleaning />}
            title={messages.youtube.clean.title}
            description={messages.youtube.clean.description}
            help={messages.youtube.clean.help}
            helpLabel={messages.youtube.helpLabel(messages.youtube.clean.title)}
            closeLabel={messages.youtube.closeHelp}
            controls={(
              <>
                <SettingsPopover
                  label={messages.youtube.settingsLabel}
                  disabled={false}
                >
                  <YoutubeCleanSettings messages={messages} preferences={preferences}
                    saving={saving} onChange={updatePreferences} />
                </SettingsPopover>
                {pluginCheckbox(
                  preferences.cleanEnabled,
                  messages.youtube.clean.title,
                  (cleanEnabled) => void updatePreferences({ cleanEnabled }),
                )}
              </>
            )}
          />
        </div>
      )}

      {saveError ? (
        <p className="plugin-renderer__error" role="alert">
          {messages.youtube.saveError}
        </p>
      ) : null}
    </div>
  );
}
