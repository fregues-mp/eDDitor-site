(() => {
  "use strict";
  const $ = selector => document.querySelector(selector);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const origin = local ? location.origin : "https://162.35.161.178";
  const version = /^\d{1,5}\.\d{1,5}\.\d{1,5}$/;
  const download = $(".download");
  const retry = $("#retry");
  function unavailable(paused) {
    download.removeAttribute("href");
    download.setAttribute("aria-disabled", "true");
    $(".download span").textContent = paused ? "Downloads paused" : "Download unavailable";
    $("#build").textContent = "Windows x64 · Portable ZIP";
    retry.hidden = false;
  }
  async function sync() {
    retry.hidden = true;
    let data;
    try {
      const response = await fetch(origin + "/admin/website.json", {
        credentials:"omit", cache:"no-store", signal:AbortSignal.timeout(8000)
      });
      if (!response.ok) throw new Error("Studio unavailable");
      data = await response.json();
      if (!data || typeof data !== "object") throw new Error("Missing release");
    } catch {
      unavailable(false);
      return;
    }
    if (data.headline) $("#headline").textContent = data.headline;
    if (/^https:\/\/discord\.gg\/[\w-]+$/.test(data.discord))
      document.querySelectorAll('a[href^="https://discord.gg/"]').forEach(link => link.href = data.discord);
    if (data.available !== false && version.test(data.version) && Number.isSafeInteger(data.size) && data.size > 0) {
      download.href = origin + "/updates/windows-x64/portable/eDDitor-" + data.version + "-win64.zip";
      download.removeAttribute("aria-disabled");
      $(".download span").textContent = "Download for Windows";
      $("#build").textContent = "v" + data.version + " · x64 · Portable ZIP · " + (data.size/1048576).toFixed(1) + " MiB";
    } else unavailable(data.available === false);
  }
  retry.onclick = sync;
  window.addEventListener("pageshow", event => { if (event.persisted) sync(); });
  sync();
})();
