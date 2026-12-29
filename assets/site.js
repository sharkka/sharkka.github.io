(function () {
  var root = document.documentElement;
  var buttons = document.querySelectorAll("[data-set-theme]");
  var themeMeta = document.querySelector('meta[name="theme-color"]');

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    root.style.colorScheme = theme;
    try { localStorage.setItem("theme", theme); } catch (e) {}
    buttons.forEach(function (button) {
      button.setAttribute("aria-pressed", button.getAttribute("data-set-theme") === theme ? "true" : "false");
    });
    if (themeMeta) {
      themeMeta.setAttribute("content", theme === "dark" ? "#0d1117" : "#ffffff");
    }
  }

  function markCurrent() {
    var column = document.body.getAttribute("data-column");
    document.querySelectorAll("nav a[data-column]").forEach(function (link) {
      var on = !!column && link.getAttribute("data-column") === column;
      link.classList.toggle("is-current", on);
      if (on) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  applyTheme(root.getAttribute("data-theme") === "dark" ? "dark" : "light");
  buttons.forEach(function (button) {
    button.addEventListener("click", function () {
      applyTheme(button.getAttribute("data-set-theme"));
    });
  });
  markCurrent();
  window.Site = { applyTheme: applyTheme, markCurrent: markCurrent };
})();
