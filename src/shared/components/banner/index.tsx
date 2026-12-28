import { useHydrated } from "@tanstack/react-router";
import { radEventListeners } from "rad-event-listeners";
import { useCallback, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import BEMHelper from "react-bem-helper";

import { Button } from "#/shared/components/buttons/button";
import { mainSelector } from "#/shared/components/navigation-rail/main-selector";
import { MdSymbol } from "#/shared/components/symbol";
import { bannerActioned, selectQueuedBanner, type BannerMessage } from "#/shared/lib/banner";
import { useSoundEffect } from "#/shared/lib/feedback/sounds";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";

import * as copy from "./copy";

const bannerBem = BEMHelper("banner");

interface BannerProps {
  banner: BannerMessage;
  announce: (announcement: BannerMessage | null) => void;
  exiting: boolean;
  onExited: () => void;
}

function Banner({ banner, announce, exiting, onExited }: BannerProps) {
  const dispatch = useAppDispatch();
  const rootRef = useRef<HTMLElement>(null);
  const previousFocusRef = useRef<Element | null>(null);
  // Strict Mode reruns effects on the same instance; notify only on the first run.
  const notifiedRef = useRef(false);
  const playSoundEffect = useSoundEffect();
  const notify = useEffectEvent(() => {
    if (banner.sound !== "none") playSoundEffect(banner.sound === "error" ? "error" : "notify");
    if (document.ariaNotify) document.ariaNotify(banner.message, { priority: "normal" });
    else announce(banner);
  });

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    if (!notifiedRef.current) {
      notifiedRef.current = true;
      notify();
    }

    const listeners = new AbortController();
    radEventListeners(
      root,
      {
        focus: [
          (event) => {
            // Remember where focus came from, so removing the banner can return it there.
            if (event.relatedTarget instanceof Element && !root.contains(event.relatedTarget)) {
              previousFocusRef.current = event.relatedTarget;
            }
          },
          true,
        ],
      },
      { signal: listeners.signal },
    );
    // The host shows the fallback announcement only while its banner is queued.
    return () => listeners.abort();
  }, []);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !exiting) return undefined;

    if (root.contains(document.activeElement)) {
      const previousFocus = previousFocusRef.current;
      const fallback = root
        .closest(".navigation-rail-layout")
        ?.querySelector<HTMLElement>(mainSelector);
      const target =
        previousFocus instanceof HTMLElement && previousFocus.isConnected
          ? previousFocus
          : fallback;
      target?.focus();
    }
    root.inert = true;

    let cancelled = false;
    void Promise.allSettled(root.getAnimations({ subtree: true }).map((a) => a.finished)).then(
      () => {
        if (!cancelled) onExited();
      },
    );
    return () => {
      cancelled = true;
    };
  }, [exiting, onExited]);

  return (
    <section
      {...bannerBem({ modifiers: { error: banner.tone === "error" } })}
      ref={rootRef}
      aria-label={copy.banner}
      data-exiting={exiting || undefined}
    >
      <div {...bannerBem({ element: "clip" })}>
        <div {...bannerBem({ element: "content" })}>
          <div {...bannerBem({ element: "body" })}>
            {banner.icon && (
              <span {...bannerBem({ element: "icon" })}>
                <MdSymbol registered>{banner.icon}</MdSymbol>
              </span>
            )}
            <p {...bannerBem({ element: "message" })}>{banner.message}</p>
          </div>
          <div {...bannerBem({ element: "actions" })}>
            {(banner.actions.length ? banner.actions : [{ label: copy.dismiss }]).map(
              (action, index) => (
                <Button
                  // Buttons keep their order for the banner's lifetime.
                  key={index}
                  color="text"
                  onClick={() => dispatch(bannerActioned({ id: banner.id, index }))}
                >
                  {action.label}
                </Button>
              ),
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Shows the first queued banner below the top app bar. Mount it once in the layout's scroller,
 * between the app bar and the main content; it renders nothing until hydration and while no banner
 * is queued. It sets `--banner-block-size` on the scroller for sticky scroll padding.
 */
export function BannerHost() {
  const hydrated = useHydrated();
  const queuedBanner = useAppSelector(selectQueuedBanner);
  const banner = hydrated ? queuedBanner : undefined;
  const [announcement, setAnnouncement] = useState<BannerMessage | null>(null);
  const [displayed, setDisplayed] = useState<BannerMessage>();
  const [exiting, setExiting] = useState(false);
  const finishExit = useCallback(() => {
    setDisplayed(undefined);
    setExiting(false);
  }, []);
  // A sticky banner covers the top of the scroller, so share its height for scroll padding.
  const hostRef = useCallback((host: HTMLDivElement | null) => {
    const scroller = host?.parentElement;
    if (!host || !scroller) return undefined;

    const observer = new ResizeObserver(() => {
      scroller.style.setProperty("--banner-block-size", `${host.getBoundingClientRect().height}px`);
    });
    observer.observe(host);
    return () => {
      observer.disconnect();
      scroller.style.removeProperty("--banner-block-size");
    };
  }, []);

  if (!displayed && banner) {
    setDisplayed(banner);
  } else if (displayed && displayed.id !== banner?.id && !exiting) {
    setExiting(true);
  }

  return (
    <div className="banner-host" ref={hostRef}>
      <output {...bannerBem({ element: "announcement" })} aria-live="polite" aria-atomic="true">
        {banner && announcement?.id === banner.id && (
          <span key={announcement.id}>{announcement.message}</span>
        )}
      </output>
      {displayed && (
        <Banner
          key={displayed.id}
          banner={displayed}
          announce={setAnnouncement}
          exiting={exiting}
          onExited={finishExit}
        />
      )}
    </div>
  );
}
