import { useEffect, useMemo, useState } from "react";
import { MainPanel } from "@/components/main-panel";
import {
  Sidebar,
  type SidebarSelectableMenuId,
} from "@/components/sidebar";
import { getMessages } from "@/i18n/messages";
import { DEFAULT_THEME_APPEARANCE } from "@/theme/defaultAppearance";
import {
  subscribeExtensionOptions,
  toThemeAppearance,
  type ExtensionOptions,
} from "@/theme/preferences";
import { applyThemeAppearance } from "@/theme/runtime";

export default function App({
  initialOptions,
}: {
  initialOptions: ExtensionOptions;
}) {
  const [options, setOptions] = useState(initialOptions);
  const [selectedMenu, setSelectedMenu] =
    useState<SidebarSelectableMenuId>("home");

  useEffect(() => {
    applyThemeAppearance(
      options.themeMode,
      toThemeAppearance(options, DEFAULT_THEME_APPEARANCE),
    );
  }, [options]);

  useEffect(() => subscribeExtensionOptions(setOptions), []);

  const messages = useMemo(
    () => getMessages(options.lang),
    [options.lang],
  );

  return (
    <div className="flex h-screen min-h-0 overflow-hidden bg-[hsl(var(--background))] text-[hsl(var(--foreground))]">
      <MainPanel
        messages={messages}
        selectedMenu={selectedMenu}
      />
      <Sidebar
        messages={messages}
        selectedMenu={selectedMenu}
        showTooltips={options.railTooltips}
        onSelectMenu={setSelectedMenu}
      />
    </div>
  );
}
