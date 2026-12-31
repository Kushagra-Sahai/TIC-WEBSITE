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

  // Keep the embed opt-in through same-origin page navigation. The server
  // allows framing only on requests carrying this flag.
  if (new URLSearchParams(window.location.search).get("portalEmbed") === "1") {
    document.addEventListener("click", (event) => {
      const anchor = event.target.closest?.("a[href]");
      if (!anchor || anchor.target === "_blank" || event.defaultPrevented) return;
      const destination = new URL(anchor.href, window.location.href);
      if (destination.origin !== window.location.origin || destination.hash === window.location.hash) return;
      destination.searchParams.set("portalEmbed", "1");
      anchor.href = destination.href;
    }, true);
  }
})();
