import { useEffect, useMemo, useState } from "react";
import {
  BookOpenText,
  Languages,
  Monitor,
  MoonStar,
  Settings2,
  SunMedium,
  TextCursorInput,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { getExtensionAssetUrl } from "@/lib/extension";
import { getMessages } from "@/i18n/messages";
import {
  loadThirdPartyLicenses,
  type ThirdPartyLicensePayload,
} from "@/licenses";
import { DEFAULT_THEME_APPEARANCE } from "@/theme/defaultAppearance";
import {
  saveExtensionOptions,
  subscribeExtensionOptions,
  toThemeAppearance,
  type AppLanguage,
  type ExtensionOptions,
} from "@/theme/preferences";
import { applyThemeAppearance } from "@/theme/runtime";

type OptionsPanel = "general" | "licenses";

function ChoiceButton({
  active,
  label,
  icon: Icon,
  onClick,
}: {
  active: boolean;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-2 rounded-[6px] px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring)/0.45)]",
        active
          ? "bg-[hsl(var(--state-selected))] text-[hsl(var(--primary))]"
          : "text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--state-hover))] hover:text-[hsl(var(--foreground))]",
      )}
    >
      {Icon ? <Icon className="size-4" /> : null}
      {label}
    </button>
  );
}

function SettingRow({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 rounded-[8px] bg-[hsl(var(--surface-2))] px-4 py-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[hsl(var(--surface-3)/0.72)] text-[hsl(var(--primary))]">
          <Icon className="size-[18px]" />
        </span>
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-[hsl(var(--foreground))]">
            {title}
          </h2>
          <p className="mt-1 text-sm leading-6 text-[hsl(var(--muted-foreground))]">
            {description}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center">{children}</div>
    </div>
  );
}

function NavigationButton({
  active,
  description,
  icon: Icon,
  label,
  onClick,
}: {
  active: boolean;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={cn(
        "flex min-h-10 w-full items-center justify-center gap-2 rounded-[8px] px-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring)/0.45)] md:justify-start",
        active
          ? "bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))]"
          : "text-[hsl(var(--shell-sidebar-foreground))] hover:bg-[hsl(var(--state-hover))] hover:text-[hsl(var(--foreground))]",
      )}
    >
      <Icon className="size-4 shrink-0" />
      <span className="hidden min-w-0 md:block">
        <span className="block truncate text-sm font-semibold">{label}</span>
        <span className="block truncate text-xs">{description}</span>
      </span>
    </button>
  );
}

