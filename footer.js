(() => {
  const footer = document.querySelector("#site-footer");
  const inline = footer.hasAttribute("data-inline");
  const layer = document.querySelector(".footer-layer");
  const trigger = document.querySelector(".footer-trigger");
  const scene = document.querySelector(".scene");
  const details = document.querySelector("#footer-details");
  const clip = details.querySelector(".footer-details-clip");
  const article = document.querySelector(".footer-document");
  const heading = article.querySelector("h2");
  const copy = article.querySelector(".footer-document-copy");
  const legalLinks = [...footer.querySelectorAll("[data-expand]")];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const documents = new Map();
  let open = false;
  let selected;
  let revision = 0;
  let fading;
  let resizing;
  let wheelDistance = 0;
  let wheelTime = 0;
  let touchStart;
  const canScroll = () => open && layer.scrollHeight > layer.clientHeight + 1;

  function setOpen(next) {
    if (open === next && document.body.dataset.footerOpen !== undefined) return;
    open = next;
    document.body.dataset.footerOpen = String(open);
    trigger.setAttribute("aria-expanded", String(open));
    trigger.setAttribute("aria-label", open ? "Hide site information" : "Show site information");
    if (!open && footer.contains(document.activeElement)) trigger.focus({ preventScroll: true });
    if (open) layer.scrollTop = 0;
    footer.inert = !open;
    scene.inert = open;
  }

  function select(link) {
    selected?.setAttribute("aria-expanded", "false");
    selected = link;
    selected?.setAttribute("aria-expanded", "true");
    details.toggleAttribute("data-open", Boolean(link));
    details.inert = !link;
  }

  function closeDocument() {
    revision++;
    fading?.cancel();
    resizing?.cancel();
    article.removeAttribute("aria-busy");
    if (details.contains(document.activeElement)) selected?.focus({ preventScroll: true });
    select(undefined);
  }

  async function load(url) {
    const endpoint = new URL(url.href);
    endpoint.hash = "";
    if (!documents.has(endpoint.href)) {
      const request = fetch(endpoint).then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return new DOMParser().parseFromString(await response.text(), "text/html");
      });
      documents.set(endpoint.href, request);
      request.catch(() => documents.delete(endpoint.href));
    }
    const source = await documents.get(endpoint.href);
    const main = source.querySelector(".legal-document");
    let content = [...main.children].filter((part) => part.tagName !== "HEADER");
    if (url.hash) {
      content = [];
      for (let part = source.getElementById(url.hash.slice(1))?.nextElementSibling;
        part && part.tagName !== "H2"; part = part.nextElementSibling) content.push(part);
    }
    if (!content.length) throw new Error("Empty document");

    const fragment = document.createDocumentFragment();
    for (const part of content) {
      if (part.tagName === "H2") {
        const subheading = document.createElement("h3");
        subheading.textContent = part.textContent;
        fragment.append(subheading);
      } else {
        fragment.append(document.importNode(part, true));
      }
    }
    return fragment;
  }

  async function showDocument(link, focusDocument) {
    if (selected === link) {
      closeDocument();
      return;
    }
    const request = ++revision;
    article.setAttribute("aria-busy", "true");
    const url = new URL(link.href);
    let content;
    try {
      content = await load(url);
    } catch {
      const fallback = document.createElement("a");
      fallback.href = url.href;
      fallback.textContent = "Open the document on its own page";
      content = document.createDocumentFragment();
      content.append(fallback);
    }
    if (revision !== request) return;

    const changing = details.hasAttribute("data-open");
    const speed = reduced.matches ? 90 : 145;
    fading?.cancel();
    select(link);
    if (changing) {
      fading = article.animate([{ opacity: 1 }, { opacity: 0 }], { duration: speed, fill: "forwards" });
      await fading.finished.catch(() => {});
      if (revision !== request) return;
    }
    const previousHeight = changing ? clip.offsetHeight : 0;
    resizing?.cancel();
    heading.textContent = link.textContent.trim();
    copy.replaceChildren(content);
    if (changing && previousHeight !== clip.offsetHeight) {
      resizing = clip.animate([{ height: `${previousHeight}px` }, { height: `${clip.offsetHeight}px` }],
        { duration: speed * 2, easing: "ease-out" });
    }
    article.removeAttribute("aria-busy");
    fading?.cancel();
    fading = article.animate([{ opacity: 0 }, { opacity: 1 }], { duration: speed });
    if (focusDocument && (open || inline)) article.focus({ preventScroll: true });
    if (inline) {
      // Reveal the first paragraph after the grid has finished expanding.
      await new Promise(resolve => requestAnimationFrame(resolve));
      await Promise.allSettled(details.getAnimations({ subtree: true }).map(animation => animation.finished));
      if (revision === request && article.getBoundingClientRect().top > innerHeight * .55) {
        link.closest("section").scrollIntoView({ block: "start", behavior: reduced.matches ? "instant" : "smooth" });
      }
    }
  }

  for (const link of legalLinks) {
    link.setAttribute("aria-controls", details.id);
    link.setAttribute("aria-expanded", "false");
    link.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      showDocument(link, event.detail === 0);
    });
  }

  if (inline) {
    window.addEventListener("keydown", event => {
      if (event.key === "Escape" && selected) closeDocument();
    });
    return;
  }

  setOpen(false);
  trigger.hidden = false;
  trigger.addEventListener("click", () => setOpen(!open));
  layer.addEventListener("click", (event) => {
    if (event.target === layer) setOpen(false);
  });
  window.addEventListener("wheel", (event) => {
    if (event.ctrlKey || canScroll() || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    if (event.timeStamp - wheelTime > 200 || Math.sign(event.deltaY) !== Math.sign(wheelDistance)) wheelDistance = 0;
    wheelTime = event.timeStamp;
    wheelDistance += event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
    if (Math.abs(wheelDistance) < 24) return;
    setOpen(wheelDistance > 0);
    wheelDistance = 0;
  }, { passive: true });

  window.addEventListener("touchstart", (event) => {
    if (event.touches.length !== 1 || canScroll()) {
      touchStart = undefined;
      return;
    }
    const { clientX, clientY } = event.touches[0];
    touchStart = { x: clientX, y: clientY };
  }, { passive: true });
  window.addEventListener("touchcancel", () => { touchStart = undefined; }, { passive: true });
  window.addEventListener("touchend", (event) => {
    if (!touchStart) return;
    const { clientX, clientY } = event.changedTouches[0];
    const dy = touchStart.y - clientY;
    const dx = touchStart.x - clientX;
    touchStart = undefined;
    if (Math.abs(dy) >= 50 && Math.abs(dy) > Math.abs(dx)) setOpen(dy > 0);
  }, { passive: true });

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    if (open && event.key === "Escape") {
      event.preventDefault();
      if (selected) closeDocument();
      else setOpen(false);
    } else if (["PageDown", "End", "PageUp", "Home"].includes(event.key)) {
      if (canScroll()) return;
      const down = event.key === "PageDown" || event.key === "End";
      event.preventDefault();
      setOpen(down);
    }
  });
})();
