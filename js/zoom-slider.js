/* ============================================================
   ZOOM SLIDER — Kinetic Perspective Controller
   - Continuous edge-to-edge spanning (no black void / gaps)
   - Responsive across mobile, tablet, laptop, and 4K desktop
   - Responsive ScrollTrigger pin animation on desktop & mobile
   - Direct-manipulation horizontal touch drag + prev/next buttons
   ============================================================ */

(function () {
  function initZoomSlider() {
    const section = document.querySelector(".zoom-slider-section");
    if (!section) return;

    if (section.dataset.initialized === "true") return;
    section.dataset.initialized = "true";

    const strip = section.querySelector(".zoom-slider-strip");
    if (!strip) return;

    // Get original cards before cloning
    const rawCards = Array.from(strip.querySelectorAll(".zoom-slider-card:not([data-cloned])"));
    const originalCount = rawCards.length;
    if (!originalCount) return;

    // Enough clones for seamless loop without packing a wall of frames
    const targetCount = Math.max(originalCount * 3, 12);
    while (strip.querySelectorAll(".zoom-slider-card").length < targetCount) {
      rawCards.forEach((c) => {
        const clone = c.cloneNode(true);
        clone.setAttribute("data-cloned", "true");
        strip.appendChild(clone);
      });
    }

    const cards = Array.from(strip.querySelectorAll(".zoom-slider-card"));
    const totalCards = cards.length;

    const prevBtn = section.querySelector("[data-slider-prev]");
    const nextBtn = section.querySelector("[data-slider-next]");
    const counterEl = section.querySelector(".zoom-slider-counter");

    const MOBILE_BREAKPOINT = 640;
    const TABLET_BREAKPOINT = 1024;
    const LAPTOP_BREAKPOINT = 1440;
    const LERP_FACTOR = 0.22;
    const DRAG_LERP_FACTOR = 0.28;
    const MOMENTUM_FRICTION = 0.92;
    const MIN_MOMENTUM = 0.1;

    let viewportWidth = window.innerWidth;
    let viewportHeight = window.innerHeight;
    let isMobile = viewportWidth <= MOBILE_BREAKPOINT;
    let isTablet = viewportWidth > MOBILE_BREAKPOINT && viewportWidth <= TABLET_BREAKPOINT;

    // Original kinetic perspective — larger frames, wider step = fewer on screen
    const CARD_ASPECT = 3 / 4;
    let cardWidthMin, cardWidthMax, cardHeightMax, cardHeightMin, cardStep, bottomInset;

    function updateDimensions() {
      viewportWidth = window.innerWidth;
      viewportHeight = window.innerHeight;
      isMobile = viewportWidth <= MOBILE_BREAKPOINT;
      isTablet = viewportWidth > MOBILE_BREAKPOINT && viewportWidth <= TABLET_BREAKPOINT;

      if (isMobile) {
        cardHeightMax = Math.min(Math.round(viewportHeight * 0.56), 400);
        cardHeightMin = Math.round(cardHeightMax * 0.55);
        cardWidthMax = Math.round(cardHeightMax * CARD_ASPECT);
        cardWidthMin = Math.round(cardHeightMin * CARD_ASPECT);
        cardStep = Math.round(cardWidthMax * 0.98);
        bottomInset = 75;
      } else if (isTablet) {
        cardHeightMax = Math.min(Math.round(viewportHeight * 0.60), 500);
        cardHeightMin = Math.round(cardHeightMax * 0.52);
        cardWidthMax = Math.round(cardHeightMax * CARD_ASPECT);
        cardWidthMin = Math.round(cardHeightMin * CARD_ASPECT);
        cardStep = Math.round(cardWidthMax * 0.96);
        bottomInset = 80;
      } else if (viewportWidth <= LAPTOP_BREAKPOINT) {
        cardHeightMax = Math.min(Math.round(viewportHeight * 0.66), 580);
        cardHeightMin = Math.round(cardHeightMax * 0.50);
        cardWidthMax = Math.round(cardHeightMax * CARD_ASPECT);
        cardWidthMin = Math.round(cardHeightMin * CARD_ASPECT);
        cardStep = Math.round(cardWidthMax * 0.95);
        bottomInset = 85;
      } else {
        cardHeightMax = Math.min(Math.round(viewportHeight * 0.70), 680);
        cardHeightMin = Math.round(cardHeightMax * 0.48);
        cardWidthMax = Math.round(cardHeightMax * CARD_ASPECT);
        cardWidthMin = Math.round(cardHeightMin * CARD_ASPECT);
        cardStep = Math.round(cardWidthMax * 0.94);
        bottomInset = 90;
      }
      cardHeightMin = Math.round(cardWidthMin / CARD_ASPECT);
    }

    updateDimensions();

    const state = {
      current: 0,
      target: 0,
      raf: null,
      isDragging: false,
      lastX: 0,
      lastY: 0,
      velocity: 0,
      isMobileMode: false,
      isVisible: true,
    };

    function lerp(a, b, n) {
      return a + (b - a) * n;
    }

    function stopRaf() {
      if (state.raf) {
        cancelAnimationFrame(state.raf);
        state.raf = null;
      }
    }

    function startRaf() {
      if (!state.raf && !state.isMobileMode && state.isVisible) {
        state.raf = requestAnimationFrame(tick);
      }
    }

    function positionCards(offset) {
      if (state.isMobileMode) return;
      const loopWidth = originalCount * cardStep;
      const bottom = viewportHeight - bottomInset;
      const easingDistance = viewportWidth * 1.15;
      const s0 = cardWidthMin / cardStep;

      function mapVtoX(val) {
        if (val <= 0) return val * s0;
        if (val >= easingDistance) return val - easingDistance / 2;
        return (val * val) / (2 * easingDistance);
      }

      const normalizedOffset = ((offset % loopWidth) + loopWidth) % loopWidth;
      const baseIndex = Math.floor(normalizedOffset / cardStep);
      const fractionalOffset = (normalizedOffset % cardStep) / cardStep;
      const lead = 2;

      for (let k = 0; k < totalCards; k++) {
        const virtualIndex = k - lead;
        const visualOffset = (virtualIndex - fractionalOffset) * cardStep;
        const currentX = mapVtoX(visualOffset);

        const enterMargin = cardWidthMin * 0.8;
        const normalizedX = (currentX + enterMargin) / (viewportWidth + enterMargin);
        const clampedX = Math.min(1.0, Math.max(0, normalizedX));
        const progressCurve = Math.pow(clampedX, 0.88);
        const cardHeight = Math.round(cardHeightMin + progressCurve * (cardHeightMax - cardHeightMin));
        const visualWidth = Math.round(cardHeight * CARD_ASPECT);
        const y = bottom - cardHeight;

        const cardIndex = ((baseIndex + k - lead) % totalCards + totalCards) % totalCards;
        const card = cards[cardIndex];
        if (!card) continue;

        const offLeft = currentX + visualWidth < -80;
        const offRight = currentX > viewportWidth + 80;
        card.style.visibility = offLeft || offRight ? "hidden" : "visible";
        card.style.opacity = "1";
        card.style.transform = `translate3d(${Math.round(currentX)}px, ${Math.round(y)}px, 0)`;
        card.style.zIndex = String(10 + Math.round(progressCurve * 50));

        const imageWrap = card.querySelector(".zoom-slider-image-wrap");
        if (imageWrap) {
          imageWrap.style.width = `${visualWidth}px`;
          imageWrap.style.height = `${cardHeight}px`;
        }
      }

      if (counterEl) {
        const currentActive = (Math.floor(normalizedOffset / cardStep) % originalCount) + 1;
        counterEl.textContent = `${String(currentActive).padStart(2, "0")} / ${String(originalCount).padStart(2, "0")}`;
      }
    }

    function tick() {
      if (state.isMobileMode || !state.isVisible) {
        state.raf = null;
        return;
      }

      if (!state.isDragging && Math.abs(state.velocity) > MIN_MOMENTUM) {
        state.target += state.velocity;
        state.velocity *= MOMENTUM_FRICTION;
      } else if (!state.isDragging) {
        state.velocity = 0;
      }

      const factor = state.isDragging ? DRAG_LERP_FACTOR : LERP_FACTOR;
      state.current = lerp(state.current, state.target, factor);

      positionCards(state.current);
      state.raf = requestAnimationFrame(tick);
    }

    function updateMobileCounter() {
      if (!counterEl || !state.isMobileMode) return;
      const firstCard = rawCards[0];
      const step = firstCard ? firstCard.offsetWidth + 14 : strip.clientWidth * 0.78;
      const idx = Math.max(0, Math.min(originalCount - 1, Math.round(strip.scrollLeft / Math.max(1, step))));
      counterEl.textContent = `${String(idx + 1).padStart(2, "0")} / ${String(originalCount).padStart(2, "0")}`;
    }

    strip.addEventListener("scroll", updateMobileCounter, { passive: true });

    // Pause desktop RAF when off-screen
    if ("IntersectionObserver" in window) {
      const visObserver = new IntersectionObserver(
        (entries) => {
          state.isVisible = entries.some((e) => e.isIntersecting);
          if (state.isVisible) startRaf();
          else stopRaf();
        },
        { rootMargin: "200px 0px" }
      );
      visObserver.observe(section);
    }

    // GSAP ScrollTrigger for pinned scroll scrub (Desktop ONLY; Mobile uses native scroll-snap)
    let hasScrollTrigger = false;
    if (typeof ScrollTrigger !== "undefined" && typeof gsap !== "undefined") {
      hasScrollTrigger = true;
      gsap.registerPlugin(ScrollTrigger);

      const mm = gsap.matchMedia();

      // Desktop & Large screens (unchanged)
      mm.add("(min-width: 992px)", () => {
        state.isMobileMode = false;
        section.classList.remove("is-mobile-gallery");
        startRaf();
        const totalSlideDistance = () => originalCount * cardStep * 1.5;
        const st = ScrollTrigger.create({
          trigger: section,
          start: "top top",
          end: () => "+=" + Math.round(window.innerHeight * 2.5),
          pin: true,
          pinSpacing: true,
          scrub: 0.25,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (!state.isDragging) {
              // Left → right as you scroll down
              state.target = -self.progress * totalSlideDistance();
            }
          },
        });
        return () => st.kill();
      });

      // Mobile & Tablet: Native horizontal scroll-snap — ZERO pin, ZERO RAF, ZERO layout thrashing
      mm.add("(max-width: 991px)", () => {
        state.isMobileMode = true;
        stopRaf();
        section.classList.add("is-mobile-gallery");
        cards.forEach((c) => {
          c.style.transform = "";
          c.style.visibility = "";
          c.style.opacity = "";
          c.style.zIndex = "";
          const wrap = c.querySelector(".zoom-slider-image-wrap");
          if (wrap) {
            wrap.style.width = "";
            wrap.style.height = "";
          }
        });
        updateMobileCounter();
        return () => {
          state.isMobileMode = false;
          section.classList.remove("is-mobile-gallery");
        };
      });
    }

    // Fallback wheel when ScrollTrigger is missing
    if (!hasScrollTrigger) {
      strip.addEventListener(
        "wheel",
        function (e) {
          if (state.isMobileMode) return;
          const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
          // Invert so progress moves left → right
          state.target -= delta * 1.0;
        },
        { passive: true }
      );
    }

    // Drag / Touch handlers (Desktop only — mobile uses native touch scroll-snap)
    function beginDrag(clientX, clientY) {
      if (state.isMobileMode) return;
      state.isDragging = true;
      strip.classList.add("is-dragging");
      state.lastX = clientX;
      state.lastY = clientY;
      state.velocity = 0;
    }

    function moveDrag(clientX, clientY) {
      if (state.isMobileMode || !state.isDragging) return;
      const deltaX = clientX - state.lastX;
      const deltaY = clientY - state.lastY;

      // Only scrub cards if movement is predominantly horizontal
      if (Math.abs(deltaX) > Math.abs(deltaY) * 0.5) {
        const delta = -deltaX;
        state.target += delta;
        state.velocity = lerp(state.velocity, delta, 0.5);
      }
      state.lastX = clientX;
      state.lastY = clientY;
    }

    function endDrag() {
      if (!state.isDragging) return;
      state.isDragging = false;
      strip.classList.remove("is-dragging");
    }

    strip.addEventListener("mousedown", (e) => {
      if (e.button === 0) beginDrag(e.clientX, e.clientY);
    });
    window.addEventListener("mousemove", (e) => moveDrag(e.clientX, e.clientY));
    window.addEventListener("mouseup", endDrag);

    strip.addEventListener(
      "touchstart",
      (e) => {
        if (!state.isMobileMode && e.touches.length > 0) beginDrag(e.touches[0].clientX, e.touches[0].clientY);
      },
      { passive: true }
    );
    window.addEventListener(
      "touchmove",
      (e) => {
        if (!state.isMobileMode && e.touches.length > 0) moveDrag(e.touches[0].clientX, e.touches[0].clientY);
      },
      { passive: true }
    );
    window.addEventListener("touchend", endDrag);
    window.addEventListener("touchcancel", endDrag);

    // Prev / Next — aligned with left → right motion
    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        if (state.isMobileMode) {
          const step = rawCards[0] ? rawCards[0].offsetWidth + 14 : strip.clientWidth * 0.8;
          strip.scrollBy({ left: -step, behavior: "smooth" });
          return;
        }
        state.target += cardStep * 0.9;
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        if (state.isMobileMode) {
          const step = rawCards[0] ? rawCards[0].offsetWidth + 14 : strip.clientWidth * 0.8;
          strip.scrollBy({ left: step, behavior: "smooth" });
          return;
        }
        state.target -= cardStep * 0.9;
      });
    }

    // Hover & SplitText animations
    cards.forEach((card) => {
      const textElement = card.querySelector(".zoom-slider-text");
      const imageWrap = card.querySelector(".zoom-slider-image-wrap");
      if (!textElement || !imageWrap) return;

      const titleElement = textElement.querySelector("[data-title]");
      const imageElement = imageWrap.querySelector("img");

      let split = null;
      if (typeof SplitText !== "undefined" && typeof gsap !== "undefined" && titleElement) {
        try {
          split = SplitText.create([titleElement], {
            type: "lines",
            mask: "lines",
          });
          gsap.set(split.lines, { yPercent: 100 });
          gsap.set(textElement, { autoAlpha: 0 });
        } catch (e) {
          gsap.set(textElement, { autoAlpha: 0 });
        }
      }

      const onEnter = () => {
        if (typeof gsap === "undefined") {
          textElement.style.visibility = "visible";
          textElement.style.opacity = "1";
          return;
        }

        if (split && split.lines && split.lines.length) {
          gsap.killTweensOf([textElement, split.lines]);
          gsap
            .timeline()
            .set(textElement, { autoAlpha: 1 })
            .to(split.lines, {
              yPercent: 0,
              duration: 0.55,
              stagger: 0.05,
              ease: "power3.out",
            });
        } else {
          gsap.killTweensOf(textElement);
          gsap.to(textElement, {
            autoAlpha: 1,
            y: 0,
            duration: 0.35,
            ease: "power2.out",
          });
        }

        if (imageElement) {
          gsap.to(imageElement, {
            scale: 1.05,
            duration: 0.6,
            ease: "power2.out",
          });
        }
      };

      const onLeave = () => {
        if (typeof gsap === "undefined") {
          textElement.style.visibility = "hidden";
          textElement.style.opacity = "0";
          return;
        }

        if (split && split.lines && split.lines.length) {
          gsap.killTweensOf([textElement, split.lines]);
          gsap.to(split.lines, {
            yPercent: 100,
            duration: 0.28,
            stagger: 0.03,
            ease: "power2.in",
            onComplete: () => gsap.set(textElement, { autoAlpha: 0 }),
          });
        } else {
          gsap.killTweensOf(textElement);
          gsap.to(textElement, {
            autoAlpha: 0,
            y: 10,
            duration: 0.25,
            ease: "power2.in",
          });
        }

        if (imageElement) {
          gsap.to(imageElement, {
            scale: 1,
            duration: 0.6,
            ease: "power2.out",
          });
        }
      };

      imageWrap.addEventListener("mouseenter", onEnter);
      imageWrap.addEventListener("mouseleave", onLeave);
    });

    // Resize sync (ignore iOS URL-bar height-only resizes on mobile)
    let lastWidth = window.innerWidth;
    function syncPageScroll(force) {
      const nextWidth = window.innerWidth;
      if (!force && state.isMobileMode && Math.abs(nextWidth - lastWidth) < 8) {
        return;
      }
      lastWidth = nextWidth;
      updateDimensions();
      if (!state.isMobileMode) {
        positionCards(state.current);
      } else {
        updateMobileCounter();
      }
      if (typeof ScrollTrigger !== "undefined") {
        ScrollTrigger.refresh();
      }
      if (typeof window.lenis !== "undefined" && window.lenis && window.lenis.resize) {
        window.lenis.resize();
      }
    }

    window.addEventListener("resize", () => syncPageScroll(false), { passive: true });
    window.addEventListener("speak:layout", () => syncPageScroll(true));

    if (!state.isMobileMode) {
      setTimeout(() => syncPageScroll(true), 200);
      setTimeout(() => syncPageScroll(true), 600);
      setTimeout(() => syncPageScroll(true), 1200);
      startRaf();
    } else {
      updateMobileCounter();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initZoomSlider);
  } else {
    initZoomSlider();
  }
})();
