(() => {
  "use strict";
  const $ = selector => document.querySelector(selector);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const origin = local ? location.origin : "https://162.35.161.178";
  const version = /^\d{1,5}\.\d{1,5}\.\d{1,5}$/;
  const download = $(".download");
  const retry = $("#retry");
  const checksum = $("#zip-hash");
  const copy = checksum.querySelector("button");
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(checksum.querySelector("code").textContent);
      copy.textContent = "Copied";
    } catch {
      copy.textContent = "Select the hash above to copy";
    }
  };
  function unavailable(paused) {
    checksum.hidden = true;
    download.removeAttribute("href");
    download.setAttribute("aria-disabled", "true");
    $(".download span").textContent = paused ? "Downloads paused" : "Download unavailable";
    $("#build").textContent = paused ? "Downloads are temporarily paused. Please check back later." : "Could not reach the download service. Check your connection or try again shortly.";
    retry.hidden = false;
  }
  let loading = false;
  const invitations = document.querySelectorAll('a[href^="https://discord.gg/"]');
  const defaults = Array.from(invitations, link => link.href);
  async function sync() {
    if (loading || document.hidden) return;
    loading = true;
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
    } finally { loading = false; }
    const validInvite = typeof data.discord === "string" && /^https:\/\/discord\.gg\/[\w-]+$/.test(data.discord);
    invitations.forEach((link,i) => link.href = validInvite ? data.discord : defaults[i]);
    if (data.available !== false && typeof data.version === "string" && version.test(data.version) && Number.isSafeInteger(data.size) && data.size > 0) {
      checksum.hidden = !/^[a-f0-9]{64}$/.test(data.sha256);
      if (!checksum.hidden && checksum.querySelector("code").textContent !== data.sha256) {
        checksum.querySelector("code").textContent = data.sha256;
        copy.textContent = "Copy SHA-256";
      }
      download.href = origin + "/updates/windows-x64/portable/eDDitor-" + data.version + "-win64.zip?source=website";
      download.removeAttribute("aria-disabled");
      $(".download span").textContent = "Download for Windows";
      $("#build").textContent = "v" + data.version + " · x64 · Portable ZIP · " + (data.size/1048576).toFixed(1) + " MiB";
    } else unavailable(data.available === false);
  }
  retry.onclick = sync;
  document.addEventListener("visibilitychange",sync);
  setInterval(sync,30000);
  window.addEventListener("pageshow", event => { if (event.persisted) sync(); });
  sync();
})();
