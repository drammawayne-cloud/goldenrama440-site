import { chart } from "./chart.js";

// Only aggregate daily exports. Keep the file and parsed data in this view.
export function parseReport(text) {
  const [header, ...lines] = text.trim().split(/\r?\n/);
  if (
    header !== "package,date,downloads,installations,active_users,sessions" ||
    !lines.length
  )
    throw Error("Check the report header and rows.");
  const data = {};
  for (const line of lines) {
    const [id, day, ...fields] = line.split(",");
    if (
      id !== "com.goldenrama440.radio" ||
      !/^\d{4}-\d\d-\d\d$/.test(day) ||
      !Number.isFinite(Date.parse(day)) ||
      new Date(day).toISOString().slice(0, 10) !== day ||
      day > new Date().toISOString().slice(0, 10) ||
      Object.hasOwn(data, day) ||
      fields.length !== 4 ||
      fields.every((x) => !x)
    )
      throw Error("Check package, dates and daily rows.");
    const [downloads, installs, users, sessions] = fields.map((x) => {
      if (x === "") return null;
      if (!/^\d+$/.test(x) || !Number.isSafeInteger(+x))
        throw Error("Expected whole counts or blank fields.");
      return Number(x);
    });
    data[day] = { downloads, installs, users, sessions };
  }
  return data;
}
export function viewer(root) {
  const field = document.createElement("input"),
    output = document.createElement("div"),
    clear = document.createElement("button");
  field.type = "file";
  field.accept = ".csv";
  field.style.maxWidth = "100%";
  field.setAttribute("aria-label", "Daily app report");
  clear.textContent = "Clear report";
  const reset = () => {
    field.value = "";
    output.replaceChildren();
  };
  clear.onclick = reset;
  window.addEventListener("pagehide", reset, { once: true });
  field.onchange = async () => {
    output.replaceChildren();
    const file = field.files[0];
    if (!file) return;
    try {
      if (file.size > 500000) throw Error("Choose a smaller daily report.");
      const data = parseReport(await file.text());
      if (field.files[0] !== file || !root.isConnected) return;
      const labels = {
        downloads: "Downloads",
        installs: "Installations",
        users: "Active users",
        sessions: "Sessions",
      };
      chart(output, data, labels, labels);
    } catch (e) {
      output.textContent = e.message;
    }
  };
  root.replaceChildren(field, clear, output);
}
