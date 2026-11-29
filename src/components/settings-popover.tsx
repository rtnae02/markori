import { useLayoutEffect, useRef, type ReactNode } from "react";
import { OverlayScrollArea } from "./overlay-scroll-area";

/** Shared by shell, registration and Clean settings. Focus can leave the menu. */
export function SettingsPopover({ id, title, subtitle, icon, anchor, onClose, children }: {
  id: string;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  anchor: HTMLElement;
  onClose: (restoreFocus: boolean) => void;
  children: ReactNode;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useLayoutEffect(() => {
    const root = rootRef.current!;
    root.showPopover();
    const position = () => {
      const rect = anchor.getBoundingClientRect();
      const padding = 8;
      const gap = 6;
      const below = window.innerHeight - rect.bottom - gap - padding;
      const above = rect.top - gap - padding;
      const desired = root.querySelector("header")!.offsetHeight
        + root.querySelector(".overlay-scroll-content")!.scrollHeight + 2;
      const opensAbove = below < desired && above > below;
      const height = Math.min(desired, Math.max(64, opensAbove ? above : below), window.innerHeight - padding * 2);
      root.style.maxHeight = `${height}px`;
      root.style.left = `${Math.max(padding, Math.min(rect.right - root.offsetWidth, window.innerWidth - root.offsetWidth - padding))}px`;
      root.style.top = `${Math.max(padding, Math.min(opensAbove ? rect.top - gap - height : rect.bottom + gap, window.innerHeight - height - padding))}px`;
      root.dataset.placement = opensAbove ? "top-end" : "bottom-end";
    };
    let positionFrame: number | null = null;
    const schedulePosition = () => {
      if (positionFrame !== null) return;
      // Changing maxHeight can resize an ancestor watched by OverlayScrollArea.
      // Defer layout writes until the current ResizeObserver delivery finishes.
      positionFrame = window.requestAnimationFrame(() => {
        positionFrame = null;
        position();
      });
    };
    position();
    (root.querySelector<HTMLElement>('button[aria-pressed="true"], input:checked, button:not(:disabled), input:not(:disabled), a[href]') ?? root)
      .focus({ preventScroll: true });
    const outside = (event: PointerEvent) => {
      if (document.querySelector("dialog:modal")) return;
      if (event.target instanceof Node && !root.contains(event.target) && !anchor.contains(event.target)) closeRef.current(false);
    };
    let tabFrame = 0;
    const keyboard = (event: KeyboardEvent) => {
      if (event.defaultPrevented || document.querySelector("dialog:modal")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current(true);
      } else if (event.key === "Tab") {
        // Tabbing to browser chrome reports a null relatedTarget on blur.
        cancelAnimationFrame(tabFrame);
        tabFrame = requestAnimationFrame(() => {
          if (!root.contains(document.activeElement)) closeRef.current(false);
        });
      }
    };
    const observer = new ResizeObserver(schedulePosition);
    observer.observe(root.querySelector(".overlay-scroll-content")!);
    observer.observe(anchor);
    window.addEventListener("resize", schedulePosition);
    window.addEventListener("scroll", schedulePosition, true);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", keyboard);
    return () => {
      observer.disconnect();
      if (positionFrame !== null) window.cancelAnimationFrame(positionFrame);
      window.removeEventListener("resize", schedulePosition);
      window.removeEventListener("scroll", schedulePosition, true);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", keyboard);
      cancelAnimationFrame(tabFrame);
      root.hidePopover();
    };
  }, [anchor]);

  return <div ref={rootRef} id={id} popover="manual" role="dialog" aria-modal="false"
    aria-labelledby={`${id}-title`} tabIndex={-1} className="settings-popover"
    onBlur={event => {
      if (document.querySelector("dialog:modal")) return;
      const next = event.relatedTarget;
      if (next instanceof Node && !event.currentTarget.contains(next) && !anchor.contains(next)) onClose(false);
    }}>
    <header className="settings-popover__header">
      {icon}<div><h2 id={`${id}-title`}>{title}</h2>{subtitle ? <p>{subtitle}</p> : null}</div>
    </header>
    <OverlayScrollArea className="settings-popover__scroll" viewportAriaLabel={title}>
      {children}
    </OverlayScrollArea>
  </div>;
}
