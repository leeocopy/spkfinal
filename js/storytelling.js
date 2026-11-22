/* ============================================================
   STORYTELLING — Scroll Text Highlight Controller
   Desktop: pins section while words illuminate
   Mobile: no pin — photo and text scroll normally; text still highlights
   ============================================================ */

(function () {
  function initStorytelling() {
    const section = document.querySelector(".storytelling-section");
    if (!section) return;

    if (section.dataset.initialized === "true") return;
    section.dataset.initialized = "true";

    const descEl = section.querySelector(".storytelling-desc");
    if (!descEl) return;

    const pElements = descEl.querySelectorAll("p");
    if (pElements.length > 0) {
      pElements.forEach((p) => {
        const words = p.textContent.trim().split(/\s+/).filter(Boolean);
        p.innerHTML = words
          .map((word) => `<span class="originkit-word">${word}</span>`)
          .join(" ");
      });
    } else {
      const rawText = descEl.textContent.trim();
      const words = rawText.split(/\s+/).filter(Boolean);
      descEl.innerHTML = words
        .map((word) => `<span class="originkit-word">${word}</span>`)
        .join(" ");
    }

    const targets = descEl.querySelectorAll(".originkit-word");

    if (typeof gsap === "undefined" || typeof ScrollTrigger === "undefined") {
      targets.forEach((t) => (t.style.color = "#FFFFFF"));
      return;
    }

    gsap.registerPlugin(ScrollTrigger);
    gsap.set(targets, { color: "rgba(255, 255, 255, 0.18)" });

    const mm = gsap.matchMedia();

    // Desktop: pinned reveal
    mm.add("(min-width: 992px)", () => {
      const tl = gsap.timeline();
      tl.to(targets, {
        color: "#FFFFFF",
        stagger: 0.1,
        ease: "none",
      });

      const st = ScrollTrigger.create({
        trigger: section,
        start: "top top",
        end: () => "+=" + Math.round(window.innerHeight * 1.8),
        pin: true,
        pinSpacing: true,
        scrub: 0.3,
        anticipatePin: 1,
        animation: tl,
      });

      return () => {
        st.kill();
        tl.kill();
        gsap.set(targets, { color: "rgba(255, 255, 255, 0.18)" });
      };
    });

    function refreshPinnedStory() {
      if (typeof ScrollTrigger !== "undefined") ScrollTrigger.refresh();
      if (window.lenis && window.lenis.resize) window.lenis.resize();
    }
    window.addEventListener("speak:layout", refreshPinnedStory);
    setTimeout(refreshPinnedStory, 200);
    setTimeout(refreshPinnedStory, 700);

    // Mobile / tablet: no pin — softer highlight, less scrub jitter
    mm.add("(max-width: 991px)", () => {
      section.style.position = "relative";
      section.style.height = "auto";
      // Kill leftover pin-spacers if a breakpoint flip left one behind
      document.querySelectorAll(".pin-spacer").forEach((spacer) => {
        if (spacer.contains(section) || spacer.querySelector?.(".storytelling-section")) {
          spacer.style.height = "auto";
        }
      });

      const tl = gsap.timeline();
      tl.to(targets, {
        color: "#FFFFFF",
        stagger: 0.05,
        ease: "none",
      });

      const st = ScrollTrigger.create({
        trigger: section,
        start: "top 75%",
        end: "bottom 55%",
        scrub: 0.75,
        pin: false,
        pinSpacing: false,
        anticipatePin: 0,
        animation: tl,
        invalidateOnRefresh: true,
      });

      return () => {
        st.kill();
        tl.kill();
        gsap.set(targets, { color: "rgba(255, 255, 255, 0.18)" });
      };
    });

    setTimeout(() => {
      ScrollTrigger.refresh();
      if (window.lenis && window.lenis.resize) window.lenis.resize();
    }, 300);

    let lastInnerWidth = window.innerWidth;
    window.addEventListener("resize", () => {
      if (window.innerWidth <= 991 && Math.abs(window.innerWidth - lastInnerWidth) < 8) return;
      lastInnerWidth = window.innerWidth;
      ScrollTrigger.refresh();
      if (window.lenis && window.lenis.resize) window.lenis.resize();
    }, { passive: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initStorytelling);
  } else {
    initStorytelling();
  }
})();
