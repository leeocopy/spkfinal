(function () {
  "use strict";

  const SECTIONS = [
    { group: "General", id: "site", title: "Site & Contact", desc: "Page title, loader, navigation menu, and Get in Touch popup details." },
    { group: "Homepage", id: "hero", title: "Hero Portal", desc: "Main opening word, eyebrow, tagline, and scroll prompt." },
    { group: "Homepage", id: "stickyTitles", title: "Sticky Statements", desc: "The 3 full-screen scrolling headlines right after the Hero." },
    { group: "Homepage", id: "deliveryFormats", title: "Delivery Formats", desc: "Alternating split photo slider showcasing Speak programmes.", count: (c) => (c.deliveryFormats || []).length },
    { group: "Homepage", id: "ourApproach", title: "Our Approach", desc: "Method quote, logo emblem, and the 3-tier Approach Pyramid." },
    { group: "Homepage", id: "youCanScroll", title: "You Can Scroll", desc: "Kinetic scrolling verbs section (With Speak / You can...)." },
    { group: "Homepage", id: "storytelling", title: "Storytelling", desc: "Client testimonial story, portrait photo, and credit." },
    { group: "Homepage", id: "gallery", title: "Speak Gallery", desc: "Horizontal zoom photo gallery strip.", count: (c) => ((c.gallery && c.gallery.items) || []).length },
    { group: "Homepage", id: "networking", title: "Networking", desc: "Interactive stars section for Speak community gatherings." },
    { group: "Homepage", id: "events", title: "Speak Events", desc: "Manage event cards AND full event detail pages (/event.html?id=...).", count: (c) => ((c.events && c.events.items) || []).length },
    { group: "Homepage", id: "services", title: "Communication Situations", desc: "Hover-interactive situations list, photos, and bottom slogan.", count: (c) => ((c.services && c.services.items) || []).length },
    { group: "Homepage", id: "faq", title: "FAQ & Bottom CTA", desc: "Frequently asked questions and closing call-to-action.", count: (c) => ((c.faq && c.faq.items) || []).length },
    { group: "Homepage", id: "footer", title: "Footer", desc: "Social links, email link, copyright, tagline, and large wordmark." },
    { group: "Assets", id: "media", title: "Media Library", desc: "Browse all site images or upload new photos directly to the repo." },
  ];

  const state = {
    configured: null,
    originalJson: "",
    content: null,
    activeSection: "site",
    selectedEventIdx: 0,
    mediaItems: [],
    mediaLoaded: false,
    previewMap: {},
    mediaCallback: null,
    saving: false,
  };

  // DOM refs
  const $ = (id) => document.getElementById(id);
  const loginView = $("login-view");
  const appView = $("app-view");
  const setupAlert = $("setup-alert");
  const loginForm = $("login-form");
  const loginPassword = $("login-password");
  const loginError = $("login-error");
  const loginSubmit = $("login-submit");
  const sidebar = $("sidebar");
  const sidebarNav = $("sidebar-nav");
  const sidebarBackdrop = $("sidebar-backdrop");
  const modeBadge = $("mode-badge");
  const sectionTitle = $("section-title");
  const sectionDesc = $("section-desc");
  const dirtyPill = $("dirty-pill");
  const discardBtn = $("discard-btn");
  const publishBtn = $("publish-btn");
  const envWarningBanner = $("env-warning-banner");
  const editorRoot = $("editor-root");
  const mediaModal = $("media-modal");
  const mediaSearch = $("media-search");
  const mediaModalGrid = $("media-modal-grid");
  const mediaModalUpload = $("media-modal-upload");
  const toastRoot = $("toast-root");

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function resolvePreviewUrl(pathVal) {
    if (!pathVal) return "";
    if (state.previewMap[pathVal]) return state.previewMap[pathVal];
    if (/^(https?:|data:|\/)/i.test(pathVal)) return pathVal;
    return "/" + pathVal.replace(/^\.\//, "");
  }

  function toast(htmlMsg, kind = "") {
    const el = document.createElement("div");
    el.className = "toast" + (kind ? ` toast--${kind}` : "");
    el.innerHTML = htmlMsg;
    toastRoot.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s";
      setTimeout(() => el.remove(), 260);
    }, 5200);
  }

  function isDirty() {
    if (!state.content) return false;
    return JSON.stringify(state.content) !== state.originalJson;
  }

  function updateDirtyUI() {
    const dirty = isDirty();
    dirtyPill.textContent = dirty ? "Unsaved changes" : "All saved";
    dirtyPill.className = "pill " + (dirty ? "pill--dirty" : "pill--clean");
    discardBtn.hidden = !dirty;
    renderSidebar();
  }

  async function api(url, opts = {}) {
    const res = await fetch(url, {
      credentials: "same-origin",
      headers: {
        ...(opts.body ? { "Content-Type": "application/json" } : {}),
        ...(opts.headers || {}),
      },
      ...opts,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  // Client-side image compression for large photos (> 1.4MB) to stay fast & well within Vercel's 4.5MB limit
  function compressImageIfNeeded(file) {
    return new Promise((resolve, reject) => {
      const isRaster = /^image\/(jpeg|jpg|png|webp)$/i.test(file.type);
      if (!isRaster || file.size <= 1400 * 1024) {
        const reader = new FileReader();
        reader.onload = () => resolve({ filename: file.name, dataUrl: reader.result });
        reader.onerror = () => reject(new Error("Could not read file"));
        reader.readAsDataURL(file);
        return;
      }

      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read image"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => resolve({ filename: file.name, dataUrl: reader.result });
        img.onload = () => {
          const maxDim = 2000;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          const outMime = file.type === "image/png" ? "image/webp" : "image/jpeg";
          const outExt = outMime === "image/webp" ? "webp" : "jpg";
          const outName = file.name.replace(/\.[^.]+$/, "") + "." + outExt;
          const dataUrl = canvas.toDataURL(outMime, 0.84);
          resolve({ filename: outName, dataUrl });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function uploadFile(file) {
    const { filename, dataUrl } = await compressImageIfNeeded(file);
    toast(`Uploading <strong>${esc(filename)}</strong>...`);
    const res = await api("/api/cms-upload", {
      method: "POST",
      body: JSON.stringify({ filename, contentBase64: dataUrl }),
    });
    state.previewMap[res.path] = dataUrl;
    if (res.previewUrl) {
      state.mediaItems.unshift({
        path: res.path,
        previewUrl: dataUrl,
        name: res.path.split("/").pop(),
        folder: "images/uploads",
      });
    }
    toast(`Photo uploaded: <code>${esc(res.path)}</code>`, "success");
    return res.path;
  }

  async function loadMedia(force = false) {
    if (state.mediaLoaded && !force) return state.mediaItems;
    const res = await api("/api/cms-media");
    state.mediaItems = res.items || [];
    state.mediaLoaded = true;
    return state.mediaItems;
  }

  // Reusable UI helpers
  function bindInput(el, getter, setter, opts = {}) {
    el.value = getter() ?? "";
    el.addEventListener("input", () => {
      setter(el.value);
      updateDirtyUI();
      if (opts.onChange) opts.onChange(el.value);
    });
    return el;
  }

  function makeField(label, inputEl, hint = "") {
    const wrap = document.createElement("label");
    wrap.className = "field";
    const span = document.createElement("span");
    span.className = "field__label";
    span.textContent = label;
    wrap.appendChild(span);
    wrap.appendChild(inputEl);
    if (hint) {
      const h = document.createElement("span");
      h.className = "field__hint";
      h.textContent = hint;
      wrap.appendChild(h);
    }
    return wrap;
  }

  function textInput(val, onInput, placeholder = "") {
    const inp = document.createElement("input");
    inp.type = "text";
    inp.className = "input";
    inp.placeholder = placeholder;
    return bindInput(inp, () => val, onInput);
  }

  function textareaInput(val, onInput, rows = 3, placeholder = "") {
    const ta = document.createElement("textarea");
    ta.className = "textarea";
    ta.rows = rows;
    ta.placeholder = placeholder;
    return bindInput(ta, () => val, onInput);
  }

  function makeImagePicker(label, currentPath, onChange) {
    const outer = document.createElement("div");
    outer.className = "field";
    const lbl = document.createElement("span");
    lbl.className = "field__label";
    lbl.textContent = label;
    outer.appendChild(lbl);

    const box = document.createElement("div");
    box.className = "img-field";

    const previewWrap = document.createElement("div");
    previewWrap.className = "img-field__preview";
    const img = document.createElement("img");
    img.src = resolvePreviewUrl(currentPath);
    img.alt = label;
    img.onerror = () => {
      img.style.opacity = "0.25";
    };
    img.onload = () => {
      img.style.opacity = "1";
    };
    previewWrap.appendChild(img);

    const controls = document.createElement("div");
    controls.className = "img-field__controls";

    const pathInput = document.createElement("input");
    pathInput.type = "text";
    pathInput.className = "input input--sm";
    pathInput.value = currentPath || "";
    pathInput.placeholder = "./images/...";
    pathInput.addEventListener("input", () => {
      onChange(pathInput.value);
      img.src = resolvePreviewUrl(pathInput.value);
      updateDirtyUI();
    });

    const btns = document.createElement("div");
    btns.className = "img-field__btns";

    const uploadLabel = document.createElement("label");
    uploadLabel.className = "btn btn--primary btn--sm file-btn";
    uploadLabel.innerHTML = "<span>Upload New Photo</span>";
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = "image/*";
    fileInput.hidden = true;
    fileInput.addEventListener("change", async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      try {
        uploadLabel.classList.add("is-loading");
        const newPath = await uploadFile(file);
        pathInput.value = newPath;
        img.src = resolvePreviewUrl(newPath);
        onChange(newPath);
        updateDirtyUI();
      } catch (err) {
        toast(`Upload failed: ${esc(err.message)}`, "error");
      } finally {
        fileInput.value = "";
        uploadLabel.classList.remove("is-loading");
      }
    });
    uploadLabel.appendChild(fileInput);

    const libraryBtn = document.createElement("button");
    libraryBtn.type = "button";
    libraryBtn.className = "btn btn--secondary btn--sm";
    libraryBtn.textContent = "Choose from Library";
    libraryBtn.addEventListener("click", () => {
      openMediaPicker((selectedPath) => {
        pathInput.value = selectedPath;
        img.src = resolvePreviewUrl(selectedPath);
        onChange(selectedPath);
        updateDirtyUI();
      });
    });

    btns.append(uploadLabel, libraryBtn);
    controls.append(pathInput, btns);
    box.append(previewWrap, controls);
    outer.appendChild(box);
    return outer;
  }

  function makeCard(title, subtitle, rightActionEl) {
    const card = document.createElement("section");
    card.className = "card";
    const head = document.createElement("div");
    head.className = "card__head";
    const left = document.createElement("div");
    left.innerHTML = `<h3 class="card__title">${esc(title)}</h3>${subtitle ? `<p class="card__sub">${esc(subtitle)}</p>` : ""}`;
    head.appendChild(left);
    if (rightActionEl) head.appendChild(rightActionEl);
    card.appendChild(head);
    return card;
  }

  function moveItem(arr, from, to) {
    if (to < 0 || to >= arr.length) return;
    const [item] = arr.splice(from, 1);
    arr.splice(to, 0, item);
  }

  function makeItemControls(arr, idx, rerender) {
    const wrap = document.createElement("div");
    wrap.className = "item-actions";

    const up = document.createElement("button");
    up.type = "button";
    up.className = "btn btn--secondary btn--xs";
    up.textContent = "↑";
    up.title = "Move up";
    up.disabled = idx === 0;
    up.onclick = () => {
      moveItem(arr, idx, idx - 1);
      updateDirtyUI();
      rerender();
    };

    const down = document.createElement("button");
    down.type = "button";
    down.className = "btn btn--secondary btn--xs";
    down.textContent = "↓";
    down.title = "Move down";
    down.disabled = idx === arr.length - 1;
    down.onclick = () => {
      moveItem(arr, idx, idx + 1);
      updateDirtyUI();
      rerender();
    };

    const del = document.createElement("button");
    del.type = "button";
    del.className = "btn btn--danger btn--xs";
    del.textContent = "Delete";
    del.onclick = () => {
      if (!confirm("Delete this item?")) return;
      arr.splice(idx, 1);
      updateDirtyUI();
      rerender();
    };

    wrap.append(up, down, del);
    return wrap;
  }

  // MEDIA MODAL
  function openMediaPicker(onSelect) {
    state.mediaCallback = onSelect;
    mediaModal.hidden = false;
    mediaSearch.value = "";
    mediaModalGrid.innerHTML = '<p class="muted-sm" style="padding:16px">Loading media library...</p>';
    loadMedia()
      .then(() => renderMediaGrid(mediaModalGrid, "", (item) => {
        if (state.mediaCallback) state.mediaCallback(item.path);
        closeMediaPicker();
      }))
      .catch((err) => {
        mediaModalGrid.innerHTML = `<p class="form-error" style="padding:16px">${esc(err.message)}</p>`;
      });
  }

  function closeMediaPicker() {
    mediaModal.hidden = true;
    state.mediaCallback = null;
  }

  function renderMediaGrid(container, query, onPick) {
    const q = (query || "").trim().toLowerCase();
    const filtered = state.mediaItems.filter(
      (item) => !q || item.path.toLowerCase().includes(q) || item.name.toLowerCase().includes(q)
    );
    container.innerHTML = "";
    if (!filtered.length) {
      container.innerHTML = '<p class="muted-sm" style="padding:12px">No matching images found.</p>';
      return;
    }
    filtered.forEach((item) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "media-card";
      card.style.textAlign = "left";
      card.innerHTML = `
        <div class="media-card__thumb">
          <img src="${esc(resolvePreviewUrl(item.path) || item.previewUrl)}" alt="${esc(item.name)}" loading="lazy">
        </div>
        <div class="media-card__info">
          <div class="media-card__name" title="${esc(item.name)}">${esc(item.name)}</div>
          <div class="media-card__folder">${esc(item.folder)}</div>
        </div>
      `;
      card.addEventListener("click", () => onPick(item));
      container.appendChild(card);
    });
  }

  // SIDEBAR
  function renderSidebar() {
    sidebarNav.innerHTML = "";
    let lastGroup = "";
    SECTIONS.forEach((sec) => {
      if (sec.group !== lastGroup) {
        const g = document.createElement("div");
        g.className = "nav-group-label";
        g.textContent = sec.group;
        sidebarNav.appendChild(g);
        lastGroup = sec.group;
      }
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "nav-item" + (state.activeSection === sec.id ? " is-active" : "");
      const countVal = sec.count && state.content ? sec.count(state.content) : null;
      btn.innerHTML = `<span>${esc(sec.title)}</span>${countVal != null ? `<span class="nav-item__count">${countVal}</span>` : ""}`;
      btn.onclick = () => {
        state.activeSection = sec.id;
        closeMobileSidebar();
        renderEditor();
      };
      sidebarNav.appendChild(btn);
    });
  }

  // SECTION RENDERERS
  function renderSiteSection(c) {
    c.site = c.site || {};
    c.site.navLinks = c.site.navLinks || [];
    c.site.contactPopup = c.site.contactPopup || { phones: [] };
    c.site.contactPopup.phones = c.site.contactPopup.phones || [];

    const brandCard = makeCard("Brand, SEO & Loader", "Browser tab title, description, logo, and opening curtain.");
    const g1 = document.createElement("div");
    g1.className = "stack";
    g1.append(
      makeField("Website Title (Browser Tab)", textInput(c.site.pageTitle, (v) => (c.site.pageTitle = v))),
      makeField("Meta Description (SEO)", textareaInput(c.site.metaDescription, (v) => (c.site.metaDescription = v), 2)),
      (() => {
        const row = document.createElement("div");
        row.className = "grid-3";
        row.append(
          makeField("Loader Wordmark", textInput(c.site.loaderWordmark, (v) => (c.site.loaderWordmark = v))),
          makeField("Loader Tagline", textInput(c.site.loaderTag, (v) => (c.site.loaderTag = v))),
          makeField("Loader Status", textInput(c.site.loaderStatus, (v) => (c.site.loaderStatus = v)))
        );
        return row;
      })(),
      makeImagePicker("Loader Emblem Image", c.site.loaderImage, (v) => (c.site.loaderImage = v)),
      makeImagePicker("Navbar Logo Icon", c.site.navLogo, (v) => (c.site.navLogo = v)),
      makeField("Navbar CTA Button Label", textInput(c.site.navCta, (v) => (c.site.navCta = v)))
    );
    brandCard.appendChild(g1);

    const addNavBtn = document.createElement("button");
    addNavBtn.type = "button";
    addNavBtn.className = "btn btn--secondary btn--sm";
    addNavBtn.textContent = "+ Add Nav Link";
    addNavBtn.onclick = () => {
      c.site.navLinks.push({ label: "New Link", href: "#projects" });
      updateDirtyUI();
      renderEditor();
    };
    const navCard = makeCard("Navigation Links", "Top bar and mobile drawer menu links.", addNavBtn);
    const navStack = document.createElement("div");
    navStack.className = "stack";
    c.site.navLinks.forEach((link, idx) => {
      const box = document.createElement("div");
      box.className = "item-card";
      const head = document.createElement("div");
      head.className = "item-card__head";
      head.innerHTML = `<span class="item-card__title">Link #${idx + 1}</span>`;
      head.appendChild(makeItemControls(c.site.navLinks, idx, renderEditor));
      const row = document.createElement("div");
      row.className = "grid-2";
      row.append(
        makeField("Label", textInput(link.label, (v) => (link.label = v))),
        makeField("Target (#section or URL)", textInput(link.href, (v) => (link.href = v)))
      );
      box.append(head, row);
      navStack.appendChild(box);
    });
    navCard.appendChild(navStack);

    const popup = c.site.contactPopup;
    const addPhoneBtn = document.createElement("button");
    addPhoneBtn.type = "button";
    addPhoneBtn.className = "btn btn--secondary btn--sm";
    addPhoneBtn.textContent = "+ Add Phone";
    addPhoneBtn.onclick = () => {
      popup.phones.push({ label: "+212 600 000 000", phone: "+212600000000" });
      updateDirtyUI();
      renderEditor();
    };
    const contactCard = makeCard("Get in Touch Popup", "Shown when clicking 'Get in Touch' or 'Discuss Your Objectives'.", addPhoneBtn);
    const cStack = document.createElement("div");
    cStack.className = "stack";
    const cRow1 = document.createElement("div");
    cRow1.className = "grid-2";
    cRow1.append(
      makeField("Eyebrow", textInput(popup.eyebrow, (v) => (popup.eyebrow = v))),
      makeField("Title", textInput(popup.title, (v) => (popup.title = v)))
    );
    const cRow2 = document.createElement("div");
    cRow2.className = "grid-2";
    cRow2.append(
      makeField("Contact Email", textInput(popup.email, (v) => (popup.email = v))),
      makeField("Footer Note", textInput(popup.note, (v) => (popup.note = v)))
    );
    cStack.append(
      cRow1,
      makeField("Lead Copy", textareaInput(popup.lead, (v) => (popup.lead = v), 2)),
      cRow2
    );
    popup.phones.forEach((ph, idx) => {
      const box = document.createElement("div");
      box.className = "item-card";
      const head = document.createElement("div");
      head.className = "item-card__head";
      head.innerHTML = `<span class="item-card__title">Phone #${idx + 1}</span>`;
      head.appendChild(makeItemControls(popup.phones, idx, renderEditor));
      const row = document.createElement("div");
      row.className = "grid-2";
      row.append(
        makeField("Displayed Number", textInput(ph.label, (v) => (ph.label = v))),
        makeField("Dial Number (no spaces)", textInput(ph.phone, (v) => (ph.phone = v)))
      );
      box.append(head, row);
      cStack.appendChild(box);
    });
    contactCard.appendChild(cStack);

    editorRoot.append(brandCard, navCard, contactCard);
  }

  function renderHeroSection(c) {
    c.hero = c.hero || {};
    const card = makeCard("Hero Portal", "Controls both desktop zoom portal and mobile hero.");
    const stack = document.createElement("div");
    stack.className = "stack";
    const row1 = document.createElement("div");
    row1.className = "grid-2";
    row1.append(
      makeField("Main Portal Word", textInput(c.hero.word, (v) => (c.hero.word = v)), "Keep it short (e.g. Speak) for the zoom portal."),
      makeField("Zoom Focus Letter", textInput(c.hero.focusChar, (v) => (c.hero.focusChar = v)), "Single letter inside the word (e.g. e).")
    );
    const row2 = document.createElement("div");
    row2.className = "grid-2";
    row2.append(
      makeField("Top Eyebrow", textInput(c.hero.eyebrow, (v) => (c.hero.eyebrow = v))),
      makeField("Support Tagline", textInput(c.hero.support, (v) => (c.hero.support = v)))
    );
    stack.append(
      row1,
      row2,
      makeField("Scroll Cue Text", textInput(c.hero.scrollLabel, (v) => (c.hero.scrollLabel = v)))
    );
    card.appendChild(stack);
    editorRoot.appendChild(card);
  }

  function renderStickyTitlesSection(c) {
    if (!Array.isArray(c.stickyTitles)) c.stickyTitles = ["", "", ""];
    const card = makeCard("Sticky Statements", "Use a line break (Enter) to split onto two lines.");
    const stack = document.createElement("div");
    stack.className = "stack";
    for (let i = 0; i < 3; i++) {
      stack.appendChild(
        makeField(`Statement #${i + 1}`, textareaInput(c.stickyTitles[i] || "", (v) => (c.stickyTitles[i] = v), 2))
      );
    }
    card.appendChild(stack);
    editorRoot.appendChild(card);
  }

  function renderDeliveryFormatsSection(c) {
    c.deliveryFormats = c.deliveryFormats || [];
    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "btn btn--primary btn--sm";
    addBtn.textContent = "+ Add Format";
    addBtn.onclick = () => {
      c.deliveryFormats.push({
        title: "New Format",
        description: "Describe this Speak programme...",
        image: "./images/formats/format-01-executive-coaching.jpg?v=1",
        tags: ["Corporate"],
        cta: "Inquire Now",
        href: "mailto:Contact@speak.ma?subject=Inquiry%20-%20SPEAK",
      });
      updateDirtyUI();
      renderEditor();
    };
    const card = makeCard("Delivery Formats Slider", "Alternating split-screen photos & descriptions.", addBtn);
    const stack = document.createElement("div");
    stack.className = "stack";
    c.deliveryFormats.forEach((item, idx) => {
      const box = document.createElement("div");
      box.className = "item-card";
      const head = document.createElement("div");
      head.className = "item-card__head";
      head.innerHTML = `<span class="item-card__title">0${idx + 1} · ${esc(item.title || "Untitled")}</span>`;
      head.appendChild(makeItemControls(c.deliveryFormats, idx, renderEditor));

      const r1 = document.createElement("div");
      r1.className = "grid-2";
      r1.append(
        makeField("Title", textInput(item.title, (v) => (item.title = v))),
        makeField("Tags (comma separated)", textInput((item.tags || []).join(", "), (v) => {
          item.tags = v.split(",").map((s) => s.trim()).filter(Boolean);
        }))
      );
      const r2 = document.createElement("div");
      r2.className = "grid-2";
      r2.append(
        makeField("CTA Button Label", textInput(item.cta, (v) => (item.cta = v))),
        makeField("CTA Link (mailto: or URL)", textInput(item.href, (v) => (item.href = v)))
      );

      box.append(
        head,
        r1,
        makeField("Description", textareaInput(item.description, (v) => (item.description = v), 3)),
        r2,
        makeImagePicker("Format Photo", item.image, (v) => (item.image = v))
      );
      stack.appendChild(box);
    });
    card.appendChild(stack);
    editorRoot.appendChild(card);
  }

  function renderOurApproachSection(c) {
    c.ourApproach = c.ourApproach || { tiers: [{}, {}, {}] };
    const oa = c.ourApproach;
    if (!Array.isArray(oa.tiers) || oa.tiers.length < 3) {
      oa.tiers = [
        { title: "01 · SITUATIONS", line1: "", line2: "" },
        { title: "02 · PRACTICE", line1: "", line2: "" },
        { title: "03 · CONFIDENCE", line1: "", line2: "" },
      ];
    }
    const card = makeCard("Our Approach", "Header, logo emblem, founder quote, and pyramid labels.");
    const stack = document.createElement("div");
    stack.className = "stack";
    const r1 = document.createElement("div");
    r1.className = "grid-2";
    r1.append(
      makeField("Eyebrow", textInput(oa.eyebrow, (v) => (oa.eyebrow = v))),
      makeField("Section Title", textInput(oa.title, (v) => (oa.title = v)))
    );
    const r2 = document.createElement("div");
    r2.className = "grid-2";
    r2.append(
      makeField("Attribution Name", textInput(oa.attributionName, (v) => (oa.attributionName = v))),
      makeField("Attribution Subtitle", textInput(oa.attributionRole, (v) => (oa.attributionRole = v)))
    );
    stack.append(
      r1,
      makeImagePicker("Emblem / Portrait Image", oa.logoImage, (v) => (oa.logoImage = v)),
      makeField("Quote Text", textareaInput(oa.quote, (v) => (oa.quote = v), 4)),
      r2
    );

    const tierNames = ["Bottom Tier (Base)", "Middle Tier", "Top Tier (Peak)"];
    oa.tiers.slice(0, 3).forEach((tier, i) => {
      const box = document.createElement("div");
      box.className = "item-card";
      box.innerHTML = `<div class="item-card__head"><span class="item-card__title">${tierNames[i]}</span></div>`;
      const row = document.createElement("div");
      row.className = "grid-3";
      row.append(
        makeField("Tier Label", textInput(tier.title, (v) => (tier.title = v))),
        makeField("Line 1", textInput(tier.line1, (v) => (tier.line1 = v))),
        makeField("Line 2", textInput(tier.line2, (v) => (tier.line2 = v)))
      );
      box.appendChild(row);
      stack.appendChild(box);
    });

    card.appendChild(stack);
    editorRoot.appendChild(card);
  }

  function renderYouCanScrollSection(c) {
    c.youCanScroll = c.youCanScroll || { words: [] };
    const ycs = c.youCanScroll;
    const card = makeCard("You Can Scroll", "Kinetic word wheel ('With Speak — You can...').");
    const stack = document.createElement("div");
    stack.className = "stack";
    const row = document.createElement("div");
    row.className = "grid-3";
    row.append(
      makeField("Small Prefix ('With')", textInput(ycs.withText, (v) => (ycs.withText = v))),
      makeField("Brand ('Speak')", textInput(ycs.brandText, (v) => (ycs.brandText = v))),
      makeField("Sticky Prefix ('You can')", textInput(ycs.prefix, (v) => (ycs.prefix = v)))
    );
    stack.append(
      makeImagePicker("Brand Mark Image", ycs.markImage, (v) => (ycs.markImage = v)),
      row,
      makeField(
        "Action Words (one word per line)",
        textareaInput((ycs.words || []).join("\n"), (v) => {
          ycs.words = v.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
        }, 10),
        "Each line becomes one animated word in the scroll wheel."
      )
    );
    card.appendChild(stack);
    editorRoot.appendChild(card);
  }

  function renderStorytellingSection(c) {
    c.storytelling = c.storytelling || { paragraphs: [] };
    const st = c.storytelling;
    const addParaBtn = document.createElement("button");
    addParaBtn.type = "button";
    addParaBtn.className = "btn btn--secondary btn--sm";
    addParaBtn.textContent = "+ Add Paragraph";
    addParaBtn.onclick = () => {
      st.paragraphs.push("New story paragraph...");
      updateDirtyUI();
      renderEditor();
    };
    const card = makeCard("Storytelling Section", "Illuminated scroll story with portrait photo.", addParaBtn);
    const stack = document.createElement("div");
    stack.className = "stack";
    const row = document.createElement("div");
    row.className = "grid-2";
    row.append(
      makeField("Credit Name", textInput(st.creditName, (v) => (st.creditName = v))),
      makeField("Credit Role", textInput(st.creditRole, (v) => (st.creditRole = v)))
    );
    stack.append(
      makeField("Section Title", textInput(st.title, (v) => (st.title = v))),
      makeImagePicker("Story Photo (9:16 portrait recommended)", st.image, (v) => (st.image = v)),
      makeField("Photo Alt Description", textInput(st.imageAlt, (v) => (st.imageAlt = v))),
      row
    );

    (st.paragraphs || []).forEach((p, idx) => {
      const box = document.createElement("div");
      box.className = "item-card";
      const head = document.createElement("div");
      head.className = "item-card__head";
      head.innerHTML = `<span class="item-card__title">Paragraph #${idx + 1}</span>`;
      head.appendChild(makeItemControls(st.paragraphs, idx, renderEditor));
      box.append(head, textareaInput(p, (v) => (st.paragraphs[idx] = v), 3));
      stack.appendChild(box);
    });

    card.appendChild(stack);
    editorRoot.appendChild(card);
  }

  function renderGallerySection(c) {
    c.gallery = c.gallery || { items: [] };
    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "btn btn--primary btn--sm";
    addBtn.textContent = "+ Add Photo";
    addBtn.onclick = () => {
      c.gallery.items.push({ title: "New Moment", image: "./images/vault/vault-01.jpeg?v=2" });
      updateDirtyUI();
      renderEditor();
    };
    const card = makeCard("Speak Gallery", "Horizontal zoom slider photos & captions.", addBtn);
    const stack = document.createElement("div");
    stack.className = "stack";
    const row = document.createElement("div");
    row.className = "grid-2";
    row.append(
      makeField("Gallery Title", textInput(c.gallery.title, (v) => (c.gallery.title = v))),
      makeField("Subheading", textInput(c.gallery.subheading, (v) => (c.gallery.subheading = v)))
    );
    stack.appendChild(row);

    const grid = document.createElement("div");
    grid.className = "gallery-edit-grid";
    (c.gallery.items || []).forEach((item, idx) => {
      const box = document.createElement("div");
      box.className = "item-card";
      const head = document.createElement("div");
      head.className = "item-card__head";
      head.innerHTML = `<span class="item-card__title">Slide #${idx + 1}</span>`;
      head.appendChild(makeItemControls(c.gallery.items, idx, renderEditor));
      box.append(
        head,
        makeField("Caption", textInput(item.title, (v) => (item.title = v))),
        makeImagePicker("Slide Image", item.image, (v) => (item.image = v))
      );
      grid.appendChild(box);
    });
    stack.appendChild(grid);
    card.appendChild(stack);
    editorRoot.appendChild(card);
  }

  function renderNetworkingSection(c) {
    c.networking = c.networking || {};
    const n = c.networking;
    const card = makeCard("Networking Section", "Interactive starfield panel inviting professionals to gatherings.");
    const stack = document.createElement("div");
    stack.className = "stack";
    const row = document.createElement("div");
    row.className = "grid-2";
    row.append(
      makeField("CTA Button Label", textInput(n.ctaText, (v) => (n.ctaText = v))),
      makeField("CTA Link (mailto: or URL)", textInput(n.ctaHref, (v) => (n.ctaHref = v)))
    );
    stack.append(
      makeField("Eyebrow", textInput(n.eyebrow, (v) => (n.eyebrow = v))),
      makeField("Title (use Enter for line break)", textareaInput(n.title, (v) => (n.title = v), 2)),
      makeField("Description", textareaInput(n.copy, (v) => (n.copy = v), 3)),
      row
    );
    card.appendChild(stack);
    editorRoot.appendChild(card);
  }

  function renderEventsSection(c) {
    c.events = c.events || { items: [] };
    const items = c.events.items;
    if (state.selectedEventIdx >= items.length) state.selectedEventIdx = Math.max(0, items.length - 1);

    const settingsCard = makeCard("Events Settings", "Section heading & registration form email recipients.");
    const sRow = document.createElement("div");
    sRow.className = "grid-3";
    sRow.append(
      makeField("Section Heading", textInput(c.events.sectionTitle, (v) => (c.events.sectionTitle = v))),
      makeField("Primary Registration Email", textInput(c.events.registrationEmail, (v) => (c.events.registrationEmail = v))),
      makeField("CC Registration Email", textInput(c.events.registrationCc, (v) => (c.events.registrationCc = v)))
    );
    settingsCard.appendChild(sRow);

    const addEvBtn = document.createElement("button");
    addEvBtn.type = "button";
    addEvBtn.className = "btn btn--primary btn--sm";
    addEvBtn.textContent = "+ Add New Event";
    addEvBtn.onclick = () => {
      const slug = "speak-event-" + (items.length + 1);
      items.push({
        slug,
        status: "upcoming",
        month: "Feb",
        day: "15",
        tag: "Workshop",
        title: "New Speak Event",
        cardDesc: "Short summary shown on the homepage card.",
        lead: "Full introduction shown at the top of the event detail page.",
        promiseIntro: "What participants will experience during this event.",
        dateShort: "Samedi 15 févr. 2027",
        dateLong: "Samedi 15 février 2027",
        place: "Marrakech",
        time: "09:00 - 17:00",
        format: "Workshop (présentiel)",
        image: "./images/formats/format-01-executive-coaching.jpg?v=1",
        values: ["Pratique interactive", "Networking ciblé"],
        agenda: [{ time: "09:00 - 10:00", title: "Accueil", desc: "Introduction et tour de table.", type: "session" }],
        speaker: { name: "Speak Team", role: "Facilitator · Speak", bio: "", image: "./images/formats/format-01-executive-coaching.jpg?v=1" },
        audience: ["Managers & dirigeants", "Entrepreneurs"],
      });
      state.selectedEventIdx = items.length - 1;
      updateDirtyUI();
      renderEditor();
    };

    const listCard = makeCard("All Events", "Click any event below to edit its card & full detail page.", addEvBtn);
    const grid = document.createElement("div");
    grid.className = "events-list";
    items.forEach((ev, idx) => {
      const tile = document.createElement("div");
      tile.className = "event-tile" + (idx === state.selectedEventIdx ? " is-selected" : "");
      const statusPill = ev.status === "past" ? "pill--past" : "pill--upcoming";
      tile.innerHTML = `
        <div class="event-tile__img"><img src="${esc(resolvePreviewUrl(ev.image))}" alt=""></div>
        <div class="event-tile__body">
          <div class="event-tile__meta">
            <span>${esc(ev.month || "")} ${esc(ev.day || "")} · ${esc(ev.tag || "")}</span>
            <span class="pill ${statusPill}">${ev.status === "past" ? "Past" : "Upcoming"}</span>
          </div>
          <div class="event-tile__title">${esc(ev.title || "Untitled Event")}</div>
          <div class="muted-sm">${esc(ev.place || "")}</div>
        </div>
      `;
      tile.onclick = () => {
        state.selectedEventIdx = idx;
        renderEditor();
      };
      grid.appendChild(tile);
    });
    listCard.appendChild(grid);
    editorRoot.append(settingsCard, listCard);

    const ev = items[state.selectedEventIdx];
    if (!ev) return;

    ev.speaker = ev.speaker || { name: "", role: "", bio: "", image: "" };
    ev.agenda = ev.agenda || [];
    ev.values = ev.values || [];
    ev.audience = ev.audience || [];

    const evActions = document.createElement("div");
    evActions.className = "item-actions";
    const openLink = document.createElement("a");
    openLink.href = `/event.html?id=${encodeURIComponent(ev.slug)}`;
    openLink.target = "_blank";
    openLink.rel = "noopener";
    openLink.className = "btn btn--secondary btn--xs";
    openLink.textContent = "Open Page ↗";
    const dupBtn = document.createElement("button");
    dupBtn.type = "button";
    dupBtn.className = "btn btn--secondary btn--xs";
    dupBtn.textContent = "Duplicate";
    dupBtn.onclick = () => {
      const copy = JSON.parse(JSON.stringify(ev));
      copy.slug = ev.slug + "-copy";
      copy.title = ev.title + " (Copy)";
      items.splice(state.selectedEventIdx + 1, 0, copy);
      state.selectedEventIdx += 1;
      updateDirtyUI();
      renderEditor();
    };
    evActions.append(openLink, dupBtn, makeItemControls(items, state.selectedEventIdx, renderEditor));

    const detailCard = makeCard(`Editing: ${ev.title || "Event"}`, `URL: /event.html?id=${ev.slug}`, evActions);
    const stack = document.createElement("div");
    stack.className = "stack";

    const statusSelect = document.createElement("select");
    statusSelect.className = "select";
    statusSelect.innerHTML = `<option value="upcoming">Upcoming</option><option value="past">Past</option>`;
    statusSelect.value = ev.status === "past" ? "past" : "upcoming";
    statusSelect.onchange = () => {
      ev.status = statusSelect.value;
      updateDirtyUI();
      renderEditor();
    };

    const r1 = document.createElement("div");
    r1.className = "grid-3";
    r1.append(
      makeField("Event Title", textInput(ev.title, (v) => (ev.title = v))),
      makeField("Tag (e.g. Workshop, Masterclass)", textInput(ev.tag, (v) => (ev.tag = v))),
      makeField("Status", statusSelect)
    );

    const r2 = document.createElement("div");
    r2.className = "grid-3";
    r2.append(
      makeField("URL Slug (unique ID)", textInput(ev.slug, (v) => (ev.slug = v.toLowerCase().replace(/[^a-z0-9-]+/g, "-")))),
      makeField("Card Month (e.g. Dec, Jan)", textInput(ev.month, (v) => (ev.month = v))),
      makeField("Card Day (e.g. 16)", textInput(ev.day, (v) => (ev.day = v)))
    );

    const r3 = document.createElement("div");
    r3.className = "grid-2";
    r3.append(
      makeField("Short Date (Detail Header)", textInput(ev.dateShort, (v) => (ev.dateShort = v))),
      makeField("Full Date (Footer & Emails)", textInput(ev.dateLong, (v) => (ev.dateLong = v)))
    );

    const r4 = document.createElement("div");
    r4.className = "grid-3";
    r4.append(
      makeField("Venue / Place", textInput(ev.place, (v) => (ev.place = v))),
      makeField("Time / Hours", textInput(ev.time, (v) => (ev.time = v))),
      makeField("Format", textInput(ev.format, (v) => (ev.format = v)))
    );

    stack.append(
      r1,
      r2,
      makeField("Homepage Card Summary", textInput(ev.cardDesc, (v) => (ev.cardDesc = v))),
      makeImagePicker("Event Cover Photo", ev.image, (v) => (ev.image = v)),
      r3,
      r4,
      makeField("Detail Page Lead", textareaInput(ev.lead, (v) => (ev.lead = v), 2)),
      makeField("Promise / Highlight Sentence", textareaInput(ev.promiseIntro, (v) => (ev.promiseIntro = v), 2)),
      (() => {
        const two = document.createElement("div");
        two.className = "grid-2";
        two.append(
          makeField(
            "Key Values / Takeaways (one per line)",
            textareaInput(ev.values.join("\n"), (v) => (ev.values = v.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)), 5)
          ),
          makeField(
            "Target Audience (one per line)",
            textareaInput(ev.audience.join("\n"), (v) => (ev.audience = v.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)), 5)
          )
        );
        return two;
      })()
    );

    // Speaker block
    const spBox = document.createElement("div");
    spBox.className = "item-card";
    spBox.innerHTML = `<div class="item-card__head"><span class="item-card__title">Speaker / Facilitator</span></div>`;
    const spRow = document.createElement("div");
    spRow.className = "grid-2";
    spRow.append(
      makeField("Speaker Name", textInput(ev.speaker.name, (v) => (ev.speaker.name = v))),
      makeField("Speaker Role", textInput(ev.speaker.role, (v) => (ev.speaker.role = v)))
    );
    spBox.append(
      spRow,
      makeField("Speaker Bio", textareaInput(ev.speaker.bio, (v) => (ev.speaker.bio = v), 2)),
      makeImagePicker("Speaker Photo", ev.speaker.image, (v) => (ev.speaker.image = v))
    );
    stack.appendChild(spBox);

    // Agenda block
    const agBox = document.createElement("div");
    agBox.className = "item-card";
    const agHead = document.createElement("div");
    agHead.className = "item-card__head";
    agHead.innerHTML = `<span class="item-card__title">Event Programme / Agenda (${ev.agenda.length})</span>`;
    const addAgBtn = document.createElement("button");
    addAgBtn.type = "button";
    addAgBtn.className = "btn btn--secondary btn--xs";
    addAgBtn.textContent = "+ Add Slot";
    addAgBtn.onclick = () => {
      ev.agenda.push({ time: "10:00 - 11:00", title: "Session", desc: "", type: "session" });
      updateDirtyUI();
      renderEditor();
    };
    agHead.appendChild(addAgBtn);
    agBox.appendChild(agHead);

    ev.agenda.forEach((slot, sIdx) => {
      const slotWrap = document.createElement("div");
      slotWrap.className = "stack";
      slotWrap.style.paddingTop = "8px";
      slotWrap.style.borderTop = sIdx > 0 ? "1px solid var(--border)" : "none";

      const typeSel = document.createElement("select");
      typeSel.className = "select";
      typeSel.innerHTML = `<option value="session">Session</option><option value="break">Break</option>`;
      typeSel.value = slot.type === "break" ? "break" : "session";
      typeSel.onchange = () => {
        slot.type = typeSel.value;
        updateDirtyUI();
      };

      const topRow = document.createElement("div");
      topRow.className = "agenda-row";
      topRow.append(
        textInput(slot.time, (v) => (slot.time = v), "09:00 - 10:00"),
        textInput(slot.title, (v) => (slot.title = v), "Slot title"),
        typeSel,
        makeItemControls(ev.agenda, sIdx, renderEditor)
      );
      slotWrap.append(topRow, textInput(slot.desc, (v) => (slot.desc = v), "Optional description..."));
      agBox.appendChild(slotWrap);
    });
    stack.appendChild(agBox);

    detailCard.appendChild(stack);
    editorRoot.appendChild(detailCard);
  }

  function renderServicesSection(c) {
    c.services = c.services || { items: [], sloganBodies: [] };
    const s = c.services;
    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "btn btn--primary btn--sm";
    addBtn.textContent = "+ Add Situation";
    addBtn.onclick = () => {
      s.items.push({ title: "New Situation", image: "./images/vault/vault-08.jpeg?v=3", alt: "" });
      updateDirtyUI();
      renderEditor();
    };
    const card = makeCard("Key Communication Situations", "Hover list with matching photos & bottom slogan.", addBtn);
    const stack = document.createElement("div");
    stack.className = "stack";
    stack.appendChild(makeField("Section Label", textInput(s.label, (v) => (s.label = v))));

    (s.items || []).forEach((item, idx) => {
      const box = document.createElement("div");
      box.className = "item-card";
      const head = document.createElement("div");
      head.className = "item-card__head";
      head.innerHTML = `<span class="item-card__title">Situation #${idx + 1}</span>`;
      head.appendChild(makeItemControls(s.items, idx, renderEditor));
      const row = document.createElement("div");
      row.className = "grid-2";
      row.append(
        makeField("Situation Title", textInput(item.title, (v) => (item.title = v))),
        makeField("Image Alt Text", textInput(item.alt, (v) => (item.alt = v)))
      );
      box.append(head, row, makeImagePicker("Hover Photo", item.image, (v) => (item.image = v)));
      stack.appendChild(box);
    });

    const sloganBox = document.createElement("div");
    sloganBox.className = "item-card";
    sloganBox.innerHTML = `<div class="item-card__head"><span class="item-card__title">Scroll-Highlighted Slogan</span></div>`;
    sloganBox.append(
      makeField("Lead Line", textInput(s.sloganLead, (v) => (s.sloganLead = v))),
      makeField(
        "Supporting Lines (one per line)",
        textareaInput((s.sloganBodies || []).join("\n"), (v) => {
          s.sloganBodies = v.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        }, 4)
      )
    );
    stack.appendChild(sloganBox);
    card.appendChild(stack);
    editorRoot.appendChild(card);
  }

  function renderFaqSection(c) {
    c.faq = c.faq || { items: [] };
    const f = c.faq;
    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "btn btn--primary btn--sm";
    addBtn.textContent = "+ Add Question";
    addBtn.onclick = () => {
      f.items.push({ question: "New question?", answer: "Answer here..." });
      updateDirtyUI();
      renderEditor();
    };
    const card = makeCard("Frequently Asked Questions", "Accordion items displayed near the bottom of the page.", addBtn);
    const stack = document.createElement("div");
    stack.className = "stack";
    const r1 = document.createElement("div");
    r1.className = "grid-2";
    r1.append(
      makeField("Section Label", textInput(f.label, (v) => (f.label = v))),
      makeField("Heading (use Enter for line break)", textareaInput(f.title, (v) => (f.title = v), 2))
    );
    stack.appendChild(r1);

    (f.items || []).forEach((item, idx) => {
      const box = document.createElement("div");
      box.className = "item-card";
      const head = document.createElement("div");
      head.className = "item-card__head";
      head.innerHTML = `<span class="item-card__title">Q#${idx + 1}</span>`;
      head.appendChild(makeItemControls(f.items, idx, renderEditor));
      box.append(
        head,
        makeField("Question", textInput(item.question, (v) => (item.question = v))),
        makeField("Answer", textareaInput(item.answer, (v) => (item.answer = v), 3))
      );
      stack.appendChild(box);
    });
    card.appendChild(stack);

    const ctaCard = makeCard("Closing Call-to-Action", "Banner right below the FAQ.");
    const cStack = document.createElement("div");
    cStack.className = "stack";
    const r2 = document.createElement("div");
    r2.className = "grid-2";
    r2.append(
      makeField("Line 1", textInput(f.ctaLine1, (v) => (f.ctaLine1 = v))),
      makeField("Line 2 (Light)", textInput(f.ctaLine2, (v) => (f.ctaLine2 = v)))
    );
    cStack.append(r2, makeField("Button Text", textInput(f.ctaButton, (v) => (f.ctaButton = v))));
    ctaCard.appendChild(cStack);

    editorRoot.append(card, ctaCard);
  }

  function renderFooterSection(c) {
    c.footer = c.footer || { socialLinks: [] };
    const ft = c.footer;
    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "btn btn--secondary btn--sm";
    addBtn.textContent = "+ Add Social Link";
    addBtn.onclick = () => {
      ft.socialLinks.push({ label: "YouTube", href: "https://" });
      updateDirtyUI();
      renderEditor();
    };
    const card = makeCard("Footer", "Links, legal line, tagline, and huge footer wordmark.", addBtn);
    const stack = document.createElement("div");
    stack.className = "stack";

    (ft.socialLinks || []).forEach((s, idx) => {
      const box = document.createElement("div");
      box.className = "item-card";
      const head = document.createElement("div");
      head.className = "item-card__head";
      head.innerHTML = `<span class="item-card__title">Social #${idx + 1}</span>`;
      head.appendChild(makeItemControls(ft.socialLinks, idx, renderEditor));
      const row = document.createElement("div");
      row.className = "grid-2";
      row.append(
        makeField("Label", textInput(s.label, (v) => (s.label = v))),
        makeField("URL", textInput(s.href, (v) => (s.href = v)))
      );
      box.append(head, row);
      stack.appendChild(box);
    });

    const r1 = document.createElement("div");
    r1.className = "grid-2";
    r1.append(
      makeField("Contact Link Label", textInput(ft.contactLabel, (v) => (ft.contactLabel = v))),
      makeField("Contact Link (mailto:)", textInput(ft.contactHref, (v) => (ft.contactHref = v)))
    );
    const r2 = document.createElement("div");
    r2.className = "grid-3";
    r2.append(
      makeField("Copyright Text", textInput(ft.copyright, (v) => (ft.copyright = v))),
      makeField("Right Tagline", textInput(ft.tagline, (v) => (ft.tagline = v))),
      makeField("Large Brand Wordmark", textInput(ft.wordmark, (v) => (ft.wordmark = v)))
    );

    stack.append(r1, r2);
    card.appendChild(stack);
    editorRoot.appendChild(card);
  }

  function renderMediaSection() {
    const uploadLabel = document.createElement("label");
    uploadLabel.className = "btn btn--primary btn--sm file-btn";
    uploadLabel.innerHTML = "<span>+ Upload Photo</span>";
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = "image/*";
    fileInput.hidden = true;
    fileInput.onchange = async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      try {
        await uploadFile(file);
        renderEditor();
      } catch (err) {
        toast(`Upload failed: ${esc(err.message)}`, "error");
      } finally {
        fileInput.value = "";
      }
    };
    uploadLabel.appendChild(fileInput);

    const card = makeCard("Media Library", "Click any image to copy its path to your clipboard.", uploadLabel);
    const search = document.createElement("input");
    search.type = "search";
    search.className = "input";
    search.placeholder = "Search images by name or folder...";
    search.style.marginBottom = "16px";

    const grid = document.createElement("div");
    grid.className = "media-grid media-grid--page";
    grid.innerHTML = '<p class="muted-sm">Loading media library...</p>';
    card.append(search, grid);
    editorRoot.appendChild(card);

    const onPick = (item) => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(item.path).then(() => {
          toast(`Copied path: <code>${esc(item.path)}</code>`, "success");
        });
      } else {
        prompt("Image path:", item.path);
      }
    };

    search.oninput = () => renderMediaGrid(grid, search.value, onPick);
    loadMedia()
      .then(() => renderMediaGrid(grid, search.value, onPick))
      .catch((err) => {
        grid.innerHTML = `<p class="form-error">${esc(err.message)}</p>`;
      });
  }

  function renderEditor() {
    renderSidebar();
    const sec = SECTIONS.find((s) => s.id === state.activeSection) || SECTIONS[0];
    sectionTitle.textContent = sec.title;
    sectionDesc.textContent = sec.desc;
    editorRoot.innerHTML = "";
    if (!state.content) return;

    switch (sec.id) {
      case "site": renderSiteSection(state.content); break;
      case "hero": renderHeroSection(state.content); break;
      case "stickyTitles": renderStickyTitlesSection(state.content); break;
      case "deliveryFormats": renderDeliveryFormatsSection(state.content); break;
      case "ourApproach": renderOurApproachSection(state.content); break;
      case "youCanScroll": renderYouCanScrollSection(state.content); break;
      case "storytelling": renderStorytellingSection(state.content); break;
      case "gallery": renderGallerySection(state.content); break;
      case "networking": renderNetworkingSection(state.content); break;
      case "events": renderEventsSection(state.content); break;
      case "services": renderServicesSection(state.content); break;
      case "faq": renderFaqSection(state.content); break;
      case "footer": renderFooterSection(state.content); break;
      case "media": renderMediaSection(); break;
    }
  }

  async function publishChanges() {
    if (state.saving || !state.content) return;
    state.saving = true;
    publishBtn.disabled = true;
    publishBtn.textContent = "Publishing...";
    try {
      const res = await api("/api/cms-save", {
        method: "POST",
        body: JSON.stringify({
          content: state.content,
          message: `CMS: update ${state.activeSection}`,
        }),
      });
      state.originalJson = JSON.stringify(state.content);
      updateDirtyUI();
      if (res.mode === "github") {
        const link = res.commitUrl
          ? ` <a href="${esc(res.commitUrl)}" target="_blank" rel="noopener">View commit</a>`
          : "";
        toast(`Published! Vercel will redeploy the live site in ~15–30s.${link}`, "success");
      } else {
        toast("Saved locally! Refresh the website to see your updates immediately.", "success");
      }
    } catch (err) {
      toast(`Publish failed: ${esc(err.message)}`, "error");
    } finally {
      state.saving = false;
      publishBtn.disabled = false;
      publishBtn.textContent = "Publish Changes";
    }
  }

  async function enterApp() {
    loginView.hidden = true;
    appView.hidden = false;
    const cfg = state.configured || {};
    if (cfg.mode === "github") {
      modeBadge.textContent = `GitHub Sync · ${cfg.repo} (${cfg.branch})`;
      envWarningBanner.hidden = true;
    } else if (cfg.mode === "local") {
      modeBadge.textContent = "Local Mode · data/cms-content.js";
      envWarningBanner.hidden = true;
    } else {
      modeBadge.textContent = "Setup needed: GITHUB_TOKEN";
      envWarningBanner.hidden = false;
      envWarningBanner.innerHTML =
        `<strong>Almost ready:</strong> Add <code>GITHUB_TOKEN</code> (Fine-Grained PAT with <em>Contents: Read &amp; write</em> on <code>${esc(cfg.repo)}</code>) in Vercel &rarr; Settings &rarr; Environment Variables, then redeploy so Publish can save changes.`;
    }

    editorRoot.innerHTML = '<div class="card"><p class="muted-sm">Loading site content...</p></div>';
    try {
      const data = await api("/api/cms-content");
      state.content = data.content;
      state.originalJson = JSON.stringify(data.content);
      updateDirtyUI();
      renderEditor();
    } catch (err) {
      editorRoot.innerHTML = `<div class="card"><p class="form-error">Could not load content: ${esc(err.message)}</p></div>`;
    }
  }

  function showLogin() {
    appView.hidden = true;
    loginView.hidden = false;
    const cfg = state.configured || {};
    if (cfg.vercel && !cfg.passwordSet) {
      setupAlert.hidden = false;
      setupAlert.innerHTML =
        `<strong>First-time Vercel setup:</strong> Add <code>ADMIN_PASSWORD</code> and <code>GITHUB_TOKEN</code> in Vercel &rarr; Project Settings &rarr; Environment Variables, then redeploy.`;
    } else if (!cfg.vercel && !cfg.passwordSet) {
      setupAlert.hidden = false;
      setupAlert.innerHTML =
        `<strong>Local dev mode:</strong> Default password is <code>speak2026</code> (or set <code>ADMIN_PASSWORD</code> in your environment).`;
    } else {
      setupAlert.hidden = true;
    }
    setTimeout(() => loginPassword && loginPassword.focus(), 50);
  }

  function openMobileSidebar() {
    sidebar.classList.add("is-open");
    sidebarBackdrop.hidden = false;
  }
  function closeMobileSidebar() {
    sidebar.classList.remove("is-open");
    sidebarBackdrop.hidden = true;
  }

  // Event listeners
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginError.hidden = true;
    loginSubmit.disabled = true;
    loginSubmit.textContent = "Signing in...";
    try {
      await api("/api/cms-auth", {
        method: "POST",
        body: JSON.stringify({ password: loginPassword.value }),
      });
      loginPassword.value = "";
      await enterApp();
    } catch (err) {
      loginError.textContent = err.message || "Login failed.";
      loginError.hidden = false;
    } finally {
      loginSubmit.disabled = false;
      loginSubmit.textContent = "Sign in to CMS";
    }
  });

  $("logout-btn").addEventListener("click", async () => {
    if (isDirty() && !confirm("You have unsaved changes. Sign out anyway?")) return;
    await api("/api/cms-auth", { method: "DELETE" }).catch(() => {});
    state.content = null;
    state.originalJson = "";
    showLogin();
  });

  publishBtn.addEventListener("click", publishChanges);

  discardBtn.addEventListener("click", () => {
    if (!confirm("Discard all unsaved edits?")) return;
    state.content = JSON.parse(state.originalJson);
    updateDirtyUI();
    renderEditor();
    toast("Unsaved changes discarded.");
  });

  $("sidebar-open").addEventListener("click", openMobileSidebar);
  $("sidebar-close").addEventListener("click", closeMobileSidebar);
  sidebarBackdrop.addEventListener("click", closeMobileSidebar);

  document.querySelectorAll("[data-close-media]").forEach((el) => {
    el.addEventListener("click", closeMediaPicker);
  });

  mediaSearch.addEventListener("input", () => {
    renderMediaGrid(mediaModalGrid, mediaSearch.value, (item) => {
      if (state.mediaCallback) state.mediaCallback(item.path);
      closeMediaPicker();
    });
  });

  mediaModalUpload.addEventListener("change", async () => {
    const file = mediaModalUpload.files && mediaModalUpload.files[0];
    if (!file) return;
    try {
      const path = await uploadFile(file);
      if (state.mediaCallback) state.mediaCallback(path);
      closeMediaPicker();
    } catch (err) {
      toast(`Upload failed: ${esc(err.message)}`, "error");
    } finally {
      mediaModalUpload.value = "";
    }
  });

  window.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
      if (!appView.hidden) {
        e.preventDefault();
        publishChanges();
      }
    } else if (e.key === "Escape" && !mediaModal.hidden) {
      closeMediaPicker();
    }
  });

  window.addEventListener("beforeunload", (e) => {
    if (isDirty()) {
      e.preventDefault();
      e.returnValue = "";
    }
  });

  // Boot
  (async function boot() {
    try {
      const status = await api("/api/cms-auth");
      state.configured = status.configured;
      if (status.authenticated) {
        await enterApp();
      } else {
        showLogin();
      }
    } catch (err) {
      showLogin();
      loginError.textContent = "Could not reach CMS API: " + err.message;
      loginError.hidden = false;
    }
  })();
})();
