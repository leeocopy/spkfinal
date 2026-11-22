import { createRoot } from "react-dom/client";
import GlyphPortal from "./ui/glyph-portal";

/** Match site --dark-bg so the portal exit blends into sticky-title. */
const SPEAK_DARK = "#1c1c1b";

const SPEAK_FONT = '"Garet", Arial, sans-serif';

const SPEAK_STYLE = {
  "--gp-paper": "#ffffff",
  "--gp-ink": "#000000",
  "--gp-field": SPEAK_DARK,
  "--gp-foreground": "#ffffff",
  fontFamily: SPEAK_FONT,
} as const;

const fieldBackground = (
  <div
    data-gp-default-field=""
    style={{
      position: "absolute",
      inset: 0,
      transform: "scale(var(--gp-field-scale,1))",
      background: [
        "radial-gradient(circle at 16% 10%, rgba(195,195,194,0.14), transparent 36%)",
        "radial-gradient(circle at 84% 22%, rgba(255,255,255,0.06), transparent 30%)",
        "radial-gradient(circle at 50% 80%, rgba(28,28,27,0.95), transparent 48%)",
        `linear-gradient(145deg, ${SPEAK_DARK} 0%, #313130 48%, ${SPEAK_DARK} 100%)`,
      ].join(", "),
    }}
  />
);

function resolveFont() {
  try {
    if (document.fonts?.check?.('500 100px "Garet"', "Speak")) {
      return SPEAK_FONT;
    }
  } catch {
    /* fall through */
  }
  return SPEAK_FONT;
}

type LenisLike = {
  resize?: () => void;
  scrollTo?: (v: number, opts?: object) => void;
  scroll?: number;
};

function getLenis() {
  return (window as Window & { lenis?: LenisLike }).lenis;
}

function syncScrollSystems() {
  getLenis()?.resize?.();
  (window as Window & { ScrollTrigger?: { refresh: () => void } }).ScrollTrigger?.refresh?.();
}

function resetToPortalStart() {
  const lenis = getLenis();
  if (lenis?.scrollTo) lenis.scrollTo(0, { immediate: true });
  else window.scrollTo(0, 0);
}

function maybeResetToPortalStart() {
  if (window.location.hash) return;
  const lenis = getLenis();
  const y =
    typeof lenis?.scroll === "number"
      ? lenis.scroll
      : window.scrollY || document.documentElement.scrollTop || 0;
  if (y > 24) return;
  resetToPortalStart();
}

function isIOS() {
  try {
    return !!(window as Window & { __speakIsIOS?: boolean }).__speakIsIOS
      || /iPad|iPhone|iPod/.test(navigator.userAgent)
      || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  } catch {
    return false;
  }
}

const IOS_SCROLL_LENGTH = 1.85;

/**
 * Safari CSS sticky is unreliable for the glyph portal.
 * Drive the same zoom with ScrollTrigger pin + forced progress.
 */
function setupIOSHeroPin(host: HTMLElement) {
  const gsap = (window as Window & { gsap?: any }).gsap;
  const ScrollTrigger = (window as Window & { ScrollTrigger?: any }).ScrollTrigger;
  if (!gsap || !ScrollTrigger) return;

  let tries = 0;
  const timer = window.setInterval(() => {
    tries += 1;
    const portal = host.querySelector<HTMLElement>(".speak-glyph-portal");
    if (!portal) {
      if (tries > 50) window.clearInterval(timer);
      return;
    }
    if (portal.dataset.gpIosPin === "true") {
      window.clearInterval(timer);
      return;
    }
    // Wait until portal measured; force motion on so paint styles apply
    if (portal.dataset.gpReady !== "true") {
      if (tries > 50) window.clearInterval(timer);
      return;
    }

    window.clearInterval(timer);
    portal.dataset.gpIosPin = "true";
    portal.dataset.gpMotion = "on";
    portal.dataset.gpForcedProgress = "0";

    const pinEl = portal.querySelector<HTMLElement>("[data-gp-pin]");
    const height = pinEl?.offsetHeight || window.innerHeight;

    ScrollTrigger.create({
      id: "speak-ios-hero",
      trigger: portal,
      start: "top top",
      end: () => "+=" + Math.round(height * IOS_SCROLL_LENGTH),
      pin: true,
      pinSpacing: true,
      scrub: 0.4,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (self: { progress: number }) => {
        portal.dataset.gpForcedProgress = String(self.progress);
        // Kick portal RAF listeners
        window.dispatchEvent(new Event("scroll"));
      },
      onRefresh: (self: { progress: number }) => {
        portal.dataset.gpForcedProgress = String(self.progress);
      },
    });

    ScrollTrigger.refresh();
  }, 80);
}

function isMobileViewport() {
  try {
    return window.matchMedia("(max-width: 991px)").matches;
  } catch {
    return false;
  }
}

function MobileHero() {
  return (
    <section className="speak-mobile-hero" data-hero-mode="static" aria-label="Speak">
      <p className="speak-mobile-hero__eyebrow">English for the way business moves</p>
      <h1 className="speak-mobile-hero__word">Speak</h1>
      <p className="speak-mobile-hero__support">English Happens!</p>
      <span className="speak-mobile-hero__scroll" aria-hidden="true">Enter ↓</span>
    </section>
  );
}

function Hero() {
  if (isMobileViewport() || isIOS()) {
    return <MobileHero />;
  }
  const fontFamily = resolveFont();
  return (
    <GlyphPortal
      word="Speak"
      focusChar="e"
      fontFamily={fontFamily}
      fontWeight={500}
      scrollLength={2.55}
      interactive={false}
      annotations={false}
      enterLabel="Enter Speak"
      className="speak-glyph-portal"
      style={{ ...SPEAK_STYLE, fontFamily }}
      background={fieldBackground}
      front={
        <>
          <p data-speak-eyebrow="">English for the way business moves</p>
          <p data-speak-support="">English Happens!</p>
          <span data-speak-scroll="">Enter ↓</span>
        </>
      }
    >
      <div data-speak-inside-empty="" aria-hidden="true" />
    </GlyphPortal>
  );
}

function mount() {
  document.querySelectorAll<HTMLElement>("[data-glyph-hero]").forEach((el) => {
    if (el.dataset.mounted === "true") return;
    el.dataset.mounted = "true";
    const lightMobile = isMobileViewport() || isIOS();
    const render = () => {
      createRoot(el).render(<Hero />);
      if (lightMobile) {
        // Mobile / iOS uses lightweight static hero — no GSAP pin, no SVG clipPath zoom storm
        requestAnimationFrame(() => {
          setTimeout(syncScrollSystems, 120);
        });
        return;
      }
      requestAnimationFrame(() => {
        maybeResetToPortalStart();
        setTimeout(syncScrollSystems, 120);
        setTimeout(() => {
          syncScrollSystems();
          maybeResetToPortalStart();
        }, 600);
      });
    };
    if (lightMobile) {
      render();
    } else if (document.fonts?.ready) {
      void document.fonts.ready.then(render, render);
    } else {
      render();
    }
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mount);
} else {
  mount();
}
