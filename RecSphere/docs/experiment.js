globalThis.experiment = (() => {
  const { lab, weights } = DATA;
  const n = lab.titles.length;
  let matrices = null;
  function similarity(key, i, j) {
    if (i === j) return 0;
    if (!matrices) {
      matrices = {};
      for (const [k, payload] of Object.entries(lab.packed)) {
        const raw = atob(payload);
        const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
        matrices[k] = new DataView(bytes.buffer);
      }
    }
    const a = Math.min(i, j),
      b = Math.max(i, j);
    const position = (a * (2 * n - a - 1)) / 2 + (b - a - 1);
    return matrices[key].getUint16(2 * position, true) / 65535;
  }
  function recommend(history, method = "hybrid", diversity = 0, k = 5) {
    const seeds = [...new Set(history)];
    const popular = !seeds.length || method === "popularity";
    const kernel = (i, j) =>
      method === "hybrid"
        ? Object.keys(weights).reduce(
            (t, key) => t + weights[key] * similarity(key, i, j),
            0,
          )
        : similarity(method, i, j);
    const candidates = [];
    lab.titles.forEach((name, i) => {
      if (seeds.includes(i)) return;
      const matches = popular
        ? []
        : seeds
            .map((j) => ({ j, sim: kernel(i, j) }))
            .sort((a, b) => b.sim - a.sim);
      const score = popular
        ? lab.counts[i] / lab.counts[0]
        : matches.reduce((a, m) => a + m.sim, 0) / matches.length;
      candidates.push({ i, name, score, closest: matches[0], overlap: 0 });
    });
    // Greedy maximal marginal relevance. Encode ties by training popularity.
    const picks = [];
    while (picks.length < k && candidates.length) {
      const value = (c) => c.score - diversity * c.overlap;
      const best = candidates.reduce((a, b) => (value(a) >= value(b) ? a : b));
      picks.push(best);
      candidates.splice(candidates.indexOf(best), 1);
      if (!popular && diversity > 0)
        for (const c of candidates)
          c.overlap = Math.max(c.overlap, kernel(c.i, best.i));
    }
    return picks;
  }
  const presets = {
    Baking: [0, 3, 4],
    "Lunch bags": [11, 13, 15],
    "Home decor": [1, 8, 12],
  };
  let seeds = [...presets.Baking],
    method = "hybrid",
    diverse = false;
  const names = {
    hybrid: "Hybrid",
    content: "TF-IDF",
    collaborative: "Item cosine",
    latent: "SVD",
  };
  function mount(root) {
    const out = root.querySelector.bind(root);
    const safe = (s) =>
      s
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
    root.innerHTML =
      '<small>LIVE EXPERIMENT</small><h2>Build a shopping history</h2><p>Try a sample basket or choose any of the 800 products. Your selections stay in this tab.</p><div class="presets">' +
      Object.keys(presets)
        .map((k) => '<button data-preset="' + k + '">' + k + "</button>")
        .join("") +
      '<button data-clear>Clear</button></div><div class="seeds"></div><select id="addseed" aria-label="Add a product"></select><div class="switches"><select aria-label="Ranking model" id="method">' +
      Object.entries(names)
        .map(([k, v]) => '<option value="' + k + '">' + v + "</option>")
        .join("") +
      '</select><label><input type="checkbox" id="variety"> More variety</label></div><div id="comparison" aria-live="polite"></div><p class="explain"></p>';
    out("#method").value = method;
    out("#variety").checked = diverse;
    const options = lab.titles
      .map((title, i) => ({ title, i }))
      .sort((a, b) => a.title.localeCompare(b.title));
    function update() {
      for (const b of root.querySelectorAll("[data-preset]"))
        b.setAttribute(
          "aria-pressed",
          String(seeds.join() === presets[b.dataset.preset].join()),
        );
      out(".seeds").innerHTML = seeds
        .map(
          (i) =>
            '<button data-remove="' +
            i +
            '" aria-label="Remove ' +
            safe(lab.titles[i]).replaceAll('"', "&quot;") +
            '">' +
            safe(lab.titles[i]) +
            " ×</button>",
        )
        .join("");
      out("#addseed").innerHTML =
        '<option value="">' +
        (seeds.length >= 10
          ? "Remove an item to add another"
          : "+ Add a product") +
        "</option>" +
        options
          .filter((o) => !seeds.includes(o.i))
          .map(
            (o) => '<option value="' + o.i + '">' + safe(o.title) + "</option>",
          )
          .join("");
      out("#addseed").disabled = seeds.length >= 10;
      out("#variety").disabled = out("#method").disabled = !seeds.length;
      const column = (label, items) =>
        "<div><h3>" +
        label +
        "</h3>" +
        items
          .map(
            (p, index) =>
              '<div class="match"><b>' +
              (index + 1) +
              "</b><div>" +
              safe(p.name) +
              "<span>" +
              (p.closest
                ? (p.closest.sim > 0
                    ? "Closest to " + safe(lab.titles[p.closest.j])
                    : "No similar items") +
                  " · " +
                  p.score.toFixed(3)
                : lab.counts[p.i].toLocaleString("en-US") + " shoppers") +
              "</span></div></div>",
          )
          .join("") +
        "</div>";
      out("#comparison").innerHTML =
        (seeds.length
          ? column(
              names[method] + " picks",
              recommend(seeds, method, diverse ? 0.35 : 0),
            )
          : "") + column("Most popular", recommend(seeds, "popularity"));
      out(".explain").textContent = seeds.length
        ? "Scores show average similarity to your basket, from 0 to 1. Popularity counts distinct shoppers. " +
          (diverse
            ? "Variety penalizes repeated similarities, so the order can change even when the scores stay the same."
            : "The products you selected are excluded from both lists.")
        : "Cold start · With no history, popularity provides the first suggestions.";
    }
    root.onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.preset) seeds = [...presets[b.dataset.preset]];
      else if (b.hasAttribute("data-clear")) seeds = [];
      else if (b.hasAttribute("data-remove"))
        seeds = seeds.filter((x) => x !== +b.dataset.remove);
      update();
    };
    out("#addseed").onchange = (e) => {
      if (e.target.value !== "") seeds.push(+e.target.value);
      update();
    };
    out("#method").onchange = (e) => {
      method = e.target.value;
      update();
    };
    out("#variety").onchange = (e) => {
      diverse = e.target.checked;
      update();
    };
    update();
  }
  return { mount, recommend, similarity };
})();
