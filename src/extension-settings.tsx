import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { BookOpenText, Check, ChevronDown, Coffee, ExternalLink, Globe2, Languages, Mail, Monitor, MoonStar, SunMedium } from "lucide-react";
import { cn } from "@/lib/cn";
import { IRUDA_COFFEE_URL, IRUDA_WEBSITE_URL } from "@/lib/support-links";
import { getMessages } from "@/i18n/messages";
import { saveExtensionOptions, subscribeExtensionOptions, type AppLanguage, type ExtensionOptions } from "@/theme/preferences";
import { applyThemeMode } from "@/theme/runtime";

const APP_LANGUAGES: AppLanguage[] = ["ko", "en"];
const LANGUAGE_LISTBOX_ID = "settings-language-listbox";
const IRUDA_SUPPORT_EMAIL_URL = "mailto:hello@iruda.app";

function LanguageSelect({
  ariaLabel,
  disabled = false,
  labels,
  onChange,
  value,
}: {
  ariaLabel: string;
  disabled?: boolean;
  labels: Record<AppLanguage, string>;
  onChange: (language: AppLanguage) => void;
  value: AppLanguage;
}) {
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState<"bottom-end" | "top-end">(
    "bottom-end",
  );
  const [floatingStyle, setFloatingStyle] =
    useState<React.CSSProperties>({ visibility: "hidden" });
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const updateFloatingPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) {
      return;
    }

    const rect = trigger.getBoundingClientRect();
    const listboxHeight = listboxRef.current?.offsetHeight ?? 76;
    const viewportPadding = 8;
    const gap = 4;
    const opensAbove =
      rect.bottom + gap + listboxHeight
      > window.innerHeight - viewportPadding
      && rect.top - gap - listboxHeight >= viewportPadding;
    const width = rect.width;
    const left = Math.min(
      Math.max(viewportPadding, rect.right - width),
      Math.max(viewportPadding, window.innerWidth - width - viewportPadding),
    );

    setPlacement(opensAbove ? "top-end" : "bottom-end");
    setFloatingStyle({
      left,
      top: opensAbove
        ? rect.top - gap - listboxHeight
        : rect.bottom + gap,
      visibility: "visible",
      width,
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      return;
    }

    updateFloatingPosition();
    const focusFrame = window.requestAnimationFrame(() => {
      optionRefs.current[APP_LANGUAGES.indexOf(value)]?.focus();
    });
    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node
        && !rootRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    window.addEventListener("resize", updateFloatingPosition);
    window.addEventListener("scroll", updateFloatingPosition, true);
    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      window.cancelAnimationFrame(focusFrame);
      window.removeEventListener("resize", updateFloatingPosition);
      window.removeEventListener("scroll", updateFloatingPosition, true);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [open, updateFloatingPosition, value]);

  const closeAndFocusTrigger = () => {
    setOpen(false);
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  };

  const selectLanguage = (language: AppLanguage) => {
    onChange(language);
    closeAndFocusTrigger();
  };

  const focusOption = (index: number) => {
    const normalizedIndex =
      (index + APP_LANGUAGES.length) % APP_LANGUAGES.length;
    optionRefs.current[normalizedIndex]?.focus();
  };

  const handleOptionKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
    language: AppLanguage,
  ) => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        focusOption(index + 1);
        break;
      case "ArrowUp":
        event.preventDefault();
        focusOption(index - 1);
        break;
      case "Home":
        event.preventDefault();
        focusOption(0);
        break;
      case "End":
        event.preventDefault();
        focusOption(APP_LANGUAGES.length - 1);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        selectLanguage(language);
        break;
      case "Escape":
        event.preventDefault();
        closeAndFocusTrigger();
        break;
      case "Tab":
        setOpen(false);
        break;
    }
  };

  return (
    <div
      ref={rootRef}
      className="quick-language"
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-controls={LANGUAGE_LISTBOX_ID}
        aria-expanded={open}
        aria-haspopup="listbox"
        disabled={disabled}
        className={cn(
          "no-drag grid h-9 w-full grid-cols-[1fr_auto] items-center gap-2 rounded-[6px] border bg-[hsl(var(--background))] px-3 text-left text-xs font-medium text-[hsl(var(--foreground))] transition-colors duration-150 hover:bg-[hsl(var(--state-hover))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring)/0.45)] disabled:cursor-not-allowed disabled:opacity-50",
          open
            ? "border-[hsl(var(--primary))]"
            : "border-[hsl(var(--border))]",
        )}
        data-state={open ? "open" : "closed"}
        data-testid="settings-language"
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
          } else if (event.key === "Escape" && open) {
            event.preventDefault();
            setOpen(false);
          }
        }}
      >
        <span className="truncate">{labels[value]}</span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-4 shrink-0 text-[hsl(var(--muted-foreground))] transition-transform duration-150",
            open && "rotate-180",
          )}
        />
      </button>

      {open ? (
        <div
          ref={listboxRef}
          id={LANGUAGE_LISTBOX_ID}
          role="listbox"
          aria-label={ariaLabel}
          className="fixed z-50 w-full rounded-[6px] border border-[hsl(var(--border))] bg-[hsl(var(--surface-floating))] p-1 shadow-[var(--elevation-2)]"
          data-floating-placement={placement}
          data-floating-surface="true"
          style={floatingStyle}
        >
          {APP_LANGUAGES.map((language, index) => {
            const selected = language === value;

            return (
              <button
                ref={(element) => {
                  optionRefs.current[index] = element;
                }}
                key={language}
                type="button"
                role="option"
                aria-selected={selected}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-[6px] px-3 py-2 text-left text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[hsl(var(--ring)/0.45)]",
                  selected
                    ? "bg-[hsl(var(--state-selected))] text-[hsl(var(--primary))]"
                    : "text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--state-hover))] hover:text-[hsl(var(--foreground))]",
                )}
                data-state={selected ? "selected" : "idle"}
                data-testid={`settings-language-${language}`}
                onClick={() => selectLanguage(language)}
                onKeyDown={(event) => {
                  handleOptionKeyDown(event, index, language);
                }}
              >
                <span>{labels[language]}</span>
                {selected ? <Check aria-hidden="true" className="size-4" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export function ExtensionSettings({ initialOptions }: { initialOptions: ExtensionOptions }) {
  const [options, setOptions] = useState(initialOptions);
  const [optionsSaving, setOptionsSaving] = useState(false);
  const [optionsSaveError, setOptionsSaveError] = useState(false);
  const pending = useRef(false);
  const messages = getMessages(options.lang);
  useEffect(() => {
    document.documentElement.lang = options.lang;
    applyThemeMode(options.themeMode);
  }, [options]);
  useEffect(() => subscribeExtensionOptions(setOptions), []);
  async function patchOptions(patch: Partial<ExtensionOptions>) {
    if (pending.current) return;
    pending.current = true;
    setOptionsSaving(true);
    setOptionsSaveError(false);
    try { setOptions(await saveExtensionOptions(patch)); }
    catch { setOptionsSaveError(true); }
    finally { pending.current = false; setOptionsSaving(false); }
  }
  return <div className="extension-settings">
    <section className="quick-section">
      <h3><SunMedium aria-hidden="true" />{messages.options.themeModeTitle}</h3>
      <div className="quick-theme-choices" aria-label={messages.options.themeModeTitle}>
        {([
          ["light", SunMedium, messages.common.light],
          ["dark", MoonStar, messages.common.dark],
          ["system", Monitor, messages.common.system],
        ] as const).map(([mode, Icon, label]) => <button key={mode} type="button"
          aria-pressed={options.themeMode === mode} disabled={optionsSaving}
          onClick={() => void patchOptions({ themeMode: mode })}>
          <Icon aria-hidden="true" /><span>{label}</span>
        </button>)}
      </div>
      <div className="quick-row quick-language-row">
        <h3><Languages aria-hidden="true" />{messages.options.languageTitle}</h3>
        <LanguageSelect ariaLabel={messages.options.languageSelectLabel} disabled={optionsSaving}
          labels={messages.languageLabels} value={options.lang} onChange={lang => void patchOptions({ lang })} />
      </div>
      {optionsSaveError ? <p role="alert" className="quick-error">{messages.options.saveError}</p> : null}
    </section>
    <section className="quick-section quick-links">
      <a className="quick-link" href={IRUDA_WEBSITE_URL} target="_blank" rel="noopener noreferrer">
        <Globe2 aria-hidden="true" /><span>{messages.options.websiteTitle}</span><ExternalLink aria-hidden="true" />
      </a>
      <a className="quick-link" href={IRUDA_SUPPORT_EMAIL_URL}>
        <Mail aria-hidden="true" /><span>{messages.options.emailTitle}</span><ExternalLink aria-hidden="true" />
      </a>
      <a className="quick-link" href={IRUDA_COFFEE_URL} target="_blank" rel="noopener noreferrer">
        <Coffee aria-hidden="true" /><span>{messages.options.coffeeTitle}</span><ExternalLink aria-hidden="true" />
      </a>
      <a className="quick-link" href="licenses.html" target="_blank" rel="noopener noreferrer">
        <BookOpenText aria-hidden="true" /><span>{messages.options.licensesTitle}</span><ExternalLink aria-hidden="true" />
      </a>
    </section>
  </div>;
}
