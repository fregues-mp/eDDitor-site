(() => {
  "use strict";
  const $ = selector => document.querySelector(selector);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const origin = local ? location.origin : "https://162.35.161.178";
  const version = /^\d{1,5}\.\d{1,5}\.\d{1,5}$/;
  const media = $("#media");
  const dialog = $("dialog");
  const demo = $("#demo");
  const options = [...document.querySelectorAll("[data-demo]")];
  const posters = ["desenho","tilesets-2","advanced-envelopes","particles","editor-online","library","run"];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function element(tag, text) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  }
  function image(src, alt) {
    const img = element("img");
    img.loading = "lazy";
    img.alt = alt;
    img.src = src;
    img.onerror = () => img.remove();
    return img;
  }
  function show(node, title, credit, id) {
    $("#work-title").textContent = title;
    $("#credit").textContent = credit;
    $("#permalink").hidden = !id;
    if (id) $("#permalink").href = "#resource-" + id;
    media.replaceChildren(node);
    dialog.showModal();
  }
  $("#close").onclick = () => dialog.close();
  dialog.onclose = () => {
    if (media.contains(demo)) $("figure").prepend(demo);
    media.replaceChildren();
    if (location.hash.startsWith("#resource-")) history.replaceState(null, "", "#gallery");
  };
  $("#expand").onclick = () => show(demo, $("#caption").textContent, demo.getAttribute("aria-label"));
  function select(option, play) {
    for (const button of options) button.setAttribute("aria-pressed", String(button === option));
    demo.poster = "feature-images/" + posters[options.indexOf(option)] + ".webp";
    demo.src = "tours/" + option.dataset.demo + ".mp4";
    demo.setAttribute("aria-label", option.querySelector("span").textContent);
    $("#caption").textContent = option.firstChild.textContent;
    if (play && !reduced.matches) demo.play().catch(() => {});
  }
  for (const button of options) button.onclick = () => select(button, true);
  select(options[0], false);
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting && !dialog.open) demo.pause();
  }).observe($("figure"));
  reduced.onchange = () => { if (reduced.matches) demo.pause(); };

  const samples = [
    ["temas-e-fundos", "Horizon Night", "Layered backgrounds"],
    ["luz-e-espelhos", "Light and mirrors", "Quad lighting"],
    ["mascaras-e-janelas", "Through the window", "Layer masks"]
  ].map(([id, name, category]) => ({ id, name, category, src:"feature-images/" + id + ".webp" }));
  let items = [];
  function openResource() {
    const item = items.find(row => location.hash === "#resource-" + row.id);
    if (item) {
      const credit = item.creator ? item.creator + " · " + item.category + " · Library ID " + item.id : item.category;
      show(image(item.src, item.name), item.name, credit, item.id);
    } else if (dialog.open) dialog.close();
  }
  window.addEventListener("hashchange", openResource);
  function gallery(rows) {
    const published = (Array.isArray(rows) ? rows : []).filter(row => /^[a-z0-9][a-z0-9._-]{0,95}$/.test(row.id))
      .map(row => ({ ...row, src:origin + "/admin/website-preview/" + row.id }));
    items = published.length ? published : samples;
    $("#collection").textContent = published.length ? "Selected from the Library" : "Scenes from the editor";
    $("#cards").replaceChildren();
    for (const item of items) {
      const card = element("button", item.name);
      card.prepend(image(item.src, ""));
      card.append(element("span", item.creator || item.category));
      card.onclick = () => { location.hash = "resource-" + item.id; };
      $("#cards").append(card);
    }
    if (location.hash.startsWith("#resource-")) openResource();
  }
  function notes(container, text) {
    let list;
    for (let line of text.split(/\r?\n/)) {
      if (!line.trim() || line.startsWith("!") || /^# What's new in /i.test(line)) continue;
      const bullet = line.startsWith("- ");
      if (bullet && !list) container.append(list = element("ul"));
      if (!bullet) list = null;
      const tag = bullet ? "li" : /^##? /.test(line) ? "h3" : "p";
      const copy = line.replace(/^(?:##? |\- )/, "").replace(/\{#[0-9a-f]{6} ([^}]+)\}/gi, "$1")
        .replace(/\*+([^*]+)\*+/g, "$1");
      const node = element(tag);
      let pos = 0;
      for (const match of copy.matchAll(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g)) {
        node.append(copy.slice(pos, match.index));
        const link = element("a", match[1]);
        link.href = match[2];
        node.append(link);
        pos = match.index + match[0].length;
      }
      node.append(copy.slice(pos));
      (list || container).append(node);
    }
  }
  async function releases(data) {
    const rows = Array.isArray(data.history) ? data.history.slice() : [];
    if (version.test(data.version) && rows[0]?.version !== data.version) rows.unshift(data);
    const archived = await fetch("archive.json").then(r => r.json()).catch(() => ({}));
    const historyBox = $("#history");
    historyBox.replaceChildren();
    for (const row of rows) {
      if (!version.test(row.version)) continue;
      const details = element("details");
      details.open = !historyBox.childElementCount;
      const title = element("summary", "Version " + row.version);
      if (/^\d{4}-\d\d-\d\d$/.test(row.date)) title.append(element("time", row.date));
      details.append(title);
      if (row.banner) details.append(image(origin + "/admin/website-banner/" + row.version, "Release banner"));
      let body = (row.notes || "").trim();
      if (/^(none\.?|hello|# many things)?$/i.test(body)) body = archived[row.version] || "No release notes available.";
      notes(details, body);
      historyBox.append(details);
    }
    if (!historyBox.childElementCount) historyBox.textContent = "No public release notes available.";
  }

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
      $("#history").textContent = "Release history is temporarily unavailable.";
      if (!items.length) gallery([]);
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
    $("#notice").textContent = data.notice || "";
    if (/^[\w-]+\.(png|gif|webp)$/.test(data.image))
      $("#notice").prepend(image("feature-images/" + data.image, ""));
    gallery(data.gallery);
    await releases(data);
  }
  retry.onclick = sync;
  window.addEventListener("pageshow", event => { if (event.persisted) sync(); });
  sync();
})();
