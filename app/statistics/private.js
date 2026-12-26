import { chart } from "./chart.js";
export function renderPrivate(root, data) {
  if (data.package !== "com.goldenrama440.radio")
    throw Error("Store report unavailable");
  const make = (tag, text) => {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  };
  const a = data.applePeriod,
    g = data.playPeriod;
  const capture = (provider) => {
    const source = data.sources?.[provider];
    return (
      (source?.captured ?? data.captured) +
      (source?.archived ? " · archived copy" : "")
    );
  };
  const summary = make("div", "");
  summary.className = "metrics";
  for (const [label, value] of [
    ["First-time downloads", a.firstDownloads],
    ["Installations · opt-in", a.installations],
    ["Sessions · opt-in", a.sessions],
  ]) {
    const item = make("article", label);
    item.append(make("strong", String(value ?? "PENDING")));
    summary.append(item);
  }
  const apple = make("div", ""),
    play = make("div", "");
  root.replaceChildren(
    make("h3", "Store analytics · owner only"),
    make(
      "p",
      "Verified reports · Apple " +
        capture("apple") +
        " · Google Play " +
        capture("play") +
        " · Totals cover the stated reporting periods. Each date filter changes its daily chart only. Missing and preliminary observations are omitted.",
    ),
    make("h3", "App Store Connect · " + a.from + " to " + a.through),
    summary,
    make(
      "p",
      "Installation, session and active device counts cover users who opted in to sharing analytics.",
    ),
    apple,
    make("h3", "Google Play Console · last " + g.days + " days at capture"),
    make(
      "p",
      g.installEvents +
        " install events · " +
        g.deviceAcquisitions +
        " device acquisitions · " +
        g.monthlyActiveDevices +
        " monthly active devices",
    ),
    make(
      "p",
      "Daily and monthly active users count people who opened the app. Installed audience measures users with the app installed. These measures overlap and should not be added.",
    ),
    play,
  );
  chart(
    apple,
    data.apple,
    {
      firstDownloads: "First-time downloads",
      installations: "Installations",
      sessions: "Sessions",
      activeDevices: "Active devices",
    },
    {},
  );
  chart(
    play,
    data.play,
    {
      installEvents: "Install events",
      dau: "Daily active users",
      mau: "Monthly active users",
      audience: "Installed audience",
    },
    {},
  );
  if (data.appleDaily) {
    const labels = {
      firstDownloads: "First-time downloads",
      installations: "Installations",
      sessions: "Sessions",
    };
    const keys = Object.fromEntries(
      Object.entries(labels).filter(([key]) =>
        Object.values(data.appleDaily).some((row) => row[key] != null),
      ),
    );
    if (Object.keys(keys).length) {
      const report = make("div", "");
      root.append(
        make("h3", "Apple · daily API reports"),
        make(
          "p",
          "Published daily counts from Apple. Missing dates may be delayed or withheld. Usage data covers opt-in devices.",
        ),
        report,
      );
      chart(report, data.appleDaily, keys, {});
    }
  }
  if (data.playExport) {
    const labels = {
      deviceInstalls: "Daily device installs",
      userInstalls: "Daily user installs",
      activeInstalls: "Active device installs",
      installEvents: "Install events",
      totalUserInstalls: "Total user installs",
      audience: "Installed audience",
    };
    const series = data.playExport.daily;
    const selected = Object.fromEntries(
      Object.entries(labels).filter(([k]) =>
        Object.values(series).some((row) => row[k] != null),
      ),
    );
    if (Object.keys(selected).length) {
      const exported = make("div", "");
      root.append(
        make("h3", "Google Play export · " + data.playExport.captured),
        make(
          "p",
          "Daily installation report from Google Cloud Storage. Dates reflect available reporting days.",
        ),
        exported,
      );
      chart(exported, series, selected, {});
    }
  }
}
