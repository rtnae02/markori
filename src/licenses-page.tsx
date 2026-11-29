import { useEffect, useState } from "react";
import { getMessages } from "@/i18n/messages";
import { loadThirdPartyLicenses, type ThirdPartyLicensePayload } from "@/licenses";
import { subscribeExtensionOptions, type ExtensionOptions } from "@/theme/preferences";
import { applyThemeMode } from "@/theme/runtime";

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

export function LicensesPage({ initialOptions }: { initialOptions: ExtensionOptions }) {
  const [options, setOptions] = useState(initialOptions);
  const [payload, setPayload] = useState<ThirdPartyLicensePayload | null>(null);
  const [error, setError] = useState(false);
  const messages = getMessages(options.lang);
  useEffect(() => subscribeExtensionOptions(setOptions), []);
  useEffect(() => {
    document.documentElement.lang = options.lang;
    document.title = messages.options.licensesTitle;
    applyThemeMode(options.themeMode);
  }, [options, messages]);
  useEffect(() => {
    const controller = new AbortController();
    void loadThirdPartyLicenses(controller.signal).then(setPayload).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, []);
  return <main className="mx-auto max-w-3xl space-y-6 p-6">
    <header><h1 className="text-2xl font-semibold">{messages.options.licensesTitle}</h1>
      <p className="mt-2 text-sm text-[hsl(var(--muted-foreground))]">{messages.options.licensesDescription}</p></header>
    <LicensesPanel error={error} licensePayload={payload} messages={messages} />
  </main>;
}
