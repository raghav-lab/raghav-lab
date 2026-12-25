const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
const { JSDOM } = require("jsdom");
require("../docs/data");
const rank = require("../docs/rank");
const clean = { interests: [], ratings: {}, views: [], saved: [], bag: {} };
test("catalog and symmetric model kernels", () => {
  assert.equal(new Set(DATA.products.map((p) => p.id)).size, 61);
  DATA.products.forEach(({ id }, i) => {
    assert.ok(fs.statSync("docs/images/" + id + ".webp").size > 1000);
    for (const matrix of Object.values(DATA.models)) {
      assert.equal(matrix[i][i], 0);
      matrix[i].forEach((v, j) =>
        assert.ok(v >= 0 && v <= 1 && matrix[j][i] === v),
      );
    }
  });
});
test("cold start, positive, negative and category signals", () => {
  assert.equal(rank(DATA, clean)[0].id, 88);
  const list = rank(DATA, { ...clean, saved: [88] });
  assert.equal(list[0].group, "sneakers");
  assert.ok(!list.find((x) => x.id === 101).why.includes("Jordan"));
  assert.equal(rank(DATA, { ...clean, ratings: { 88: 1 } }).at(-1).id, 88);
  assert.equal(
    rank(DATA, { ...clean, interests: ["Home"] })[0].category,
    "Home",
  );
});
test("UCI matches exclude self and identify five unique products", () => {
  const { titles, neighbors } = DATA.lab;
  assert.equal(titles.length, 800);
  neighbors.forEach((ns, i) => {
    assert.equal(new Set(ns).size, 5);
    assert.ok(ns.every((j) => j !== i && titles[j]));
  });
});
function start(history) {
  const dom = new JSDOM(fs.readFileSync("docs/index.html", "utf8"), {
    url: "https://example.org/",
    runScripts: "outside-only",
  });
  const w = dom.window;
  w.scrollTo = () => {};
  // jsdom omits native modal presentation. Chrome covers the real dialog.
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  if (history) w.localStorage.setItem("rec_v1", history);
  for (const file of ["icons", "data", "rank", "experiment", "app"])
    w.eval(fs.readFileSync("docs/" + file + ".js", "utf8"));
  return w;
}
test("shop, persistence, reset and model lab", () => {
  let w = start();
  const q = (s) => w.document.querySelector(s),
    act = (a) => q('[data-act="' + a + '"]').click(),
    stored = () => w.localStorage.getItem("rec_v1");
  act("next");
  assert.match(q("h1").textContent, /Step/);
  act("save:88");
  act("open:88");
  act("rate:88:5");
  act("add:88");
  assert.match(q("dialog").textContent, /150/);
  act("sub:88");
  act("close");
  act("prefs");
  act("toggle:Home");
  act("apply");
  let s = stored();
  w.close();
  w = start(s);
  assert.equal(q("#count").textContent, "1");
  assert.deepEqual(JSON.parse(stored()).interests, ["Home"]);
  assert.equal(JSON.parse(stored()).ratings[88], 5);
  q("input").value = "airpods";
  q("input").dispatchEvent(new w.Event("input"));
  assert.equal(w.document.querySelectorAll("article").length, 2);
  act("prefs");
  act("reset");
  act("erase");
  assert.deepEqual(JSON.parse(stored()), clean);
  w.location.hash = "lab";
  w.dispatchEvent(new w.Event("hashchange"));
  assert.match(q("#bars").textContent, /8.47%/);
  q("#metric").value = "2";
  q("#metric").dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.match(q("#bars").textContent, /11.11%/);
  w.close();
});
require("../docs/experiment");
test("packed UCI kernels reproduce full precision top five within rounding", () => {
  const { recommend, similarity } = experiment;
  for (const i of [0, 1, 15, 260, 500, 798, 799]) {
    const result = recommend([i]);
    assert.equal(result.length, 5);
    for (const p of result) {
      assert.equal(similarity("latent", i, p.i), similarity("latent", p.i, i));
      assert.ok(p.i !== i && p.score >= 0 && p.score <= 1);
    }
    assert.ok(
      result.filter((p) => DATA.lab.neighbors[i].includes(p.i)).length >= 4,
    );
  }
});
test("cold start, profile changes and variety", () => {
  const f = (s, m, d) => experiment.recommend(s, m, d).map((x) => x.i);
  assert.deepEqual(f([]), [0, 1, 2, 3, 4]);
  const profile = [0, 3, 4];
  assert.deepEqual(f(profile, "popularity"), [1, 2, 5, 6, 7]);
  assert.notDeepEqual(f(profile), f(profile, "content"));
  assert.notDeepEqual(f(profile), f(profile, "hybrid", 0.35));
  assert.deepEqual(f(profile), f([...profile, 0]));
});
test("interactive comparison controls", () => {
  const w = start(),
    q = (s) => w.document.querySelector(s);
  w.location.hash = "lab";
  w.dispatchEvent(new w.Event("hashchange"));
  q('[data-preset="Lunch bags"]').click();
  assert.equal(w.document.querySelectorAll(".match").length, 10);
  q("#variety").click();
  q("[data-clear]").click();
  assert.equal(w.document.querySelectorAll(".match").length, 5);
  q("#addseed").value = "0";
  q("#addseed").dispatchEvent(new w.Event("change"));
  assert.equal(w.document.querySelectorAll(".match").length, 10);
  q('[data-remove="0"]').click();
  assert.match(q(".explain").textContent, /Cold start/);
  w.close();
});
