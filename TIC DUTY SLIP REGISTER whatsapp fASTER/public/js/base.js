(() => {
  const source = document.currentScript?.src || window.location.href;
  const basePath = new URL("../", source).pathname;

  function url(value = "") {
    const path = String(value || "");
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(path)) {
      return path;
    }
    if (basePath !== "/" && (path === basePath || path.startsWith(`${basePath}/`))) {
      return path;
    }
    return `${basePath}${path.replace(/^\/+/, "")}`;
  }

  window.TicApp = { basePath, url };
})();
