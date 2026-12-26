import { mergePublic } from "./cloud.js";
import { chart } from "./chart.js";
const root = document.querySelector("#reports");
try {
  const read = async (url) => {
    try {
      const response = await fetch(url, {
        cache: "no-cache",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(5500),
      });
      return response.ok ? await response.json() : {};
    } catch {
      return {};
    }
  };
  const [local, remote] = await Promise.all([
    read("./public.json"),
    read(
      "https://golden-rama-daily-analytics.dwaynev347.workers.dev/public.json",
    ),
  ]);
  const snapshots = mergePublic(local, remote);
  if (!Object.keys(snapshots).length) throw Error("No reports");
  chart(
    root,
    snapshots,
    { minimum: "Google Play downloads", ratings: "US App Store ratings" },
    {
      minimum: "Play downloads",
      installs: "Installations",
      users: "Active users",
      sessions: "Engagement",
    },
  );
} catch {
  root.textContent = "PENDING · Store reports unavailable.";
}
