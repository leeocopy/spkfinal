/* Speak — refined Get in Touch chooser (Call / Email) */
(function () {
  const cmsPopup =
    (window.SPEAK_CMS && window.SPEAK_CMS.site && window.SPEAK_CMS.site.contactPopup) || {};

  const CONTACT = {
    eyebrow: cmsPopup.eyebrow || "Contact",
    title: cmsPopup.title || "Get in Touch",
    lead:
      cmsPopup.lead ||
      "Choose the fastest way to reach Speak. We usually reply within one business day.",
    note: cmsPopup.note || "Marrakech · Corporate English",
    email: cmsPopup.email || "asma@speakgroup.ma",
    phones:
      Array.isArray(cmsPopup.phones) && cmsPopup.phones.length
        ? cmsPopup.phones
        : [
            { phone: "+212672713874", label: "+212 672 713 874" },
            { phone: "+212655854222", label: "+212 655 854 222" },
          ],
  };

  const ICON_PHONE =
    '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7.5 3.75h2.2l1.1 4.1-1.7 1.1a12.6 12.6 0 0 0 5.85 5.85l1.1-1.7 4.1 1.1v2.2A1.75 1.75 0 0 1 18.4 18a14.65 14.65 0 0 1-12.9-12.9 1.75 1.75 0 0 1 2-1.35Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  const ICON_MAIL =
    '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 7.5h16v9H4v-9Z" stroke="currentColor" stroke-width="1.5"/><path d="m5 8.2 7 5.1 7-5.1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_ARROW =
    '<svg class="speak-contact__arrow" viewBox="0 0 11 11" fill="none" aria-hidden="true"><path d="M1.25 10.52 0 9.27l7.5-7.5H.63V0h9.9v9.9H8.75V3.02L1.25 10.52Z" fill="currentColor"/></svg>';

  let root = null;
  let lastFocus = null;

  function ensurePopup() {
    if (root) return root;

    root = document.createElement("div");
    root.className = "speak-contact";
    root.hidden = true;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-labelledby", "speak-contact-title");

    const phonesHtml = CONTACT.phones
      .map((item) => {
        const telHref = "tel:" + item.phone.replace(/\s+/g, "");
        return `
          <a class="speak-contact__action" href="${telHref}">
            <span class="speak-contact__icon">${ICON_PHONE}</span>
            <span class="speak-contact__copy">
              <span class="speak-contact__label">Call us</span>
              <span class="speak-contact__meta">${item.label}</span>
            </span>
            ${ICON_ARROW}
          </a>`;
      })
      .join("");
    const mailHref =
      "mailto:" +
      CONTACT.email +
      "?subject=" +
      encodeURIComponent("Inquiry - SPEAK");

    root.innerHTML = `
      <button type="button" class="speak-contact__backdrop" data-speak-contact-close aria-label="Close"></button>
      <div class="speak-contact__panel" role="document">
        <button type="button" class="speak-contact__close" data-speak-contact-close aria-label="Close">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M1 1l10 10M11 1 1 11" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
        </button>
        <p class="speak-contact__eyebrow">${CONTACT.eyebrow}</p>
        <h2 class="speak-contact__title" id="speak-contact-title">${CONTACT.title}</h2>
        <div class="speak-contact__rule" aria-hidden="true"></div>
        <p class="speak-contact__lead">${CONTACT.lead}</p>
        <div class="speak-contact__actions">
          ${phonesHtml}
          <a class="speak-contact__action" href="${mailHref}">
            <span class="speak-contact__icon">${ICON_MAIL}</span>
            <span class="speak-contact__copy">
              <span class="speak-contact__label">Send an email</span>
              <span class="speak-contact__meta">${CONTACT.email}</span>
            </span>
            ${ICON_ARROW}
          </a>
        </div>
        <p class="speak-contact__note">${CONTACT.note}</p>
      </div>
    `;

    document.body.appendChild(root);

    root.addEventListener("click", (e) => {
      if (e.target.closest("[data-speak-contact-close]")) {
        e.preventDefault();
        closePopup();
      }
    });

    return root;
  }

  function openPopup() {
    const el = ensurePopup();
    lastFocus = document.activeElement;
    el.hidden = false;
    document.documentElement.classList.add("speak-contact-open");
    if (window.lenis) window.lenis.stop();
    requestAnimationFrame(() => el.classList.add("is-open"));
    const closeBtn = el.querySelector(".speak-contact__close");
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function closePopup() {
    if (!root || root.hidden) return;
    root.classList.remove("is-open");
    document.documentElement.classList.remove("speak-contact-open");
    if (window.lenis) window.lenis.start();
    window.setTimeout(() => {
      if (!root.classList.contains("is-open")) root.hidden = true;
    }, 220);
    if (lastFocus && typeof lastFocus.focus === "function") {
      lastFocus.focus({ preventScroll: true });
    }
  }

  function isContactTrigger(el) {
    if (!el) return false;
    if (el.hasAttribute("data-speak-contact")) return true;
    if (el.getAttribute("data-cal-link") === "speak/intro") return true;
    const text = (el.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
    return text === "get in touch" || text === "discuss your objectives";
  }

  function init() {
    document.addEventListener(
      "click",
      (e) => {
        const trigger = e.target.closest && e.target.closest("a, button");
        if (!trigger || !isContactTrigger(trigger)) return;
        e.preventDefault();
        e.stopPropagation();
        openPopup();
      },
      true
    );

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closePopup();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.SpeakContact = { open: openPopup, close: closePopup, CONTACT };
})();
