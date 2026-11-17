/* Speak nav: drawer + instant section jumps (no mid-page animation scrub) */
(function () {
  const JUMP_OFFSET = 96;

  function getNavOffset() {
    const header = document.querySelector(".underlay-nav__header");
    const bar = document.querySelector("[data-nav-bar-height]");
    const headerH = header ? header.getBoundingClientRect().height : 0;
    const barH = bar ? bar.getBoundingClientRect().height : 0;
    return Math.max(JUMP_OFFSET, Math.ceil(Math.max(headerH, barH)) + 20);
  }

  function resolveHashTarget(hash) {
    if (!hash || hash === "#") return null;
    const id = decodeURIComponent(hash.replace(/^#/, "")).trim();
    if (!id) return null;
    try {
      return document.getElementById(id) || document.querySelector(hash);
    } catch (_) {
      return null;
    }
  }

  function jumpAnchor(target) {
    if (!target) return null;
    if (target.id === "approach" || target.hasAttribute("data-our-approach")) {
      return target.querySelector(".oa-section-head") || target.querySelector(".oa-section") || target;
    }
    return target;
  }

  function jumpToTarget(target, { updateHash = true, retries = 0 } = {}) {
    if (!target) return;

    const anchor = jumpAnchor(target);
    const offset = -getNavOffset();
    const lenis = window.lenis;

    if (lenis && typeof lenis.scrollTo === "function") {
      lenis.scrollTo(anchor, {
        offset,
        immediate: true,
        force: true,
        lock: true,
      });
    } else {
      const top = anchor.getBoundingClientRect().top + window.pageYOffset + offset;
      window.scrollTo(0, Math.max(0, top));
    }

    if (typeof gsap !== "undefined" && gsap.ScrollTrigger) {
      gsap.ScrollTrigger.update();
      requestAnimationFrame(() => gsap.ScrollTrigger.update());
    }

    if (updateHash && target.id) {
      const next = "#" + target.id;
      if (history.replaceState) history.replaceState(null, "", next);
      else window.location.hash = next;
    }

    // Approach mounts lazily / resizes after pin refresh — snap again until stable
    const isApproach = target.id === "approach" || target.hasAttribute("data-our-approach");
    if (isApproach && retries < 10) {
      window.setTimeout(() => {
        const head = jumpAnchor(target);
        const top = head.getBoundingClientRect().top;
        const need = getNavOffset();
        if (Math.abs(top - need) > 10) {
          jumpToTarget(target, { updateHash: false, retries: retries + 1 });
        }
      }, retries === 0 ? 60 : 140);
    }
  }

  function shouldHandleAnchor(anchor) {
    if (!anchor || anchor.hasAttribute("data-cal-link") || anchor.hasAttribute("data-speak-contact")) return false;
    const href = anchor.getAttribute("href") || "";
    if (!href.startsWith("#") || href === "#") return false;
    if (anchor.hasAttribute("data-no-instant-jump")) return false;
    return !!resolveHashTarget(href);
  }

  function initSpeakNav() {
    const toggle = document.querySelector(".speak-menu-toggle");
    const drawer = document.querySelector("#speak-menu-drawer");
    const mqDesktop = window.matchMedia("(min-width: 1200px)");

    function setOpen(open) {
      if (!toggle || !drawer) return;
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      document.documentElement.classList.toggle("speak-menu-open", open);
      drawer.hidden = !open;
      if (window.lenis) {
        if (open) window.lenis.stop();
        else window.lenis.start();
      }
    }

    function close() {
      setOpen(false);
    }

    if (toggle && drawer) {
      toggle.addEventListener("click", () => {
        const open = toggle.getAttribute("aria-expanded") !== "true";
        setOpen(open);
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") close();
      });

      drawer.addEventListener("click", (e) => {
        if (e.target === drawer) close();
      });

      function onBreakpoint() {
        if (mqDesktop.matches) close();
      }

      if (mqDesktop.addEventListener) mqDesktop.addEventListener("change", onBreakpoint);
      else mqDesktop.addListener(onBreakpoint);
    }

    document.addEventListener(
      "click",
      (e) => {
        const anchor = e.target.closest && e.target.closest('a[href^="#"]');
        if (!anchor || !shouldHandleAnchor(anchor)) return;

        const target = resolveHashTarget(anchor.getAttribute("href"));
        if (!target) return;

        e.preventDefault();
        e.stopPropagation();
        close();
        jumpToTarget(target);
      },
      true
    );

    document.querySelectorAll('[data-back-to-top="button"]').forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        const lenis = window.lenis;
        if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
        else window.scrollTo(0, 0);
        if (typeof gsap !== "undefined" && gsap.ScrollTrigger) gsap.ScrollTrigger.update();
        if (history.replaceState) history.replaceState(null, "", window.location.pathname + window.location.search);
      });
    });

    // Re-snap Approach after lazy mount / layout shifts
    window.addEventListener("speak:layout", () => {
      if (window.location.hash !== "#approach") return;
      const target = resolveHashTarget("#approach");
      if (target) jumpToTarget(target, { updateHash: false, retries: 0 });
    });

    const initial = resolveHashTarget(window.location.hash);
    if (initial) {
      requestAnimationFrame(() => {
        jumpToTarget(initial, { updateHash: false });
        setTimeout(() => jumpToTarget(initial, { updateHash: false }), 160);
        setTimeout(() => jumpToTarget(initial, { updateHash: false }), 480);
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSpeakNav);
  } else {
    initSpeakNav();
  }
})();
