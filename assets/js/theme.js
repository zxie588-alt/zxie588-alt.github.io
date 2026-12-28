/* Theme handling: dark/light with persistence + midnight by default.
   Runs synchronously in <head> so data-theme is set before first paint
   (no flash), then injects the nav toggle button once the DOM is ready. */
(function () {
  var root = document.documentElement;

  function resolveInitial() {
    try {
      var stored = localStorage.getItem("theme");
      if (stored === "dark" || stored === "light") return stored;
    } catch (e) {}
    return "dark";
  }

  // Apply immediately to avoid a flash of the wrong theme.
  root.setAttribute("data-theme", resolveInitial());

  function buildToggle() {
    var nav = document.querySelector(".nav-utilities") || document.querySelector(".nav-links");
    if (!nav || document.querySelector(".theme-toggle")) return;

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "theme-toggle";
    btn.setAttribute("aria-label", "Toggle dark mode");
    btn.title = "Toggle dark / light mode";

    function sync() {
      var dark = root.getAttribute("data-theme") === "dark";
      btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.7" aria-hidden="true">' + (dark ?
        '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>' :
        '<path d="M20 15A9 9 0 0 1 9 3a9.1 9.1 0 1 0 11 12Z"/>') + '</svg>';
      btn.setAttribute("aria-pressed", dark ? "true" : "false");
    }

    btn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch (e) {}
      sync();
    });

    sync();
    nav.appendChild(btn);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", buildToggle);
  } else {
    buildToggle();
  }
})();
