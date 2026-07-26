import { type PropsWithChildren, useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import "./overlay-scroll-area.css";

export type OverlayScrollAreaProps = PropsWithChildren<{
  className?: string;
  viewportClassName?: string;
  contentClassName?: string;
  viewportAriaLabel?: string;
}>;

const AUTO_HIDE_DELAY_MS = 1000;
const MIN_THUMB_SIZE_PX = 24;

export function OverlayScrollArea({
  className,
  viewportClassName,
  contentClassName,
  viewportAriaLabel = "Scrollable content",
  children,
}: OverlayScrollAreaProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const scrollbarRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const viewport = viewportRef.current;
    const content = contentRef.current;
    const scrollbar = scrollbarRef.current;
    const thumb = thumbRef.current;

    if (!container || !viewport || !content || !scrollbar || !thumb) {
      return;
    }

    let activePointerId: number | null = null;
    let animationFrameId: number | null = null;
    let dragStartScrollTop = 0;
    let dragStartY = 0;
    let hasOverflow = false;
    let hideTimerId: number | null = null;
    let isPointerInside = false;

    const clearHideTimer = () => {
      if (hideTimerId !== null) {
        window.clearTimeout(hideTimerId);
        hideTimerId = null;
      }
    };

    const setScrollbarVisibility = (visible: boolean) => {
      const nextVisible = hasOverflow && visible;

      scrollbar.dataset.visible = String(nextVisible);
      scrollbar.dataset.interactive = String(nextVisible);
      container.classList.toggle("scrollbar-visible", nextVisible);
    };

    const scheduleHide = () => {
      clearHideTimer();

      if (!hasOverflow || isPointerInside || activePointerId !== null) {
        return;
      }

      hideTimerId = window.setTimeout(() => {
        hideTimerId = null;
        setScrollbarVisibility(false);
      }, AUTO_HIDE_DELAY_MS);
    };

    const showScrollbar = () => {
      if (!hasOverflow) {
        return;
      }

      setScrollbarVisibility(true);
      scheduleHide();
    };

    const updateScrollbar = () => {
      const scrollHeight = viewport.scrollHeight;
      const clientHeight = viewport.clientHeight;
      hasOverflow = clientHeight > 0 && scrollHeight > clientHeight + 1;

      container.classList.toggle("has-overflow", hasOverflow);
      container.dataset.overflow = String(hasOverflow);

      if (!hasOverflow) {
        clearHideTimer();
        setScrollbarVisibility(false);
        thumb.style.height = "0px";
        thumb.style.transform = "translateY(0)";
        return;
      }

      const thumbHeight = Math.min(
        clientHeight,
        Math.max(MIN_THUMB_SIZE_PX, (clientHeight / scrollHeight) * clientHeight),
      );
      const scrollableHeight = Math.max(1, scrollHeight - clientHeight);
      const trackHeight = Math.max(0, clientHeight - thumbHeight);
      const thumbTop = Math.min(
        trackHeight,
        Math.max(0, (viewport.scrollTop / scrollableHeight) * trackHeight),
      );

      thumb.style.height = `${thumbHeight}px`;
      thumb.style.transform = `translateY(${thumbTop}px)`;
    };

    const scheduleScrollbarUpdate = () => {
      if (animationFrameId !== null) {
        return;
      }

      animationFrameId = window.requestAnimationFrame(() => {
        animationFrameId = null;
        updateScrollbar();
      });
    };

    const handleScroll = () => {
      updateScrollbar();
      showScrollbar();
    };

    const handleContainerPointerEnter = () => {
      isPointerInside = true;
      showScrollbar();
    };

    const handleContainerPointerLeave = () => {
      isPointerInside = false;
      scheduleHide();
    };

    const handleThumbPointerDown = (event: PointerEvent) => {
      if (!hasOverflow || event.button !== 0) {
        return;
      }

      event.preventDefault();
      activePointerId = event.pointerId;
      dragStartY = event.clientY;
      dragStartScrollTop = viewport.scrollTop;
      thumb.setPointerCapture(event.pointerId);
      thumb.dataset.dragging = "true";
      thumb.classList.add("is-dragging");
      showScrollbar();
    };

    const handleThumbPointerMove = (event: PointerEvent) => {
      if (activePointerId !== event.pointerId) {
        return;
      }

      const thumbHeight = thumb.offsetHeight;
      const trackHeight = viewport.clientHeight - thumbHeight;
      const scrollableHeight = viewport.scrollHeight - viewport.clientHeight;

      if (trackHeight <= 0 || scrollableHeight <= 0) {
        return;
      }

      const deltaY = event.clientY - dragStartY;
      const scrollDelta = (deltaY / trackHeight) * scrollableHeight;
      viewport.scrollTop = Math.min(
        scrollableHeight,
        Math.max(0, dragStartScrollTop + scrollDelta),
      );
      updateScrollbar();
    };

    const finishDragging = (pointerId: number, releaseCapture: boolean) => {
      if (activePointerId !== pointerId) {
        return;
      }

      activePointerId = null;
      if (releaseCapture && thumb.hasPointerCapture(pointerId)) {
        thumb.releasePointerCapture(pointerId);
      }
      thumb.dataset.dragging = "false";
      thumb.classList.remove("is-dragging");
      showScrollbar();
    };

    const handleThumbPointerEnd = (event: PointerEvent) => {
      finishDragging(event.pointerId, true);
    };

    const handleLostPointerCapture = (event: PointerEvent) => {
      finishDragging(event.pointerId, false);
    };

    viewport.addEventListener("scroll", handleScroll, { passive: true });
    container.addEventListener("pointerenter", handleContainerPointerEnter);
    container.addEventListener("pointerleave", handleContainerPointerLeave);
    thumb.addEventListener("pointerdown", handleThumbPointerDown);
    thumb.addEventListener("pointermove", handleThumbPointerMove);
    thumb.addEventListener("pointerup", handleThumbPointerEnd);
    thumb.addEventListener("pointercancel", handleThumbPointerEnd);
    thumb.addEventListener("lostpointercapture", handleLostPointerCapture);
    window.addEventListener("resize", scheduleScrollbarUpdate);

    const ResizeObserverConstructor = globalThis.ResizeObserver;
    const resizeObserver = ResizeObserverConstructor
      ? new ResizeObserverConstructor(scheduleScrollbarUpdate)
      : null;
    resizeObserver?.observe(viewport);
    resizeObserver?.observe(content);

    const MutationObserverConstructor = globalThis.MutationObserver;
    const mutationObserver = MutationObserverConstructor
      ? new MutationObserverConstructor(scheduleScrollbarUpdate)
      : null;
    mutationObserver?.observe(content, {
      attributes: true,
      attributeFilter: ["class", "style", "hidden"],
      characterData: true,
      childList: true,
      subtree: true,
    });

    scheduleScrollbarUpdate();

    return () => {
      clearHideTimer();
      if (animationFrameId !== null) {
        window.cancelAnimationFrame(animationFrameId);
      }
      viewport.removeEventListener("scroll", handleScroll);
      container.removeEventListener("pointerenter", handleContainerPointerEnter);
      container.removeEventListener("pointerleave", handleContainerPointerLeave);
      thumb.removeEventListener("pointerdown", handleThumbPointerDown);
      thumb.removeEventListener("pointermove", handleThumbPointerMove);
      thumb.removeEventListener("pointerup", handleThumbPointerEnd);
      thumb.removeEventListener("pointercancel", handleThumbPointerEnd);
      thumb.removeEventListener("lostpointercapture", handleLostPointerCapture);
      window.removeEventListener("resize", scheduleScrollbarUpdate);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={cn("overlay-scroll-area", className)}
      data-overflow="false"
    >
      <div
        ref={viewportRef}
        className={cn("overlay-scroll-wrapper", viewportClassName)}
        role="region"
        aria-label={viewportAriaLabel}
        tabIndex={0}
      >
        <div ref={contentRef} className={cn("overlay-scroll-content", contentClassName)}>
          {children}
        </div>
      </div>
      <div
        ref={scrollbarRef}
        className="overlay-scrollbar"
        aria-hidden="true"
        data-visible="false"
        data-interactive="false"
      >
        <div ref={thumbRef} className="overlay-scrollbar-thumb" data-dragging="false" />
      </div>
    </div>
  );
}

export default OverlayScrollArea;
