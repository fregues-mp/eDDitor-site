(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const query = byId("query");
  const area = byId("area");
  const kind = byId("kind");
  const limit = 10;
  let page = 0;
  let status = "";
  const symbols = {
    "": "≡", "Available": "✓", "In progress": "◔", "Partial": "◐", "Pending": "◷", "Planned": "◇"
  };
  const hints = {
    "": "All public features, improvements and future work",
    "Available": "Included in the reviewed public build",
    "In progress": "In development, outside the reviewed public build",
    "Partial": "Some capabilities are still missing",
    "Pending": "Awaiting validation or measurements",
    "Planned": "Proposed for future development, without a release date"
  };
  function create(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function icon(state) {
    const glyph = create("span", symbols[state], "mark");
    glyph.setAttribute("aria-hidden", "true");
    return glyph;
  }
  for (const name of new Set(clientChecklist.map(item => item.area))) area.add(new Option(name, name));
  const filters = Object.keys(symbols).map(state => {
    const button = create("button");
    button.title = hints[state];
    button.dataset.state = state;
    button.append(icon(state), create("span", state || "All items"), create("b"));
    button.onclick = () => { status = state; refresh(); };
    byId("statuses").append(button);
    return button;
  });
  function render() {
    const words = query.value.trim().toLowerCase().split(/\s+/);
    const subset = clientChecklist.filter(item => {
      if ((area.value && area.value !== item.area) || (kind.value && kind.value !== item.type)) return false;
      const text = Object.values(item).join(" ").toLowerCase();
      return words.every(word => text.includes(word));
    });
    for (const button of filters) {
      const state = button.dataset.state;
      button.setAttribute("aria-pressed", String(status === state));
      button.querySelector("b").textContent = state ? subset.filter(row => row.status === state).length : subset.length;
    }
    const rows = subset.filter(row => !status || row.status === status);
    const start = page * limit;
    const end = Math.min(start + limit, rows.length);
    byId("matches").textContent = rows.length ? (start + 1) + "–" + end + " of " + rows.length + " · " + hints[status] : "No matches. Try a different search or reset the filters.";
    byId("clear").disabled = !status && !query.value && !area.value && !kind.value;
    const list = byId("items");
    list.replaceChildren();
    for (const row of rows.slice(start, end)) {
      const li = create("li");
      li.dataset.state = row.status;
      const label = create("div");
      label.append(create("h3", row.title), create("span", row.area + "  ·  " + row.type));
      if (row.info) label.append(create("p", row.info));
      li.append(icon(row.status), label, create("span", row.status, "state"));
      list.append(li);
    }
    byId("pages").hidden = rows.length <= limit;
    byId("position").textContent = (page + 1) + " / " + Math.ceil(rows.length / limit);
    byId("previous").disabled = !page;
    byId("next").disabled = end === rows.length;
  }
  function refresh() {
    page = 0;
    render();
  }
  function move(delta) {
    page += delta;
    render();
    byId("matches").focus({ preventScroll:true });
    byId("statuses").scrollIntoView({block:"start"});
  }
  byId("matches").tabIndex = -1;
  byId("previous").onclick = () => move(-1);
  byId("next").onclick = () => move(1);
  query.oninput = area.onchange = kind.onchange = refresh;
  byId("clear").onclick = () => {
    query.value = area.value = kind.value = status = "";
    refresh();
    query.focus();
  };
  refresh();
})();
