import OverlayScrollArea from "@/components/overlay-scroll-area";
import type { SidebarSelectableMenuId } from "@/components/sidebar";
import type { AppMessages } from "@/i18n/messages";
import HomePage from "@/pages/home-page";
import YoutubePage from "@/pages/youtube-page";
import { House, Youtube } from "lucide-react";
import "./main-panel.css";

export function MainPanel({
  messages,
  selectedMenu,
}: {
  messages: AppMessages;
  selectedMenu: SidebarSelectableMenuId;
}) {
  const title = selectedMenu === "youtube"
    ? messages.sidebar.labels.youtube
    : messages.sidebar.labels.home;
  const TitleIcon = selectedMenu === "youtube" ? Youtube : House;

  return (
    <main className="main-panel flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <header
        className="main-panel-header"
        data-testid="main-panel-header"
      >
        <div className="main-panel-header__inner">
          <div className="side-panel-title-wrap">
            <span className="side-panel-title-icon" aria-hidden="true">
              <TitleIcon />
            </span>
            <h1 className="side-panel-title-label">
              {title}
            </h1>
          </div>
        </div>
      </header>

      <OverlayScrollArea
        className="min-h-0 flex-1"
        viewportClassName="main-panel-scroll-wrapper"
      >
        {selectedMenu === "youtube" ? (
          <YoutubePage messages={messages} />
        ) : (
          <HomePage messages={messages} />
        )}
      </OverlayScrollArea>
    </main>
  );
}
