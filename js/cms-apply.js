/* ============================================================
   SPEAK CMS — Synchronous DOM & Catalog Hydration
   Runs after body HTML and BEFORE GSAP / SplitText / page scripts
   so every animation, slider, and React island receives CMS data
   with zero flicker or race conditions.
   ============================================================ */
(function () {
  "use strict";

  var cms = window.SPEAK_CMS;
  if (!cms || typeof cms !== "object") return;

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function nl2br(str) {
    return esc(str).replace(/\r?\n/g, "<br>");
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function setText(sel, val) {
    if (val == null) return;
    var el = document.querySelector(sel);
    if (el) el.textContent = val;
  }

  function setImg(sel, src, alt) {
    var el = document.querySelector(sel);
    if (!el) return;
    if (src) el.setAttribute("src", src);
    if (alt != null) el.setAttribute("alt", alt);
  }

  // 1. Hydrate window.SPEAK_EVENTS catalog (used by event.html + speak-event-detail.js)
  if (cms.events && Array.isArray(cms.events.items) && cms.events.items.length) {
    var map = {};
    cms.events.items.forEach(function (ev) {
      if (!ev || !ev.slug) return;
      map[ev.slug] = {
        status: ev.status || "upcoming",
        tag: ev.tag || "",
        title: ev.title || "",
        lead: ev.lead || "",
        promiseIntro: ev.promiseIntro || "",
        dateShort: ev.dateShort || "",
        dateLong: ev.dateLong || "",
        place: ev.place || "",
        time: ev.time || "",
        format: ev.format || "",
        image: ev.image || "",
        values: Array.isArray(ev.values) ? ev.values : [],
        agenda: Array.isArray(ev.agenda) ? ev.agenda : [],
        speaker: ev.speaker || { name: "", role: "", bio: "", image: "" },
        audience: Array.isArray(ev.audience) ? ev.audience : [],
      };
    });
    window.SPEAK_EVENTS = map;
    window.SPEAK_EVENTS_DEFAULT =
      (cms.events.defaultSlug && map[cms.events.defaultSlug])
        ? cms.events.defaultSlug
        : cms.events.items[0].slug;
  }

  // If this is event.html, only sync brand logo + let speak-event-detail.js render the rest
  if (document.body && document.body.classList.contains("ed-page")) {
    if (cms.site && cms.site.navLogo) {
      setImg(".ed-brand-logo", cms.site.navLogo);
    }
    return;
  }

  // 2. Site meta, loader & navigation
  if (cms.site) {
    if (cms.site.pageTitle) document.title = cms.site.pageTitle;
    if (cms.site.metaDescription) {
      var meta = document.querySelector('meta[name="description"]');
      if (meta) meta.setAttribute("content", cms.site.metaDescription);
    }
    setText(".loader__wordmark", cms.site.loaderWordmark);
    setText(".loader__tag", cms.site.loaderTag);
    setText(".loader__status", cms.site.loaderStatus);
    if (cms.site.loaderImage) setImg(".loader__ribbons", cms.site.loaderImage);
    if (cms.site.navLogo) setImg(".nav-logo-mark", cms.site.navLogo);

    if (cms.site.navCta) {
      var navCtaEl = document.querySelector(".underlay-nav .button-043__text");
      if (navCtaEl) navCtaEl.textContent = cms.site.navCta;
    }

    if (Array.isArray(cms.site.navLinks) && cms.site.navLinks.length) {
      var navWrap = document.querySelector(".nav_link-wrap");
      if (navWrap) {
        var underlinks = cms.site.navLinks
          .map(function (l) {
            return '<a data-underline-link="" href="' + esc(l.href) + '" class="nav-underlink-link">' + esc(l.label) + "</a>";
          })
          .join("");
        var splitLinks = cms.site.navLinks
          .map(function (l) {
            return (
              '<a href="' + esc(l.href) + '" class="nav_link w-inline-block">' +
              '<div data-split-hover="out" class="nav_link-text">' + esc(l.label) + "</div>" +
              '<div data-split-hover="in" class="nav_link-text copia">' + esc(l.label) + "</div>" +
              "</a>"
            );
          })
          .join("");
        navWrap.innerHTML = underlinks + splitLinks;
      }

      var drawerPanel = document.querySelector("#speak-menu-drawer .speak-menu-drawer__panel");
      if (drawerPanel) {
        var drawerHtml = cms.site.navLinks
          .map(function (l) {
            return '<a class="speak-menu-drawer__link" href="' + esc(l.href) + '">' + esc(l.label) + "</a>";
          })
          .join("");
        var hasFaq = cms.site.navLinks.some(function (l) {
          return l.href === "#faq";
        });
        if (!hasFaq) {
          drawerHtml += '<a class="speak-menu-drawer__link" href="#faq">FAQ</a>';
        }
        drawerPanel.innerHTML = drawerHtml;
      }
    }
  }

  // 3. Sticky Titles
  if (Array.isArray(cms.stickyTitles) && cms.stickyTitles.length) {
    var headings = document.querySelectorAll('[data-sticky-title="heading"]');
    headings.forEach(function (h, i) {
      if (cms.stickyTitles[i] != null) {
        h.innerHTML = nl2br(cms.stickyTitles[i]);
      }
    });
  }

  // 4. You Can Scroll
  if (cms.youCanScroll) {
    var ycs = cms.youCanScroll;
    if (ycs.markImage) setImg(".ycs-header-mark", ycs.markImage);
    setText(".ycs-with", ycs.withText);
    setText(".ycs-speak", ycs.brandText);
    setText(".ycs-prefix", ycs.prefix);
    if (Array.isArray(ycs.words) && ycs.words.length) {
      var ycsList = document.querySelector(".ycs-list");
      if (ycsList) {
        ycsList.style.setProperty("--count", String(ycs.words.length));
        ycsList.innerHTML = ycs.words
          .map(function (w, idx) {
            return '<li style="--i: ' + idx + '">' + esc(w) + "</li>";
          })
          .join("");
      }
    }
  }

  // 5. Storytelling
  if (cms.storytelling) {
    var st = cms.storytelling;
    setText(".storytelling-title", st.title);
    if (Array.isArray(st.paragraphs) && st.paragraphs.length) {
      var stDesc = document.querySelector(".storytelling-desc");
      if (stDesc) {
        stDesc.innerHTML = st.paragraphs
          .map(function (p) {
            return "<p>" + esc(p) + "</p>";
          })
          .join("");
      }
    }
    if (st.image) setImg(".storytelling-image", st.image, st.imageAlt || st.creditName || "");
    setText(".storytelling-credit-name", st.creditName);
    setText(".storytelling-credit-role", st.creditRole);
  }

  // 6. Speak Gallery (Zoom Slider)
  if (cms.gallery) {
    setText(".zoom-slider-title", cms.gallery.title);
    setText(".zoom-slider-subheading", cms.gallery.subheading);
    if (Array.isArray(cms.gallery.items) && cms.gallery.items.length) {
      var strip = document.querySelector(".zoom-slider-strip");
      if (strip) {
        strip.innerHTML = cms.gallery.items
          .map(function (item) {
            return (
              '<div class="zoom-slider-card">' +
              '<div class="zoom-slider-text"><p data-title>' + esc(item.title) + "</p></div>" +
              '<div class="zoom-slider-image-wrap">' +
              '<img src="' + esc(item.image) + '" alt="' + esc(item.title) + '" loading="lazy" decoding="async" />' +
              "</div>" +
              "</div>"
            );
          })
          .join("");
      }
      setText(".zoom-slider-counter", "01 / " + pad2(cms.gallery.items.length));
    }
  }

  // 7. Speak Events Deck
  if (cms.events) {
    setText(".se-header-title", cms.events.sectionTitle);
    if (Array.isArray(cms.events.items) && cms.events.items.length) {
      var track = document.querySelector(".speak-events-track");
      if (track) {
        var pinSvg =
          '<svg class="se-pin" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 22s7-7.2 7-12a7 7 0 1 0-14 0c0 4.8 7 12 7 12z" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="10" r="2.5" stroke="currentColor" stroke-width="1.8"/></svg>';
        var arrowSvg =
          '<svg class="se-cta-arrow" width="10" height="10" viewBox="0 0 11 11" fill="none"><path d="M1.24993 10.5245L-9.14435e-06 9.27457L7.49961 1.77495L0.624959 1.77495L0.624959 3.99351e-05L10.5245 4.06895e-05L10.5245 9.89954L8.74954 9.89954L8.74954 3.02489L1.24993 10.5245Z" fill="currentColor"/></svg>';

        track.innerHTML = cms.events.items
          .map(function (ev) {
            var isUpcoming = ev.status !== "past";
            var statusCls = isUpcoming ? "is-upcoming" : "is-past";
            var statusAttr = isUpcoming ? "upcoming" : "past";
            var statusLabel = isUpcoming ? "Upcoming Event" : "Past Event";
            var glowHtml = isUpcoming ? '<div class="se-glow" aria-hidden="true"></div>' : "";
            var descHtml = ev.cardDesc ? '<p class="se-desc">' + esc(ev.cardDesc) + "</p>" : "";
            return (
              '<div class="tedx-card-col speak-events-col">' +
              '<a href="./event.html?id=' + encodeURIComponent(ev.slug) + '" class="tedx-card se-card ' + statusCls + '" data-event-status="' + statusAttr + '" aria-label="' + esc(statusLabel + " — " + ev.title) + '">' +
              '<div class="se-media"><img src="' + esc(ev.image) + '" alt="" loading="lazy"></div>' +
              '<div class="se-overlay" aria-hidden="true"></div>' +
              glowHtml +
              '<div class="se-inner">' +
              '<div class="se-top">' +
              '<div class="se-when"><span class="se-when-month">' + esc(ev.month || "") + '</span><span class="se-when-day">' + esc(ev.day || "") + "</span></div>" +
              '<div class="se-brand"><span class="se-brand-speak">Speak</span><span class="se-brand-events">EVENTS</span></div>' +
              "</div>" +
              '<div class="se-mid">' +
              '<span class="se-tag">' + esc(ev.tag || "") + "</span>" +
              '<h3 class="se-title">' + esc(ev.title || "") + "</h3>" +
              descHtml +
              "</div>" +
              '<div class="se-bottom">' +
              '<p class="se-loc">' + pinSvg + esc(ev.place || "") + "</p>" +
              '<span class="se-cta"><span>' + statusLabel + "</span>" + arrowSvg + "</span>" +
              "</div>" +
              "</div>" +
              "</a>" +
              "</div>"
            );
          })
          .join("");
      }
    }
  }

  // 8. Key Communication Situations (#services)
  if (cms.services) {
    setText("#services .label", cms.services.label);
    if (Array.isArray(cms.services.items) && cms.services.items.length) {
      var imgWrap = document.querySelector(".services_img-wrap");
      var listWrap = document.querySelector(".services_list-wrap");
      if (imgWrap && listWrap) {
        imgWrap.innerHTML = cms.services.items
          .map(function (item, idx) {
            return (
              '<img data-service-image="' + idx + '" class="services_img-item" src="' + esc(item.image) + '" alt="' + esc(item.alt || item.title) + '" loading="lazy" style="opacity:' + (idx === 0 ? "1" : "0") + '">'
            );
          })
          .join("");
        listWrap.innerHTML = cms.services.items
          .map(function (item, idx) {
            return (
              '<div data-service-trigger="' + idx + '" class="service_list-element' + (idx === 0 ? " is-active" : "") + '">' + esc(item.title) + "</div>"
            );
          })
          .join("");

        // Re-bind service hover/click interactions for dynamically rendered items
        var newTriggers = listWrap.querySelectorAll("[data-service-trigger]");
        var newImages = imgWrap.querySelectorAll("[data-service-image]");
        var activeIdx = "0";
        var isTouch = function () {
          return window.matchMedia("(hover: none)").matches;
        };
        var activateService = function (idx) {
          if (idx === activeIdx) return;
          var target = imgWrap.querySelector('[data-service-image="' + idx + '"]');
          var activeTrigger = listWrap.querySelector('[data-service-trigger="' + idx + '"]');
          if (typeof window.gsap !== "undefined") {
            window.gsap.to(newImages, { opacity: 0, duration: 0.35, ease: "power2.out" });
            if (target) window.gsap.to(target, { opacity: 1, duration: 0.35, ease: "power2.out" });
          } else {
            newImages.forEach(function (img) { img.style.opacity = "0"; });
            if (target) target.style.opacity = "1";
          }
          newTriggers.forEach(function (t) { t.classList.remove("is-active"); });
          if (activeTrigger) activeTrigger.classList.add("is-active");
          activeIdx = idx;
        };
        newTriggers.forEach(function (tr) {
          tr.addEventListener("mouseenter", function () {
            if (!isTouch()) activateService(tr.getAttribute("data-service-trigger"));
          });
          tr.addEventListener("click", function () {
            activateService(tr.getAttribute("data-service-trigger"));
          });
        });
      }
    }

    var sloganEl = document.querySelector("#services .slogan_text");
    if (sloganEl && (cms.services.sloganLead || Array.isArray(cms.services.sloganBodies))) {
      var sloganHtml = "";
      if (cms.services.sloganLead) {
        sloganHtml += '<p class="slogan-lead">' + esc(cms.services.sloganLead) + "</p>";
      }
      if (Array.isArray(cms.services.sloganBodies)) {
        cms.services.sloganBodies.forEach(function (b) {
          sloganHtml += '<p class="slogan-body">' + esc(b) + "</p>";
        });
      }
      sloganEl.innerHTML = sloganHtml;
    }
  }

  // 9. FAQ & Bottom CTA
  if (cms.faq) {
    setText("#faq .label", cms.faq.label);
    var faqTitle = document.querySelector(".faq_title");
    if (faqTitle && cms.faq.title) faqTitle.innerHTML = nl2br(cms.faq.title);

    if (Array.isArray(cms.faq.items) && cms.faq.items.length) {
      var faqContainer = document.querySelector(".c-faq");
      if (faqContainer) {
        faqContainer.innerHTML = cms.faq.items
          .map(function (item) {
            return (
              '<div data-click="faq" class="c-faq-item">' +
              '<div class="c-faq-q">' +
              '<div class="c-faq-q-text"><div class="faq-q-text">' + esc(item.question) + "</div></div>" +
              '<div class="c-faq-icon"><div class="_w-faq-icon"><div class="faq-stripe-1"></div><div class="faq-stripe-2"></div></div></div>' +
              "</div>" +
              '<div class="c-faq-a">' +
              '<div class="c-faq-divider"><div class="faq-divider"></div></div>' +
              '<div class="c-faq-a-text"><p class="faq-a-text">' + esc(item.answer) + "</p></div>" +
              "</div>" +
              "</div>" +
              '<div class="c-faq-divider"><div class="faq-divider"></div></div>'
            );
          })
          .join("");
      }
    }

    var ctaTexts = document.querySelectorAll(".cta_text-wrap .cta_text");
    if (ctaTexts[0] && cms.faq.ctaLine1 != null) ctaTexts[0].textContent = cms.faq.ctaLine1;
    if (ctaTexts[1] && cms.faq.ctaLine2 != null) ctaTexts[1].textContent = cms.faq.ctaLine2;
    var ctaBtn = document.querySelector(".cta_call-inner .button-043__text");
    if (ctaBtn && cms.faq.ctaButton != null) ctaBtn.textContent = cms.faq.ctaButton;
  }

  // 10. Footer
  if (cms.footer) {
    var footerCols = document.querySelectorAll(".footer__links-row .footer__col");
    var arrowIcon =
      '<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewbox="0 0 11 11" fill="none" class="svg-7"><path d="M1.24993 10.5245L-9.14435e-06 9.27457L7.49961 1.77495L0.624959 1.77495L0.624959 3.99351e-05L10.5245 4.06895e-05L10.5245 9.89954L8.74954 9.89954L8.74954 3.02489L1.24993 10.5245Z" fill="currentColor" class="path-6"></path></svg>';

    if (footerCols[1] && Array.isArray(cms.footer.socialLinks)) {
      var socialLinksEl = footerCols[1].querySelector(".footer__links");
      if (socialLinksEl) {
        socialLinksEl.innerHTML = cms.footer.socialLinks
          .map(function (s) {
            return (
              '<a data-underline-link="" href="' + esc(s.href) + '" target="_blank" class="footer_link-wrap w-inline-block">' +
              '<div class="footer_a">' + esc(s.label) + "</div>" + arrowIcon +
              "</a>"
            );
          })
          .join("");
      }
    }

    if (footerCols[2]) {
      var contactLink = footerCols[2].querySelector("a.footer_link-wrap");
      if (contactLink) {
        if (cms.footer.contactHref) contactLink.setAttribute("href", cms.footer.contactHref);
        var labelEl = contactLink.querySelector(".footer_a");
        if (labelEl && cms.footer.contactLabel) labelEl.textContent = cms.footer.contactLabel;
      }
    }

    setText(".copyright-wrapper .top_footer-p", cms.footer.copyright);
    setText(".rights-wrap .top_footer-p", cms.footer.tagline);
    setText(".logo_footer .brand-wordmark", cms.footer.wordmark);
  }
})();
