import { useCallback, useEffect, useState } from "react";
import { Database } from "lucide-react";
import type { AppMessages } from "@/i18n/messages";
import {
  getExtensionStorageUsage,
  subscribeExtensionStorage,
} from "@/lib/extension";
import "./home-page.css";

function formatBytes(value: number) {
  if (!Number.isFinite(value) || value <= 0) {
    return "0 B";
  }
  const units = ["B", "KB", "MB", "GB", "TB"];
  let amount = value;
  let unitIndex = 0;
  while (amount >= 1024 && unitIndex < units.length - 1) {
    amount /= 1024;
    unitIndex += 1;
  }
  const digits = amount >= 100 ? 0 : amount >= 10 ? 1 : 2;
  return `${amount.toFixed(digits)} ${units[unitIndex]}`;
}

export default function HomePage({
  messages,
}: {
  messages: AppMessages;
}) {
  const [storage, setStorage] = useState({
    usedBytes: 0,
    quotaBytes: 10 * 1024 * 1024,
  });
  const refreshStorage = useCallback(async () => {
    setStorage(await getExtensionStorageUsage());
  }, []);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const nextStorage = await getExtensionStorageUsage();
      if (active) {
        setStorage(nextStorage);
      }
    };
    void refresh();
    const unsubscribe = subscribeExtensionStorage((_changes, areaName) => {
      if (areaName === "local") {
        void refresh();
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const storagePercent = storage.quotaBytes > 0
    ? Math.min(100, Math.max(0, storage.usedBytes / storage.quotaBytes * 100))
    : 0;
  const roundedStoragePercent = Math.round(storagePercent * 100) / 100;

  return (
    <div className="home-page">
      <section className="home-content">
        <div className="home-gauge-box">
          <button
            type="button"
            id="home-db-btn"
            className="home-icon-btn"
            title={messages.home.storageTitle}
            aria-label={messages.home.storageTitle}
            onClick={() => void refreshStorage()}
          >
            <Database className="size-5" aria-hidden="true" />
          </button>
          <div
            className="home-gauge"
            role="progressbar"
            aria-label={messages.home.storageTitle}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={roundedStoragePercent}
            aria-valuetext={`${roundedStoragePercent}%`}
            style={{
              "--gauge-pct": roundedStoragePercent,
            } as React.CSSProperties}
          />
          <div className="home-gauge-meta">
            <div className="home-gauge-used">
              {formatBytes(storage.usedBytes)}
            </div>
            <div className="home-gauge-total">
              / {formatBytes(storage.quotaBytes)}
            </div>
          </div>
        </div>
      </section>
      <p className="home-preview-note" role="status">
        {messages.home.previewNotice}
      </p>
    </div>
  );
}
