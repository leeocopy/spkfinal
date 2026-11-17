/* Lazy-load heavy Speak section bundles when near viewport (or hash target). */
(function () {
  // Glyph loads eagerly in HTML (hero) — only defer below-the-fold React bundles.
  var SECTIONS = [
    {
      selector: "[data-our-approach]",
      src: "./js/our-approach.js?v=14",
      hashes: ["#approach"],
    },
    {
      selector: "[data-gravity-networking]",
      src: "./js/gravity-networking.js?v=2",
      hashes: ["#networking"],
    },
  ];

  var loading = Object.create(null);

  function loadScript(src) {
    if (loading[src]) return loading[src];
    loading[src] = new Promise(function (resolve, reject) {
      if (document.querySelector('script[data-speak-lazy="' + src + '"]')) {
        resolve();
        return;
      }
      var script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.dataset.speakLazy = src;
      script.onload = function () {
        resolve();
      };
      script.onerror = function () {
        reject(new Error("Failed to load " + src));
      };
      document.body.appendChild(script);
    });
    return loading[src];
  }

  function loadForHash(hash) {
    if (!hash || hash === "#") return;
    SECTIONS.forEach(function (section) {
      if (section.hashes.indexOf(hash) !== -1) {
        loadScript(section.src);
      }
    });
  }

  function observeSection(section) {
    var el = document.querySelector(section.selector);
    if (!el) return;

    if (!("IntersectionObserver" in window)) {
      loadScript(section.src);
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          observer.disconnect();
          loadScript(section.src);
        });
      },
      {
        root: null,
        rootMargin: "900px 0px",
        threshold: 0.01,
      }
    );

    observer.observe(el);
  }

  function init() {
    loadForHash(window.location.hash);

    SECTIONS.forEach(observeSection);

    window.addEventListener("hashchange", function () {
      loadForHash(window.location.hash);
    });

    document.addEventListener(
      "click",
      function (event) {
        var anchor = event.target && event.target.closest ? event.target.closest("a[href^='#']") : null;
        if (!anchor) return;
        loadForHash(anchor.getAttribute("href"));
      },
      true
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