function LicensesPanel({
  error,
  licensePayload,
  messages,
}: {
  error: boolean;
  licensePayload: ThirdPartyLicensePayload | null;
  messages: ReturnType<typeof getMessages>;
}) {
  if (error) {
    return (
      <p role="alert" className="rounded-[8px] border border-[hsl(var(--destructive)/0.35)] bg-[hsl(var(--destructive)/0.08)] p-4 text-sm text-[hsl(var(--status-error-foreground))]">
        {messages.options.licensesError}
      </p>
    );
  }

  if (!licensePayload) {
    return (
      <p role="status" className="text-sm text-[hsl(var(--muted-foreground))]">
        {messages.options.licensesLoading}
      </p>
    );
  }

  if (licensePayload.packages.length === 0) {
    return (
      <p className="text-sm text-[hsl(var(--muted-foreground))]">
        {messages.options.licensesEmpty}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-[hsl(var(--muted-foreground))]">
        {messages.options.licensesPackageCount(licensePayload.packages.length)}
      </p>
      {licensePayload.packages.map((entry) => {
        const sourceUrl = entry.repository || entry.homepage;

        return (
          <details
            key={`${entry.packageName}@${entry.version}`}
            data-license-package={entry.packageName}
            className="rounded-[8px] border border-[hsl(var(--border))] bg-[hsl(var(--surface-2))] open:bg-[hsl(var(--background))]"
          >
            <summary className="cursor-pointer list-none px-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[hsl(var(--ring)/0.45)]">
              <span className="flex flex-wrap items-baseline justify-between gap-2">
                <strong className="text-sm text-[hsl(var(--foreground))]">
                  {entry.packageName}
                  <span className="ml-2 font-normal text-[hsl(var(--muted-foreground))]">
                    {entry.version}
                  </span>
                </strong>
                <span className="rounded-full bg-[hsl(var(--state-selected))] px-2 py-0.5 text-xs font-medium text-[hsl(var(--muted-foreground))]">
                  {entry.license}
                </span>
              </span>
            </summary>
            <div className="space-y-5 border-t border-[hsl(var(--border))] px-4 py-4">
              <section>
                <h2 className="text-sm font-semibold">
                  {messages.options.licensesCopyrightTitle}
                </h2>
                {entry.copyrightNotices.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-xs leading-5 text-[hsl(var(--muted-foreground))]">
                    {entry.copyrightNotices.map((notice) => (
                      <li key={notice}>{notice}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs leading-5 text-[hsl(var(--muted-foreground))]">
                    {messages.options.licensesCopyrightEmpty}
                  </p>
                )}
              </section>

              {entry.noticeText ? (
                <section>
                  <h2 className="text-sm font-semibold">
                    {messages.options.licensesNoticeTitle}
                  </h2>
                  <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded-[6px] bg-[hsl(var(--surface-2))] p-3 text-xs leading-5 text-[hsl(var(--muted-foreground))]">
                    {entry.noticeText}
                  </pre>
                </section>
              ) : null}

              <section>
                <h2 className="text-sm font-semibold">
                  {messages.options.licensesTextTitle}
                </h2>
                <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap rounded-[6px] bg-[hsl(var(--surface-2))] p-3 text-xs leading-5 text-[hsl(var(--muted-foreground))]">
                  {entry.licenseText}
                </pre>
              </section>

              {sourceUrl ? (
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex text-xs font-medium text-[hsl(var(--primary))] underline-offset-4 hover:underline"
                >
                  {messages.options.licensesSourceLink}
                </a>
              ) : null}
            </div>
          </details>
        );
      })}
    </div>
  );
}

export function OptionsApp({
  initialOptions,
}: {
  initialOptions: ExtensionOptions;
}) {
  const [options, setOptions] = useState(initialOptions);
  const [activePanel, setActivePanel] = useState<OptionsPanel>("general");
  const [licensePayload, setLicensePayload] = useState<ThirdPartyLicensePayload | null>(null);
  const [licenseError, setLicenseError] = useState(false);

  useEffect(() => {
    applyThemeAppearance(
      options.themeMode,
      toThemeAppearance(options, DEFAULT_THEME_APPEARANCE),
    );
  }, [options]);

  useEffect(() => subscribeExtensionOptions(setOptions), []);

  useEffect(() => {
    if (activePanel !== "licenses" || licensePayload || licenseError) {
      return;
    }

    const controller = new AbortController();
    void loadThirdPartyLicenses(controller.signal)
      .then(setLicensePayload)
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setLicenseError(true);
      });

    return () => controller.abort();
  }, [activePanel, licenseError, licensePayload]);

  const messages = useMemo(
    () => getMessages(options.lang),
    [options.lang],
  );

  const patchOptions = (patch: Partial<ExtensionOptions>) => {
    setOptions((current) => {
      const next = { ...current, ...patch };
      void saveExtensionOptions(next);
      return next;
    });
  };

  const iconUrl = getExtensionAssetUrl("icons/icon128.png");
  const languages: AppLanguage[] = ["ko", "en"];

  return (
    <div className="flex h-screen min-h-0 overflow-hidden bg-[hsl(var(--shell-canvas))] text-[hsl(var(--foreground))]">
      <aside className="flex w-[84px] shrink-0 flex-col border-r border-[hsl(var(--border))] bg-[hsl(var(--shell-sidebar))] px-2 py-3 md:w-[280px] md:px-3">
        <div className="flex h-[52px] items-center justify-center gap-3 rounded-[6px] px-2 md:justify-start">
          <img
            src={iconUrl}
            alt={messages.common.brandName}
            className="h-8 w-8 rounded-[8px]"
          />
          <div className="hidden min-w-0 md:block">
            <p className="text-sm font-semibold">{messages.common.brandName}</p>
            <p className="text-xs text-[hsl(var(--shell-sidebar-foreground))]">
              {messages.common.extensionSettings}
            </p>
          </div>
        </div>

        <nav
          className="mt-5 space-y-1"
          aria-label={messages.common.optionsNavigation}
        >
          <NavigationButton
            active={activePanel === "general"}
            description={messages.options.navDescription}
            icon={Settings2}
            label={messages.options.navLabel}
            onClick={() => setActivePanel("general")}
          />
          <NavigationButton
            active={activePanel === "licenses"}
            description={messages.options.licensesNavDescription}
            icon={BookOpenText}
            label={messages.options.licensesNavLabel}
            onClick={() => setActivePanel("licenses")}
          />
        </nav>
      </aside>

      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto bg-[hsl(var(--background))]">
        <header className="border-b border-[hsl(var(--border))] px-4 py-4 sm:px-6">
          <h1 className="text-xl font-bold">
            {activePanel === "general"
              ? messages.options.appearanceTitle
              : messages.options.licensesTitle}
          </h1>
          <p className="mt-1 text-sm text-[hsl(var(--muted-foreground))]">
            {activePanel === "general"
              ? messages.options.headerDescription
              : messages.options.licensesDescription}
          </p>
        </header>

        <div className="mx-auto w-full max-w-3xl space-y-3 px-4 py-5 sm:px-6 sm:py-6">
          {activePanel === "general" ? (
            <>
              <p className="pb-1 text-sm text-[hsl(var(--muted-foreground))]">
                {messages.options.appearanceDescription}
              </p>

              <SettingRow
                icon={SunMedium}
                title={messages.options.themeModeTitle}
                description={messages.options.themeModeDescription}
              >
                <div className="flex items-center gap-1 rounded-[8px] border border-[hsl(var(--border))] bg-[hsl(var(--background))] p-1">
                  <ChoiceButton
                    active={options.themeMode === "light"}
                    label={messages.common.light}
                    icon={SunMedium}
                    onClick={() => patchOptions({ themeMode: "light" })}
                  />
                  <ChoiceButton
                    active={options.themeMode === "dark"}
                    label={messages.common.dark}
                    icon={MoonStar}
                    onClick={() => patchOptions({ themeMode: "dark" })}
                  />
                  <ChoiceButton
                    active={options.themeMode === "system"}
                    label={messages.common.system}
                    icon={Monitor}
                    onClick={() => patchOptions({ themeMode: "system" })}
                  />
                </div>
              </SettingRow>

              <SettingRow
                icon={TextCursorInput}
                title={messages.options.railTooltipsTitle}
                description={messages.options.railTooltipsDescription}
              >
                <button
                  type="button"
                  role="switch"
                  aria-checked={options.railTooltips}
                  aria-label={messages.options.railTooltipsTitle}
                  onClick={() => patchOptions({
                    railTooltips: !options.railTooltips,
                  })}
                  className="inline-flex h-8 items-center rounded-[6px] bg-[hsl(var(--state-selected))] px-3 text-xs font-medium text-[hsl(var(--primary))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring)/0.45)]"
                >
                  {options.railTooltips
                    ? messages.common.on
                    : messages.common.off}
                </button>
              </SettingRow>

              <SettingRow
                icon={Languages}
                title={messages.options.languageTitle}
                description={messages.options.languageDescription}
              >
                <div className="flex items-center gap-1 rounded-[8px] border border-[hsl(var(--border))] bg-[hsl(var(--background))] p-1">
                  {languages.map((language) => (
                    <ChoiceButton
                      key={language}
                      active={options.lang === language}
                      label={messages.languageLabels[language]}
                      onClick={() => patchOptions({ lang: language })}
                    />
                  ))}
                </div>
              </SettingRow>
            </>
          ) : (
            <LicensesPanel
              error={licenseError}
              licensePayload={licensePayload}
              messages={messages}
            />
          )}
        </div>
      </main>
    </div>
  );
}
