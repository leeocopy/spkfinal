(function () {
  "use strict";

  const params = new URLSearchParams(window.location.search);
  const id = params.get("id") || window.SPEAK_EVENTS_DEFAULT || "project-management-ai";
  const catalog = window.SPEAK_EVENTS || {};
  const event = catalog[id] || catalog[window.SPEAK_EVENTS_DEFAULT];

  if (!event) return;

  document.title = event.title + " · Speak Events";

  const setText = (sel, value) => {
    const el = document.querySelector(sel);
    if (el && value != null) el.textContent = value;
  };

  const titleLines = (title) => {
    const breaks = {
      "Executive Communication in English": ["Executive Communication", "in English"],
      "Leading Meetings with Clarity": ["Leading Meetings", "with Clarity"],
      "Business English Masterclass": ["Business English", "Masterclass"],
      "Public Speaking & Presentation Skills": ["Public Speaking &", "Presentation Skills"],
      "Risk Management Enhanced by AI": ["Risk Management", "Enhanced by AI"],
      "Public Speaking Event": ["Public Speaking", "Event"],
    };
    if (breaks[title]) return breaks[title];
    const words = String(title || "").trim().split(/\s+/).filter(Boolean);
    if (words.length < 2) return [title];
    const mid = Math.ceil(words.length / 2);
    return [words.slice(0, mid).join(" "), words.slice(mid).join(" ")];
  };

  const setTitle = (title) => {
    const el = document.querySelector("#ed-title");
    if (!el) return;
    el.replaceChildren(
      ...titleLines(title).map((line) => {
        const span = document.createElement("span");
        span.textContent = line;
        return span;
      })
    );
  };

  const mountPromiseScroll = (el) => {
    if (!el) return;
    const text = (el.textContent || "").trim();
    if (!text) return;

    const words = text.split(/\s+/).filter(Boolean).reduce((list, token) => {
      if (list.length && /^[:;!?…—–-]+$/.test(token)) {
        list[list.length - 1] += "\u00A0" + token;
      } else {
        list.push(token);
      }
      return list;
    }, []);
    const frag = document.createDocumentFragment();
    const lives = [];

    words.forEach((word, index) => {
      const wordEl = document.createElement("span");
      wordEl.className = "ed-grad-word";
      const start = index / words.length;
      const amount = 1 / words.length;
      const step = amount / word.length;

      [...word].forEach((char, i) => {
        const holder = document.createElement("span");
        holder.className = "ed-grad-char";
        const ghost = document.createElement("span");
        ghost.className = "ed-grad-ghost";
        ghost.setAttribute("aria-hidden", "true");
        ghost.textContent = char;
        const live = document.createElement("span");
        live.className = "ed-grad-live";
        live.textContent = char;
        live.dataset.start = String(start + i * step);
        live.dataset.end = String(start + (i + 1) * step);
        holder.append(ghost, live);
        wordEl.append(holder);
        lives.push(live);
      });

      frag.append(wordEl);
      if (index < words.length - 1) frag.append(" ");
    });

    el.replaceChildren(frag);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const paint = (progress) => {
      lives.forEach((live) => {
        if (reduced) {
          live.style.opacity = "1";
          return;
        }
        const a = Number(live.dataset.start);
        const b = Number(live.dataset.end);
        const local = (progress - a) / (b - a || 1);
        live.style.opacity = String(Math.min(1, Math.max(0, local)));
      });
    };

    const update = () => {
      const rect = el.getBoundingClientRect();
      const passed = window.innerHeight / 2 - rect.top;
      const progress = Math.min(1, Math.max(0, passed / (rect.height || 1)));
      paint(progress);
    };

    paint(reduced ? 1 : 0);
    if (reduced) return;

    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
  };

  const upcoming = event.status === "upcoming";

  setText("#ed-tag", event.tag);
  setText("#ed-status-text", upcoming ? "À venir" : "Passé");
  setTitle(event.title);
  setText("#ed-lead", event.lead);
  setText("#ed-date", event.dateShort);
  setText("#ed-place", event.place);
  setText("#ed-time", event.time);
  setText("#ed-format", event.format);
  setText(
    "#ed-promise-intro",
    event.promiseIntro ||
      "Une journée Speak pour travailler l'anglais là où il compte."
  );
  mountPromiseScroll(document.querySelector("#ed-promise-intro"));
  setText("#ed-foot-date", event.dateLong);
  setText("#ed-foot-place", event.place);
  setText("#ed-foot-time", event.time);
  setText("#ed-foot-format", event.format);
  setText("#ed-speaker-name", event.speaker.name);
  setText("#ed-speaker-role", event.speaker.role);
  setText("#ed-speaker-bio", event.speaker.bio);

  const img = document.querySelector("#ed-image");
  if (img) {
    img.src = event.image;
    img.alt = event.title;
  }

  const speakerImg = document.querySelector("#ed-speaker-img");
  if (speakerImg) {
    speakerImg.src = event.speaker.image;
    speakerImg.alt = event.speaker.name;
  }

  const formEvent = document.querySelector("#ed-form-event");
  if (formEvent) formEvent.value = event.title;
  const formDate = document.querySelector("#ed-form-date");
  if (formDate) formDate.value = event.dateLong || event.dateShort || "";
  const formPlace = document.querySelector("#ed-form-place");
  if (formPlace) formPlace.value = event.place || "";

  if (!upcoming) {
    document.body.classList.add("is-past-event");
    setText("#ed-nav-cta", "Voir les events");
    setText("#ed-seats", "Événement terminé");
    const navCta = document.querySelector("#ed-nav-cta");
    if (navCta) navCta.setAttribute("href", "./index.html#tedx-deck-section");
  }

  const valuesEl = document.querySelector("#ed-values");
  if (valuesEl) {
    valuesEl.innerHTML = (event.values || [])
      .map((text) => `<li>${text}</li>`)
      .join("");
  }

  const agendaEl = document.querySelector("#ed-agenda");
  if (agendaEl) {
    agendaEl.innerHTML = (event.agenda || [])
      .map((item) => {
        const breakClass = item.type === "break" ? " is-break" : "";
        const desc = item.desc
          ? `<p class="ed-agenda-desc">${item.desc}</p>`
          : "";
        return `<li class="ed-agenda-item${breakClass}">
          <span class="ed-agenda-time">${item.time}</span>
          <div>
            <p class="ed-agenda-title">${item.title}</p>
            ${desc}
          </div>
        </li>`;
      })
      .join("");
  }

  const audienceEl = document.querySelector("#ed-audience");
  if (audienceEl) {
    audienceEl.innerHTML = (event.audience || [])
      .map((item) => `<li>${item}</li>`)
      .join("");
  }

  const form = document.querySelector("#ed-form");
  if (form) {
    const submitBtn = document.querySelector("#ed-submit-btn");
    const statusEl = document.querySelector("#ed-form-status");
    const cmsEvents = (window.SPEAK_CMS && window.SPEAK_CMS.events) || {};
    const PRIMARY_EMAIL = cmsEvents.registrationEmail || "Contact@speak.ma";
    const CC_EMAIL = cmsEvents.registrationCc || "asma@speakgroup.ma";

    const showStatus = (message, kind) => {
      if (!statusEl) return;
      statusEl.hidden = false;
      statusEl.textContent = message;
      statusEl.classList.remove("is-success", "is-error");
      if (kind) statusEl.classList.add(kind);
    };

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = (document.querySelector("#ed-name")?.value || "").trim();
      const email = (document.querySelector("#ed-email")?.value || "").trim();
      const phone = (document.querySelector("#ed-phone")?.value || "").trim();
      const company = (document.querySelector("#ed-company")?.value || "").trim();
      const role = (document.querySelector("#ed-role")?.value || "").trim();
      const message = (document.querySelector("#ed-message")?.value || "").trim();

      if (!name || !email || !phone) {
        showStatus("Veuillez remplir votre nom, email et téléphone.", "is-error");
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Envoi en cours...";
      }
      showStatus("Envoi de votre inscription en cours...", "");

      const payload = {
        _subject: `Inscription — ${event.title} (${event.dateShort || ""})`,
        _cc: CC_EMAIL,
        _replyto: email,
        _template: "table",
        _captcha: "false",
        Événement: event.title,
        Date: event.dateLong || event.dateShort || "",
        Lieu: event.place || "",
        Horaires: event.time || "",
        "Nom et prénom": name,
        Email: email,
        Téléphone: phone,
        Entreprise: company || "—",
        "Poste / Fonction": role || "—",
        Message: message || "—",
      };

      try {
        const res = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(PRIMARY_EMAIL)}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(payload),
        });

        const data = await res.json().catch(() => ({}));
        if (res.ok && (data.success === "true" || data.success === true)) {
          showStatus(
            "Merci ! Votre inscription a bien été envoyée à l'équipe Speak. Nous vous confirmerons votre place sous 48h.",
            "is-success"
          );
          form.reset();
        } else {
          throw new Error(data.message || "Erreur d'envoi");
        }
      } catch (err) {
        // Fallback: open email client pre-addressed to both recipients
        const subject = encodeURIComponent(`Inscription — ${event.title}`);
        const body = encodeURIComponent(
          `Événement: ${event.title}\nDate: ${event.dateLong || event.dateShort}\nLieu: ${event.place}\nNom: ${name}\nEmail: ${email}\nTéléphone: ${phone}\nEntreprise: ${company}\nPoste: ${role}\nMessage: ${message}`
        );
        showStatus(
          "Ouverture de votre messagerie pour finaliser l'envoi vers Contact@speak.ma et asma@speakgroup.ma...",
          "is-success"
        );
        window.location.href = `mailto:${PRIMARY_EMAIL},${CC_EMAIL}?subject=${subject}&body=${body}`;
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "S'inscrire";
        }
      }
    });
  }
})();
