import { useEffect, useRef } from "react";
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
  const wrapRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const wordRef = useRef<HTMLHeadingElement>(null);
  const frontRef = useRef<HTMLDivElement>(null);
  const darkRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const pin = pinRef.current;
    const word = wordRef.current;
    const front = frontRef.current;
    const dark = darkRef.current;
    if (!wrap || !pin || !word || !front || !dark) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return;

    let raf = 0;
    let isVisible = true;
    let lastP = -1;

    const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

    const paint = () => {
      raf = 0;
      const travel = Math.max(1, wrap.offsetHeight - pin.offsetHeight);
      const top = wrap.getBoundingClientRect().top;
      const p = clamp01(-top / travel);
      if (Math.abs(p - lastP) < 0.0005) return;
      lastP = p;

      // Smooth cubic ease-in-out for the zoom through "Speak"
      const t = clamp01(p / 0.85);
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      // GPU-only exponential zoom (1x -> 26x) aimed into the dark ink of the word
      const scale = Math.pow(26, eased);
      const rot = -3.5 * Math.sin(t * Math.PI);
      const shiftX = -4 * eased;
      word.style.transform = `translate3d(${shiftX}%, 0, 0) scale3d(${scale.toFixed(3)}, ${scale.toFixed(3)}, 1) rotate(${rot.toFixed(2)}deg)`;

      // Fade eyebrow, support & scroll cue out quickly at the start
      const frontAlpha = 1 - clamp01(p / 0.24);
      front.style.opacity = frontAlpha.toFixed(3);
      front.style.transform = `translate3d(0, ${(-18 * (1 - frontAlpha)).toFixed(1)}px, 0)`;

      // Seamless transition into #1c1c1b dark background in final 35% of zoom
      const darkAlpha = clamp01((p - 0.52) / 0.34);
      dark.style.opacity = darkAlpha.toFixed(3);
    };

    const schedule = () => {
      if (!raf && isVisible) {
        raf = requestAnimationFrame(paint);
      }
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible) schedule();
      },
      { rootMargin: "100px 0px" }
    );
    io.observe(wrap);

    window.addEventListener("scroll", schedule, { passive: true });
    paint();

    return () => {
      io.disconnect();
      window.removeEventListener("scroll", schedule);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const cmsHero = ((window as Window & { SPEAK_CMS?: any }).SPEAK_CMS?.hero) || {};
  const heroWord = cmsHero.word || "Speak";
  const heroEyebrow = cmsHero.eyebrow || "English for the way business moves";
  const heroSupport = cmsHero.support || "English Happens!";
  const heroScroll = cmsHero.scrollLabel || "Enter ↓";

  return (
    <section
      ref={wrapRef}
      className="speak-mobile-portal"
      data-hero-mode="mobile-portal"
      aria-label={heroWord}
    >
      <div ref={pinRef} className="speak-mobile-portal__pin">
        <div ref={frontRef} className="speak-mobile-portal__front">
          <p className="speak-mobile-hero__eyebrow">{heroEyebrow}</p>
          <p className="speak-mobile-hero__support">{heroSupport}</p>
          <span className="speak-mobile-hero__scroll" aria-hidden="true">{heroScroll}</span>
        </div>
        <h1 ref={wordRef} className="speak-mobile-portal__word">{heroWord}</h1>
        <div ref={darkRef} className="speak-mobile-portal__dark" aria-hidden="true" />
      </div>
    </section>
  );
}

function Hero() {
  if (isMobileViewport() || isIOS()) {
    return <MobileHero />;
  }
  const cmsHero = ((window as Window & { SPEAK_CMS?: any }).SPEAK_CMS?.hero) || {};
  const heroWord = cmsHero.word || "Speak";
  const heroFocus = cmsHero.focusChar || "e";
  const heroEyebrow = cmsHero.eyebrow || "English for the way business moves";
  const heroSupport = cmsHero.support || "English Happens!";
  const heroScroll = cmsHero.scrollLabel || "Enter ↓";
  const fontFamily = resolveFont();
  return (
    <GlyphPortal
      word={heroWord}
      focusChar={heroFocus}
      fontFamily={fontFamily}
      fontWeight={500}
      scrollLength={2.55}
      interactive={false}
      annotations={false}
      enterLabel={`Enter ${heroWord}`}
      className="speak-glyph-portal"
      style={{ ...SPEAK_STYLE, fontFamily }}
      background={fieldBackground}
      front={
        <>
          <p data-speak-eyebrow="">{heroEyebrow}</p>
          <p data-speak-support="">{heroSupport}</p>
          <span data-speak-scroll="">{heroScroll}</span>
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
