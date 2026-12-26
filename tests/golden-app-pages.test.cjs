const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
test("official store identifiers, store assets and public metric boundaries", () => {
  const html = fs.readFileSync("app/index.html", "utf8");
  assert.match(html, /golden-rama-radio\/id6834608827/);
  assert.match(html, /details\?id=com\.goldenrama440\.radio/);
  for (const image of ["icon", "home", "radio", "playback", "videos"]) {
    assert.ok(html.includes("/app/" + image + ".jpg"));
    assert.ok(fs.statSync("app/" + image + ".jpg").size > 1000);
  }
  const data = JSON.parse(fs.readFileSync("app/statistics/public.json"));
  for (const row of Object.values(data))
    assert.deepEqual(Object.keys(row).sort(), ["ios", "minimum", "ratings"]);
  assert.equal(data["2026-12-25"].minimum, 10);
  assert.equal(data["2026-12-25"].ratings, 1);
});
test("isolated CSV parser preserves omitted values and rejects ambiguous rows", async () => {
  const { parseReport } = await import("../app/statistics/owner.js");
  const header = "package,date,downloads,installations,active_users,sessions\n";
  const row = "com.goldenrama440.radio,2026-12-25,0,,,";
  assert.deepEqual(parseReport(header + row)["2026-12-25"], {
    downloads: 0,
    installs: null,
    users: null,
    sessions: null,
  });
  for (const invalid of [
    row + "\n" + row,
    row.replace("440", "441"),
    row.replace("12-25", "02-30"),
    row.replace(",0,", ",-1,"),
    row.replace(",0,", ",=1,"),
  ])
    assert.throws(() => parseReport(header + invalid));
});
test("Cloudflare public updates keep dated history without private fields or invented counts", async () => {
  const { mergePublic } = await import("../app/statistics/cloud.js");
  const local = JSON.parse(fs.readFileSync("app/statistics/public.json"));
  const key = "2026-12-26",
    row = local[key];
  assert.deepEqual(mergePublic(local, {}), local);
  assert.deepEqual(
    mergePublic(
      local,
      {
        [key]: { ...row, sessions: 0 },
        "2026-02-31": row,
        "2026-01-01": { ...row, ratings: null },
      },
      key,
    ),
    local,
  );
});
