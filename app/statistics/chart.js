export function chart(root, records, labels, summary) {
  const dates = Object.keys(records).sort();
  const make = (tag, text = "") => {
    const n = document.createElement(tag);
    n.textContent = text;
    return n;
  };
  const controls = make("div");
  controls.className = "buttons";
  function field(name, node) {
    const label = make("label", name + " ");
    label.append(node);
    controls.append(label);
    node.onchange = draw;
    return node;
  }
  function date(label, value) {
    const n = make("input");
    n.type = "date";
    n.value = value;
    return field(label, n);
  }
  const start = date("From", dates[0]),
    end = date("Through", dates.at(-1));
  const metric = field("Metric", make("select"));
  for (const [key, title] of Object.entries(labels))
    metric.add(new Option(title, key));
  const panel = make("div");
  panel.className = "panel";
  panel.setAttribute("aria-live", "polite");
  const display = (v, key) =>
    v == null
      ? "PENDING"
      : v.toLocaleString("en-US") + (key === "minimum" ? "+" : "");
  function draw() {
    const range = dates.filter((d) => d >= start.value && d <= end.value);
    const key = metric.value,
      rows = range.filter((d) => records[d][key] != null);
    panel.replaceChildren();
    if (!range.length) {
      panel.textContent = "No reports in this date range.";
      return;
    }
    const last = range.at(-1);
    panel.append(make("p", "Latest selected report · " + last));
    const grid = make("div");
    grid.className = "grid metrics";
    for (const [k, title] of Object.entries(summary)) {
      const box = make("article", title);
      box.append(make("strong", display(records[last][k], k)));
      grid.append(box);
    }
    panel.append(grid, make("h2", labels[key]));
    if (!rows.length) {
      panel.append(make("p", "PENDING"));
      return;
    }
    const peak = Math.max(1, ...rows.map((d) => records[d][key]));
    for (const d of rows) {
      const value = records[d][key],
        row = make("details"),
        head = make("summary", d + " · " + display(value, key)),
        bar = make("div");
      bar.style.cssText =
        "height:12px;border-radius:6px;background:#edbd60;margin:8px 0;width:" +
        (100 * value) / peak +
        "%";
      head.append(bar);
      head.style.cursor = "pointer";
      row.append(
        head,
        make(
          "p",
          key === "minimum"
            ? "Google Play lifetime download range, shown at its lower bound."
            : labels[key] + " · " + d + " · " + display(value, key),
        ),
      );
      panel.append(row);
    }
  }
  root.replaceChildren(controls, panel);
  draw();
}
