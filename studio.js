(() => {
  "use strict";
  const $ = selector => document.querySelector(selector);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const origin = local ? location.origin : "https://162.35.161.178";
  const version = /^\d{1,5}\.\d{1,5}\.\d{1,5}$/;
  const download = $(".download");
  // One random token per page load. Never persist it or send a referring URL.
  function measureVisits() {
    if (navigator.globalPrivacyControl || navigator.doNotTrack === "1" || navigator.webdriver ||
        !window.crypto?.getRandomValues) return;
    const randomCode = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n=>n.toString(16).padStart(2,"0")).join("");
    const token = randomCode();
    // The browser code never goes on download links. A blocked storage
    // area still allows measuring the visit, but cannot identify a return.
    const key = "edditor-site.audience.v1";
    function browserCode() {
      try {
        const now = Date.now();
        const [id, expiry] = (localStorage.getItem(key) || "").split(".");
        if (/^[a-f0-9]{32}$/.test(id) && Number(expiry)>now) return id;
        const next = randomCode();
        localStorage.setItem(key,next+"."+(now+30*86400000));
        return next;
      } catch { return ""; }
    }
    let source = "direct";
    if (document.referrer) {
      const host = new URL(document.referrer).hostname;
      const from = name => host === name || host.endsWith("." + name);
      if (from("discord.com") || from("discord.gg")) source = "discord";
      else if (from("github.com") || from("github.io")) source = "github";
      else if (from("bing.com") || from("duckduckgo.com") || /(^|[.])google[.][a-z.]+$/.test(host)) source = "search";
      else if (from("youtube.com") || from("youtu.be")) source = "youtube";
      else if (from("reddit.com") || from("x.com") || from("instagram.com") || from("facebook.com")) source = "social";
      else source = "other";
    }
    const campaign = new URLSearchParams(location.search).get("utm_source")?.toLowerCase();
    if (["discord","github","youtube","social","search"].includes(campaign)) source = campaign;
    let visible = null, elapsed = 0, timer, started = null, browser;
    let sequence = 0, clicked = false, retryTimer, retryCount = 0;
    const retryDelays = [1000, 3000, 7000];
    function send(click = false, hidden = false, retry = false) {
      const now = performance.now();
      if (visible === null) return;
      if (now - started >= 86400000) {
        clearInterval(timer);
        clearTimeout(retryTimer);
        return;
      }
      elapsed += Math.max(0, now - visible);
      visible = now;
      clicked ||= click;
      browser ??= browserCode();
      const sent = ++sequence;
      const args = new URLSearchParams({visit:token, browser, shown:hidden ? 0 : 1, ref:source,
        seconds:Math.floor(elapsed/1000), click:clicked ? 1 : 0, seq:sent});
      clearTimeout(retryTimer);
      if (!retry) retryCount = 0;
      const request = {method:"POST",mode:"cors",credentials:"omit",referrerPolicy:"origin",keepalive:true};
      if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") request.signal = AbortSignal.timeout(6000);
      fetch(origin+"/site/visit?"+args, request).then(response => {
        if (response.status !== 204) throw new Error("Visit was not recorded");
      }).catch(() => {
        // Reuse the same page token. The server deduplicates accepted visits.
        if (hidden || document.hidden || visible === null || sent !== sequence || retryCount >= retryDelays.length) return;
        retryTimer = setTimeout(() => {
          ++retryCount;
          send(false,false,true);
        },retryDelays[retryCount]);
      });
    }
    function display() {
      if (document.visibilityState !== "visible" || visible !== null) return;
      visible = performance.now();
      started ??= visible;
      send();
      timer = setInterval(send, 15000);
    }
    function hide() {
      send(false,true);
      clearInterval(timer);
      clearTimeout(retryTimer);
      visible = null;
    }
    function track(event) {
      if (!download.hasAttribute("href") || (event.type === "auxclick" && event.button !== 1) ||
          started === null || performance.now() - started >= 86400000) return;
      send(true);
      const original = download.href;
      const url = new URL(original);
      url.searchParams.set("visit",token);
      download.href = url.href;
      setTimeout(()=>{ if (download.href === url.href) download.href = original; },0);
    }
    download?.addEventListener("click",track);
    download?.addEventListener("auxclick",track);
    document.addEventListener("visibilitychange",()=>document.hidden ? hide() : display());
    window.addEventListener("pagehide",hide);
    window.addEventListener("pageshow",display);
    display();
  }
  // Start measurement independently of download metadata and visual effects.
  measureVisits();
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
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timeout = controller && setTimeout(()=>controller.abort(),8000);
    let data;
    try {
      const response = await fetch(origin + "/admin/website.json", {credentials:"omit", cache:"no-store",
        ...(controller ? {signal:controller.signal} : {})
      });
      if (!response.ok) throw new Error("Studio unavailable");
      data = await response.json();
      if (!data || typeof data !== "object") throw new Error("Missing release");
    } catch {
      unavailable(false);
      return;
    } finally { clearTimeout(timeout); loading = false; }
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
