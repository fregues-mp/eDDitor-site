function mountClientChecklist(root, preview) {
  "use strict";
  root.innerHTML = `
    <header class="check-head">
      <h2 id="check-title">Client checklist</h2>
      <span id="review"></span>
    </header>
    <div id="progress" hidden>
      <p id="total"></p>
      <div id="track" aria-hidden="true"></div>
    </div>
    <p id="sync-message" role="status">Loading checklist…</p>
    <div id="check-controls" hidden>
    <div id="statuses" role="group" aria-label="Filter by status"></div>
    <div class="count-line"><span id="matches" role="status"></span><button id="clear">Reset filters</button></div>
    </div>
    <div id="groups"></div>
`;
  const $ = id => root.querySelector("#" + id);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const endpoint = (local ? location.origin : "https://162.35.161.178") + "/admin/checklist.json";
  const symbols = {"Available":"■", "In progress":"◔", "Partial":"◐", "Pending":"◷", "Planned":"◇"};
  const states = Object.keys(symbols);
  const expanded = new Set();
  let status = "", doc, loading = false;
  function make(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  const count = (rows, state) => state ? rows.filter(item => item.status === state).length : rows.length;
  const filters = ["", ...states].map(state => {
    const button = make("button");
    button.dataset.state = state;
    button.append(make("i", symbols[state]), make("span", state || "All"), make("b"));
    button.onclick = () => { status = state; render(); };
    $("statuses").append(button);
    return button;
  });
  function itemRow(item) {
    const li = make("li");
    li.dataset.state = item.status;
    const mark = make("span", symbols[item.status], "mark");
    mark.setAttribute("aria-hidden","true");
    const body = make("div");
    body.append(make("h3", item.title));
    if (item.info) {
      const summary = make("p", item.info, "item-summary");
      summary.title = item.info;
      body.append(summary);
    }
    body.append(make("span", item.status, "state"),make("span", " · " + item.type, "type"));
    const tags = make("div", undefined, "tags");
    for (const tag of [item.priority, item.usage]) {
      if (tag) tags.append(make("span", tag, tag === "Essential" ? "essential" : ""));
    }
    if (item.metric) {
      const result = make("div",undefined,"metric");
      const conditions = make("details");
      conditions.append(make("summary", "Test conditions"), make("p", item.context));
      result.append(make("b",item.metric),conditions);
      body.append(result);
    }
    body.append(tags);
    li.append(mark, body);
    return li;
  }
  function groupPanel(group, rows, index, filtering) {
    const panel = make("details","", "group");
    const header = make("summary");
    const title = make("div");
    const available = count(group.items,"Available");
    const percent = Math.round(100 * available / group.items.length);
    const ring = make("span", String(index + 1).padStart(2,"0"), "ring");
    ring.style.setProperty("--share", percent + "%");
    ring.setAttribute("aria-hidden","true");
    title.append(make("b",group.name));
    const counts = make("span", undefined, "breakdown");
    for (const state of states) {
      const amount = count(rows,state);
      if (!amount) continue;
      const part = make("span",amount + " " + state.toLowerCase());
      part.dataset.state = state;
      counts.append(part);
    }
    title.append(counts);
    const progress = make("span", available + " / " + group.items.length, "ratio");
    progress.setAttribute("aria-label",available + " of " + group.items.length + " available");
    header.append(ring,title,progress);
    const items = make("ul");
    items.append(...rows.map(itemRow));
    panel.append(header,items);
    panel.open = filtering || expanded.has(group.id);
    header.dataset.group = group.id;
    header.addEventListener("click", () => {
      if (!filtering) panel.open ? expanded.delete(group.id) : expanded.add(group.id);
    });
    return panel;
  }
  function render() {
    if (!doc) return;
    const filtering = Boolean(status);
    const groups = doc.categories.map((group,index) => ({group,rows:group.items,index}));
    const subset = groups.flatMap(section => section.rows);
    for (const button of filters) {
      const state = button.dataset.state;
      button.setAttribute("aria-pressed", String(status === state));
      button.querySelector("b").textContent = count(subset,state);
    }
    const panels = [];
    for (const {group,rows,index} of groups) {
      const matches = status ? rows.filter(row => row.status === status) : rows;
      if (matches.length) panels.push(groupPanel(group,matches,index,filtering));
    }
    $("groups").replaceChildren(...panels);
    const n = count(subset,status);
    $("matches").textContent = !filtering ? "Explore by category" : n ?
      n + (n === 1 ? " match" : " matches") : "No items with this status.";
    $("clear").disabled = !filtering;
  }
  function apply(next) {
    if (!Number.isSafeInteger(next.revision) || !Array.isArray(next.categories)) throw Error();
    const active = document.activeElement.closest("summary")?.dataset.group;
    const rows = next.categories.flatMap(group => group.items);
    doc = next;
    $("review").textContent = "Reviewed build v" + doc.version + " · Updated " + doc.updated;
    $("check-controls").hidden = $("progress").hidden = !rows.length;
    $("total").textContent = count(rows,"Available") + " of " + rows.length + " items available in the reviewed build";
    $("track").replaceChildren();
    for (const state of states) {
      const amount = count(rows,state);
      if (!amount) continue;
      const segment = make("span");
      segment.dataset.state = state;
      segment.style.flex = String(amount);
      $("track").append(segment);
    }
    render();
    if (active) [...$("groups").querySelectorAll("summary")].find(el => el.dataset.group === active)?.focus({preventScroll:true});
  }
  async function sync() {
    if (loading || document.hidden) return;
    loading = true;
    try {
      const response = await fetch(endpoint + (doc ? "?since=" + doc.revision : ""), {
        credentials:"omit", cache:"no-store", signal:AbortSignal.timeout(8000)
      });
      if (!response.ok) throw Error();
      const data = await response.json();
      if (!doc || data.revision !== doc.revision) apply(data);
      $("sync-message").hidden = Boolean($("groups").childElementCount || doc.categories.some(g => g.items.length));
      $("sync-message").textContent = "No checklist items published yet.";
    } catch {
      $("sync-message").hidden = false;
      $("sync-message").textContent = doc ? "Showing the last loaded checklist. Retrying automatically." : "Checklist unavailable. Retrying automatically.";
    } finally { loading = false; }
  }
  $("clear").onclick = () => {
    status = "";
    render();
    filters[0].focus();
  };
  if (preview) {
    apply(preview);
    $("sync-message").hidden = true;
    if (!$("groups").childElementCount) $("groups").textContent = "No checklist items published yet.";
    return;
  }
  document.addEventListener("visibilitychange",sync);
  window.addEventListener("pageshow",event => { if (event.persisted) sync(); });
  setInterval(sync,30000);
  sync();
}
if (document.getElementById("checklist")) mountClientChecklist(document.getElementById("checklist"));
