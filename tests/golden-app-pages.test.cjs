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
  for (const file of ['index.html','artist-theme.js','app/index.html']) {
    const markup = fs.readFileSync(file,'utf8');
    assert.equal((markup.match(/href="\/app\/statistics\/"/g)||[]).length, file==='app/index.html'?2:1);
    assert.match(markup,/Owner sign-in required/);
    assert.doesNotMatch(markup,/public\.json|golden-owner\/store-report/);
  }
  for (const file of ['public.js','public.json','cloud.js']) {
    assert.equal(fs.existsSync('app/statistics/'+file),false);
  }
  const page=fs.readFileSync('app/statistics/index.html','utf8');
  assert.match(page,/data-statistics-only/);
  assert.match(page,/noindex/);
  assert.doesNotMatch(page,/public.json|lifetime downloads|App Store ratings/);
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
test('statistics page shares the owner session and waits for authorization',()=>{
 const src=fs.readFileSync('account-assets/golden-owner.js','utf8');
 const stats=src.slice(src.indexOf("if(root.hasAttribute('data-statistics-only')"),src.indexOf('const optional='));
 assert.match(stats,/await api\('store-report'\)[\s\S]*request!==generation[\s\S]*renderPrivate\(reports,data\)/);
 assert.doesNotMatch(src,/public.json|@gmail.com|lifetime Play downloads/);
});
