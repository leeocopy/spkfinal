import { createRoot } from "react-dom/client";
import GravityStars from "./ui/gravity-stars";

function mount() {
  const isMobile = typeof window !== "undefined" && window.matchMedia("(max-width: 991px)").matches;
  const cmsNet = ((window as Window & { SPEAK_CMS?: any }).SPEAK_CMS?.networking) || {};
  const eyebrow = cmsNet.eyebrow || "Networking";
  const titleLines = String(cmsNet.title || "Where professionals\nmeet in English").split(/\r?\n/);
  const copy =
    cmsNet.copy ||
    "Speak Events create space for meaningful professional exchanges — ideas, introductions and conversations that continue beyond the room.";
  const ctaText = cmsNet.ctaText || "Join the next gathering";
  const ctaHref = cmsNet.ctaHref || "mailto:Contact@speak.ma?subject=Networking%20-%20SPEAK";

  document.querySelectorAll<HTMLElement>("[data-gravity-networking]").forEach((el) => {
    if (el.dataset.mounted === "true") return;
    el.dataset.mounted = "true";
    createRoot(el).render(
      <GravityStars
        className="gs-fill"
        color="#C3C3C2"
        connect={!isMobile}
        connectDistance={120}
        count={isMobile ? 55 : 240}
        tint={0.35}
        glow={isMobile ? 3.2 : 4.8}
        gravity={isMobile ? 0 : 0.9}
      >
        <div className="networking-panel">
          <span className="networking-eyebrow">{eyebrow}</span>
          <h2 className="networking-title">
            {titleLines.map((line, idx) => (
              <span key={idx}>
                {idx > 0 && <br />}
                {line}
              </span>
            ))}
          </h2>
          <div className="networking-rule" aria-hidden="true" />
          <p className="networking-copy">{copy}</p>
          <a
            className="networking-cta"
            href={ctaHref}
            data-interactive=""
          >
            {ctaText}
          </a>
        </div>
      </GravityStars>
    );
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mount);
} else {
  mount();
}
