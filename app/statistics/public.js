import { chart } from "./chart.js";
const root = document.querySelector("#reports");
try {
  const snapshots = await (
    await fetch("./public.json", { cache: "no-cache" })
  ).json();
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
