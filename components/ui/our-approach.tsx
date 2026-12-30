"use client";

import { useState, useRef, useEffect } from "react";

declare global {
  interface Window {
    gsap?: any;
    ScrollTrigger?: any;
  }
}

export default function OurApproach() {
  const sectionRef = useRef<HTMLElement>(null);
  const pyramidRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<string | null>(null);

  useEffect(() => {
    let ctx: any;
    let cancelled = false;

    const setupScrollAnimation = () => {
      if (cancelled) return false;
      if (typeof window === "undefined" || !window.gsap || !window.ScrollTrigger) {
        return false;
      }

      const gsap = window.gsap;
      const ScrollTrigger = window.ScrollTrigger;
      gsap.registerPlugin(ScrollTrigger);

      const section = sectionRef.current;
      const pyramid = pyramidRef.current;
      if (!section || !pyramid) return false;

      const tier1 = pyramid.querySelector(".oa-tier-situations");
      const tier2 = pyramid.querySelector(".oa-tier-practice");
      const tier3 = pyramid.querySelector(".oa-tier-confidence");

      if (!tier1 || !tier2 || !tier3) return false;

      ctx = gsap.context(() => {
        gsap.set(tier1, { y: 35, opacity: 0, scale: 0.94, transformOrigin: "50% 90%" });
        gsap.set(tier2, { y: 28, opacity: 0, scale: 0.92, transformOrigin: "50% 60%" });
        gsap.set(tier3, { y: 20, opacity: 0, scale: 0.88, transformOrigin: "50% 30%" });

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: pyramid,
            start: "top 80%",
            end: "center 50%",
            scrub: 0.75,
            invalidateOnRefresh: true,
          },
        });

        tl.to(tier1, { y: 0, opacity: 1, scale: 1, ease: "power2.out", duration: 1 })
          .to(tier2, { y: 0, opacity: 1, scale: 1, ease: "power2.out", duration: 1 }, "-=0.45")
          .to(tier3, { y: 0, opacity: 1, scale: 1, ease: "power2.out", duration: 1 }, "-=0.45");
      }, section);

      return true;
    };

    if (!setupScrollAnimation()) {
      const interval = setInterval(() => {
        if (setupScrollAnimation()) clearInterval(interval);
      }, 80);
      return () => {
        cancelled = true;
        clearInterval(interval);
        ctx?.revert?.();
      };
    }

    return () => {
      cancelled = true;
      ctx?.revert?.();
    };
  }, []);

  const cms = (typeof window !== "undefined" && (window as any).SPEAK_CMS?.ourApproach) || {};
  const eyebrow = cms.eyebrow || "Method";
  const title = cms.title || "Our Approach";
  const logoImage = cms.logoImage || "./images/brand/speak-logo-ribbons.png";
  const quote =
    cms.quote ||
    "We kept seeing the same pattern — professionals with real potential held back by English that works in theory but fails in meetings, presentations and negotiations. Speak exists to align practice, confidence and real business conversations into one clear path.";
  const attributionName = cms.attributionName || "Speak";
  const attributionRole = cms.attributionRole || "Corporate English & Professional Experiences";
  const tiers = Array.isArray(cms.tiers) && cms.tiers.length >= 3 ? cms.tiers : [
    { title: "01 · SITUATIONS", line1: "Meetings, pitches & negotiations", line2: "where English must work" },
    { title: "02 · PRACTICE", line1: "Coaching, workshops & events", line2: "built around real work" },
    { title: "03 · CONFIDENCE", line1: "Presence, clarity", line2: "& precision" },
  ];

  return (
    <section
      ref={sectionRef}
      className="oa-section"
      style={{ fontFamily: "'DM Sans', sans-serif" }}
      aria-label={title}
    >
      <header className="oa-section-head">
        <p className="oa-section-eyebrow">{eyebrow}</p>
        <h2 className="oa-section-title">{title}</h2>
      </header>

      <div className="oa-inner">
        {/* Logo & Quote Block */}
        <div className="oa-text-block">
          <div className="oa-portrait oa-portrait--logo">
            <img
              src={logoImage}
              alt={attributionName}
              className="oa-portrait-img oa-portrait-img--logo"
              decoding="async"
              width={420}
              height={420}
            />
          </div>

          <div className="oa-quote">
            <span className="oa-quote-mark" aria-hidden="true">
              {"\u201C"}
            </span>

            <p className="oa-quote-text">{quote}</p>

            <div className="oa-attr">
              <p>{attributionName}</p>
              <p>{attributionRole}</p>
            </div>
          </div>
        </div>

        {/* Pyramid with all text strictly inside each tier */}
        <div ref={pyramidRef} className="oa-pyramid-wrap">
          <svg
            className="oa-pyramid-svg"
            viewBox="0 0 100 100"
            fill="none"
            role="img"
            aria-label="Speak approach pyramid: Situations, Practice, Confidence"
          >
            <defs>
              <linearGradient id="oa-tier-base" x1="50" y1="67" x2="50" y2="98" gradientUnits="userSpaceOnUse">
                <stop stopColor="#303030" stopOpacity="0.88" />
                <stop offset="1" stopColor="#141414" stopOpacity="0.96" />
              </linearGradient>
              <linearGradient id="oa-tier-mid" x1="50" y1="35" x2="50" y2="67" gradientUnits="userSpaceOnUse">
                <stop stopColor="#484848" stopOpacity="0.9" />
                <stop offset="1" stopColor="#1e1e1e" stopOpacity="0.96" />
              </linearGradient>
              <linearGradient id="oa-tier-top" x1="50" y1="4" x2="50" y2="35" gradientUnits="userSpaceOnUse">
                <stop stopColor="#6c6c6c" stopOpacity="0.94" />
                <stop offset="1" stopColor="#2c2c2c" stopOpacity="0.96" />
              </linearGradient>
            </defs>

            {/* TIER 1: Situations (Bottom) */}
            <g
              className="oa-tier-group oa-tier-situations"
              data-tier="situations"
              onMouseEnter={() => setHovered("situations")}
              onMouseLeave={() => setHovered(null)}
              onClick={() => setHovered("situations")}
              tabIndex={0}
              role="button"
              aria-label={tiers[0].title}
            >
              <polygon
                points="5,98 95,98 80,67 20,67"
                fill="url(#oa-tier-base)"
                stroke="white"
                strokeWidth={hovered === "situations" ? 0.65 : 0.35}
                strokeOpacity={hovered === "situations" ? 0.95 : 0.45}
                className="oa-pyramid-tier"
              />
              <text
                x="50"
                y="77"
                textAnchor="middle"
                fill="#ffffff"
                fillOpacity="0.98"
                fontFamily="DM Sans, sans-serif"
                fontSize="4.0"
                fontWeight="700"
                letterSpacing="0.06em"
                style={{ pointerEvents: "none" }}
              >
                {tiers[0].title}
              </text>
              <text
                x="50"
                y="85"
                textAnchor="middle"
                fill="#ffffff"
                fillOpacity="0.75"
                fontFamily="DM Sans, sans-serif"
                fontSize="2.1"
                fontWeight="400"
                letterSpacing="0.01em"
                style={{ pointerEvents: "none" }}
              >
                {tiers[0].line1}
              </text>
              <text
                x="50"
                y="90.5"
                textAnchor="middle"
                fill="#ffffff"
                fillOpacity="0.75"
                fontFamily="DM Sans, sans-serif"
                fontSize="2.1"
                fontWeight="400"
                letterSpacing="0.01em"
                style={{ pointerEvents: "none" }}
              >
                {tiers[0].line2}
              </text>
            </g>

            {/* TIER 2: Practice (Middle) */}
            <g
              className="oa-tier-group oa-tier-practice"
              data-tier="practice"
              onMouseEnter={() => setHovered("practice")}
              onMouseLeave={() => setHovered(null)}
              onClick={() => setHovered("practice")}
              tabIndex={0}
              role="button"
              aria-label={tiers[1].title}
            >
              <polygon
                points="20,67 80,67 65,35 35,35"
                fill="url(#oa-tier-mid)"
                stroke="white"
                strokeWidth={hovered === "practice" ? 0.65 : 0.35}
                strokeOpacity={hovered === "practice" ? 0.95 : 0.45}
                className="oa-pyramid-tier"
              />
              <text
                x="50"
                y="46"
                textAnchor="middle"
                fill="#ffffff"
                fillOpacity="0.98"
                fontFamily="DM Sans, sans-serif"
                fontSize="3.6"
                fontWeight="700"
                letterSpacing="0.06em"
                style={{ pointerEvents: "none" }}
              >
                {tiers[1].title}
              </text>
              <text
                x="50"
                y="53.5"
                textAnchor="middle"
                fill="#ffffff"
                fillOpacity="0.78"
                fontFamily="DM Sans, sans-serif"
                fontSize="2.0"
                fontWeight="400"
                letterSpacing="0.01em"
                style={{ pointerEvents: "none" }}
              >
                {tiers[1].line1}
              </text>
              <text
                x="50"
                y="58.5"
                textAnchor="middle"
                fill="#ffffff"
                fillOpacity="0.78"
                fontFamily="DM Sans, sans-serif"
                fontSize="2.0"
                fontWeight="400"
                letterSpacing="0.01em"
                style={{ pointerEvents: "none" }}
              >
                {tiers[1].line2}
              </text>
            </g>

            {/* TIER 3: Confidence (Top) */}
            <g
              className="oa-tier-group oa-tier-confidence"
              data-tier="confidence"
              onMouseEnter={() => setHovered("confidence")}
              onMouseLeave={() => setHovered(null)}
              onClick={() => setHovered("confidence")}
              tabIndex={0}
              role="button"
              aria-label={tiers[2].title}
            >
              <polygon
                points="35,35 65,35 50,4"
                fill="url(#oa-tier-top)"
                stroke="white"
                strokeWidth={hovered === "confidence" ? 0.65 : 0.35}
                strokeOpacity={hovered === "confidence" ? 0.95 : 0.45}
                className="oa-pyramid-tier"
              />
              <text
                x="50"
                y="20.5"
                textAnchor="middle"
                fill="#ffffff"
                fillOpacity="0.98"
                fontFamily="DM Sans, sans-serif"
                fontSize="1.8"
                fontWeight="700"
                letterSpacing="0.02em"
                textLength="14.2"
                lengthAdjust="spacingAndGlyphs"
                style={{ pointerEvents: "none" }}
              >
                {tiers[2].title}
              </text>
              <text
                x="50"
                y="25.8"
                textAnchor="middle"
                fill="#ffffff"
                fillOpacity="0.82"
                fontFamily="DM Sans, sans-serif"
                fontSize="1.45"
                fontWeight="400"
                letterSpacing="0.01em"
                style={{ pointerEvents: "none" }}
              >
                {tiers[2].line1}
              </text>
              <text
                x="50"
                y="29.5"
                textAnchor="middle"
                fill="#ffffff"
                fillOpacity="0.82"
                fontFamily="DM Sans, sans-serif"
                fontSize="1.45"
                fontWeight="400"
                letterSpacing="0.01em"
                style={{ pointerEvents: "none" }}
              >
                {tiers[2].line2}
              </text>
            </g>
          </svg>
        </div>
      </div>
    </section>
  );
}
