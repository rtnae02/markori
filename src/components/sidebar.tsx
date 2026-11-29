import { House, Settings, Youtube } from "lucide-react";
import type { ComponentType } from "react";
import type { AppMessages } from "@/i18n/messages";
import { cn } from "@/lib/cn";
import "./sidebar.css";

export type SidebarSelectableMenuId = "home" | "youtube";

type RailButtonProps = {
  icon: ComponentType<{ className?: string }>;
  label: string;
  selected?: boolean;
  showTooltip: boolean;
  onClick: () => void;
  popup?: "dialog";
  expanded?: boolean;
  controls?: string;
};

function RailButton({
  icon: Icon,
  label,
  selected = false,
  showTooltip,
  onClick,
  popup,
  expanded,
  controls,
}: RailButtonProps) {
  return (
    <div className="group/tooltip relative">
      <button
        type="button"
        aria-label={label}
        aria-current={selected ? "page" : undefined}
        aria-haspopup={popup}
        aria-expanded={popup ? expanded : undefined}
        aria-controls={popup ? controls : undefined}
        className={cn("side-rail-btn", selected && "is-active")}
        onClick={onClick}
      >
        <Icon />
      </button>
      {showTooltip ? (
        <span
          role="tooltip"
          className="pointer-events-none absolute right-[calc(100%+8px)] top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-[6px] border border-[hsl(var(--border))] bg-[hsl(var(--popover))] px-2 py-1 text-xs font-medium text-[hsl(var(--foreground))] opacity-0 shadow-[var(--elevation-2)] transition-opacity duration-150 group-hover/tooltip:opacity-100"
        >
          {label}
        </span>
      ) : null}
    </div>
  );
}

export function Sidebar({
  messages,
  selectedMenu,
  showTooltips,
  onSelectMenu,
  onOpenSettings,
}: {
  messages: AppMessages;
  selectedMenu: SidebarSelectableMenuId;
  showTooltips: boolean;
  onSelectMenu: (menuId: SidebarSelectableMenuId) => void;
  onOpenSettings: () => void;
}) {
  return (
    <aside className="side-rail" data-testid="sidepanel-sidebar">
      <div className="side-rail-inner">
        <RailButton
          icon={House}
          label={messages.sidebar.labels.home}
          selected={selectedMenu === "home"}
          showTooltip={showTooltips}
          onClick={() => onSelectMenu("home")}
        />

        <div className="side-rail-sep" aria-hidden="true" />
        <RailButton
          icon={Youtube}
          label={messages.sidebar.labels.youtube}
          selected={selectedMenu === "youtube"}
          showTooltip={showTooltips}
          onClick={() => onSelectMenu("youtube")}
        />

        <div className="side-rail-bottom">
          <div className="side-rail-sep" aria-hidden="true" />
          <RailButton
            icon={Settings}
            label={messages.sidebar.labels.settings}
            showTooltip={showTooltips}
            onClick={onOpenSettings}
          />
        </div>
      </div>
    </aside>
  );
}
