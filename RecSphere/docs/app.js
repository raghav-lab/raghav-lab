const $ = (q) => document.querySelector(q),
  main = $("main"),
  dialog = $("dialog"),
  search = $("input");
const icon = (k, size = 19) =>
  '<svg aria-hidden="true" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
  icons[k] +
  "</svg>";
document
  .querySelectorAll("[data-icon]")
  .forEach((e) => (e.innerHTML = icon(e.dataset.icon, 21)));
const { products, lab } = DATA,
  categories = [
    "Tech",
    "Footwear",
    "Watches",
    "Bags",
    "Fragrance",
    "Home",
    "Eyewear",
  ];
const product = (id) => products.find((p) => p.id === +id),
  money = (x) => "$" + x.toLocaleString("en-US");
const photo = (id, cls = "") =>
  '<img class="' +
  cls +
  '" src="images/' +
  id +
  '.webp" alt="' +
  product(id).name +
  '">';
const btn = (action, content, cls = "", label = "") =>
  '<button type="button" class="' +
  cls +
  '" data-act="' +
  action +
  '" ' +
  (label ? 'aria-label="' + label + '"' : "") +
  ">" +
  content +
  "</button>";
const esc = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const fresh = () => ({
  views: [],
  ratings: {},
  interests: [],
  bag: {},
  saved: [],
});
let state = fresh(),
  slide = 0,
  cat = "All",
  limit = 12,
  page = "",
  sort = "For you",
  pending = [],
  timer,
  temporary = false;
try {
  state = JSON.parse(localStorage.getItem("rec_v1")) || fresh();
} catch {
  temporary = true;
}
function persist() {
  try {
    localStorage.setItem("rec_v1", JSON.stringify(state));
  } catch {
    temporary = true;
  }
  render();
}
function toast(msg) {
  clearTimeout(timer);
  $("#toast").textContent = msg;
  $("#toast").classList.add("shown");
  timer = setTimeout(() => $("#toast").classList.remove("shown"), 2100);
}
function popup(s) {
  dialog.innerHTML = btn("close", icon("x"), "close round", "Close") + s;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
const slides = [
  [
    101,
    "In your own orbit.",
    "Apple AirPods Max",
    "Immersive sound, wrapped in silver.",
  ],
  [
    88,
    "Step into color.",
    "Nike Air Jordan 1",
    "A bold take on a court classic.",
  ],
  [
    174,
    "Carry the day.",
    "Prada Saffiano Tote",
    "A touch of blue for your everyday essentials.",
  ],
];
function hero() {
  const [id, title, name, desc] = slides[slide];
  return (
    '<section class="hero h' +
    slide +
    '" aria-label="Featured products"><div class="copy"><small>' +
    icon("sparkles", 16) +
    " FEATURED PICK</small><h1>" +
    title +
    "</h1><p><b>" +
    name +
    "</b> · " +
    money(product(id).price) +
    '</p><div class="sub">' +
    desc +
    "</div>" +
    btn("open:" + id, "View product " + icon("arrow-right"), "dark") +
    '</div><div class="art"><i></i><i></i><i></i><em>✦</em><em>✦</em>' +
    photo(id) +
    '</div><div class="dots">' +
    slides
      .map((a, i) =>
        btn("slide:" + i, "", i === slide ? "current" : "", "Slide " + (i + 1)),
      )
      .join("") +
    '</div><div class="controls">' +
    btn("prev", icon("arrow-left"), "round", "Previous pick") +
    btn("next", icon("arrow-right"), "round", "Next pick") +
    "</div></section>"
  );
}
function saveBtn(id) {
  let on = state.saved.includes(id);
  return btn(
    "save:" + id,
    icon("heart", 19),
    "heart round " + (on ? "on" : ""),
    (on ? "Unsave " : "Save ") + product(id).name,
  );
}
function card(p) {
  const { id, name, brand, price, why } = p;
  return (
    '<article><div class="tile">' +
    btn("open:" + id, photo(id), "photo", "View " + name) +
    saveBtn(id) +
    '</div><div class="line"><div><span class="muted">' +
    brand +
    "</span>" +
    btn("open:" + id, name, "title") +
    "</div><strong>" +
    money(price) +
    '</strong></div><div class="line reason">' +
    btn("open:" + id, icon("sparkles", 14) + why, "why") +
    btn(
      "add:" + id,
      icon("plus", 17),
      "round plus",
      "Add " + name + " to bag",
    ) +
    "</div></article>"
  );
}
function listing() {
  const query = search.value.trim().toLowerCase();
  let list = rank(DATA, state).filter(
    (p) =>
      (page !== "saved" || state.saved.includes(p.id)) &&
      (cat === "All" || p.category === cat) &&
      query
        .split(/\s+/)
        .every((q) =>
          (p.name + " " + p.brand + " " + p.tags + " " + p.category)
            .toLowerCase()
            .includes(q),
        ),
  );
  if (sort !== "For you")
    list.sort(
      (a, b) => (a.price - b.price) * (sort === "Price low to high" ? 1 : -1),
    );
  const empty = page === "saved" && !state.saved.length;
  main.innerHTML =
    (page === "discover" && !query ? hero() : "") +
    '<div class="sectiontitle"><h2>' +
    (page === "saved"
      ? "Saved items"
      : query
        ? "Search results"
        : "Picked for you") +
    "</h2>" +
    btn("prefs", icon("sliders-horizontal", 17) + "Personalize", "prefs") +
    '</div><div class="filters"><div class="pills">' +
    ["All", ...categories]
      .map((c) => btn("cat:" + c, c, cat === c ? "active" : ""))
      .join("") +
    "</div><label>" +
    icon("chevron-down", 15) +
    '<select id="sort" aria-label="Sort products">' +
    ["For you", "Price low to high", "Price high to low"]
      .map(
        (t) =>
          "<option " + (sort === t ? "selected" : "") + ">" + t + "</option>",
      )
      .join("") +
    "</select></label></div>" +
    (list.length
      ? '<div class="grid">' +
        list.slice(0, limit).map(card).join("") +
        "</div>" +
        (list.length > limit
          ? btn("more", "Show more " + icon("chevron-down", 15), "more outline")
          : "")
      : '<div class="empty">' +
        icon(empty ? "heart" : "search", 32) +
        "<h3>" +
        (empty
          ? "Save your favorites with the heart button."
          : "No matching products") +
        "</h3>" +
        btn(
          "resetfilter",
          empty ? "Browse products" : "Clear filters",
          "outline",
        ) +
        "</div>");
  const active = $(".pills .active");
  active.parentElement.scrollLeft = Math.max(
    0,
    active.offsetLeft - active.parentElement.clientWidth / 2,
  );
}
function render() {
  page = ["saved", "lab"].includes(location.hash.slice(1))
    ? location.hash.slice(1)
    : "discover";
  document.title =
    "RecSphere · " +
    { lab: "Model lab", discover: "Discover", saved: "Saved" }[page];
  document
    .querySelectorAll("nav a")
    .forEach((a) => a.classList.toggle("selected", a.hash === "#" + page));
  $("#count").textContent = state.saved.length || "";
  $(".bag b").textContent =
    Object.values(state.bag).reduce((a, b) => a + b, 0) || "";
  if (page === "lab") drawLab();
  else listing();
}
function detail(id, first = false) {
  const p = rank(DATA, state).find((x) => x.id === id);
  if (first) {
    state.views = [id, ...state.views.filter((x) => x !== id)].slice(0, 10);
    persist();
  }
  const n = state.ratings[id] || 0;
  popup(
    '<div class="detail">' +
      photo(id) +
      "<div><small>" +
      p.brand +
      " · " +
      p.category +
      "</small><h2>" +
      p.name +
      "</h2><h3>" +
      money(p.price) +
      "</h3><p>" +
      esc(p.description) +
      '</p><div class="note">' +
      icon("sparkles", 16) +
      " " +
      p.why +
      "<div>" +
      (p.why.startsWith("Based on")
        ? "Your activity on that item influenced this pick through product details and simulated shopping patterns."
        : p.why.startsWith("You")
          ? "This category is in your preferences."
          : p.why.startsWith("Explore")
            ? "Browse the full catalog. Choose interests or save items for more tailored picks."
            : "Part of the starter catalog. Rate or save items to shape your feed.") +
      '</div></div><p>Rate to tune your picks</p><div class="stars">' +
      [1, 2, 3, 4, 5]
        .map((i) =>
          btn(
            "rate:" + id + ":" + i,
            icon("star", 23),
            i <= n ? "gold" : "",
            i + " stars",
          ),
        )
        .join("") +
      (n ? btn("rate:" + id + ":0", "Clear") : "") +
      '</div><div class="actions">' +
      btn("add:" + id, icon("shopping-bag") + "Add to bag", "dark") +
      saveBtn(id) +
      "</div></div></div>",
  );
}
function bag() {
  const ids = Object.keys(state.bag);
  popup(
    '<div class="panel"><h2>Shopping bag</h2>' +
      (ids.length
        ? ids
            .map(
              (id) =>
                '<div class="bagrow">' +
                photo(id) +
                "<div>" +
                product(id).name +
                '<div class="actions">' +
                btn("sub:" + id, icon("minus", 16), "", "Remove one") +
                state.bag[id] +
                btn("add:" + id, icon("plus", 16), "", "Add one") +
                "</div></div><b>" +
                money(state.bag[id] * product(id).price) +
                "</b></div>",
            )
            .join("") +
          "<h3>Subtotal · " +
          money(
            ids.reduce((t, id) => t + state.bag[id] * product(id).price, 0),
          ) +
          "</h3><p>Demo only. Checkout is disabled.</p>"
        : "<p>Your bag is empty.</p>") +
      btn("close", "Continue browsing", "dark") +
      "</div>",
  );
}
function preferences() {
  popup(
    '<div class="panel"><h2>Personalize your feed</h2><p>Pick your interests. Views, saves, bag items and ratings also shape your recommendations.</p><div class="choices">' +
      categories
        .map((c) =>
          btn(
            "toggle:" + c,
            (pending.includes(c) ? icon("check", 15) : "") + c,
            pending.includes(c) ? "active" : "outline",
          ),
        )
        .join("") +
      "</div><p>" +
      (temporary
        ? "Storage is unavailable. Changes last for this session."
        : "Your activity stays in this browser.") +
      "</p>" +
      btn("apply", "Apply preferences", "dark") +
      btn("reset", "Reset all activity", "reset") +
      "</div>",
  );
}
const labels = ["Popularity", "TF-IDF", "Item cosine", "SVD", "Hybrid"];
function drawLab() {
  main.innerHTML =
    '<div class="lab"><small>' +
    icon("chart-no-axes-combined") +
    " MODEL LAB</small><h1>What changes your picks?</h1><p>This benchmark uses UCI Online Retail transactions. The storefront uses the same approach on 61 different products and 2,500 simulated shopper histories.</p><section id=experiment></section><section><h2>Offline results at 10</h2><p>" +
    lab.users.toLocaleString("en-US") +
    " returning customers · 800 products · " +
    lab.pairs.toLocaleString("en-US") +
    ' unique training pairs</p><select id="metric" aria-label="Metric">' +
    ["Precision@10", "Recall@10", "NDCG@10", "Catalog coverage"]
      .map((m, i) => '<option value="' + i + '">' + m + "</option>")
      .join("") +
    '</select><div id="bars"></div><p id="meaning"></p></section><section><h2>How the test works</h2><p>We train on purchases before October 1, 2011. For customers with at least three training items and a new purchase in the test period, we rank unseen items and check the first ten against later purchases.</p><p>The hybrid combines 45% shopper overlap, 30% TF-IDF text similarity and 25% latent similarity from truncated SVD. These are offline results, not sales lift.</p><a href="https://doi.org/10.24432/C5BW33">D. Chen · UCI Online Retail (2015) · CC BY 4.0 ↗</a></section></div>';
  experiment.mount($("#experiment"));
  bars();
}
function bars() {
  let m = +$("#metric").value,
    a = Object.values(lab.results).map((v) => v[m]);
  $("#bars").innerHTML = a
    .map(
      (v, i) =>
        '<div class="barrow"><b>' +
        labels[i] +
        '</b><div><div style="width:' +
        (100 * v) / Math.max(...a) +
        '%"></div></div><b>' +
        (Math.round(v * 100) / 100).toFixed(2) +
        "%</b></div>",
    )
    .join("");
  $("#meaning").textContent = [
    "Share of the ten suggestions that customers later purchased, averaged across customers.",
    "Share of each customer’s new purchases found in the top ten, averaged across customers.",
    "How close the ranking is to an ideal top ten, with more credit for earlier hits.",
    "Share of the 800 products recommended to at least one customer.",
  ][m];
}
function clear() {
  search.value = "";
  cat = "All";
  limit = 12;
  sort = "For you";
}
window.addEventListener("hashchange", () => {
  dialog.close();
  if (!fromSearch) clear();
  fromSearch = false;
  render();
  window.scrollTo(0, 0);
});
let fromSearch = false;
search.oninput = () => {
  limit = 12;
  cat = "All";
  if (page === "lab") {
    fromSearch = true;
    location.hash = "discover";
  } else render();
};
document.onchange = (e) => {
  if (e.target.id === "sort") {
    sort = e.target.value;
    render();
  } else if (e.target.id === "metric") bars();
};
document.onclick = (e) => {
  const b = e.target.closest("[data-act]");
  if (!b) {
    if (e.target === dialog) dialog.close();
    if (e.target.closest("a")?.hash === "#" + page) {
      clear();
      render();
      window.scrollTo(0, 0);
    }
    return;
  }
  const [act, arg, v] = b.dataset.act.split(":"),
    id = +arg;
  const inside = dialog.open;
  switch (act) {
    case "open":
      return detail(id, true);
    case "save":
      state.saved = state.saved.includes(id)
        ? state.saved.filter((i) => i !== id)
        : [id, ...state.saved];
      persist();
      if (inside) detail(id);
      else
        toast(
          state.saved.includes(id)
            ? "Saved to favorites"
            : "Removed from favorites",
        );
      return;
    case "add":
    case "sub":
      state.bag[id] = (state.bag[id] || 0) + (act === "add" ? 1 : -1);
      if (state.bag[id] <= 0) delete state.bag[id];
      persist();
      if (inside) bag();
      else toast("Added to bag");
      return;
    case "rate":
      if (+v) state.ratings[id] = +v;
      else delete state.ratings[id];
      persist();
      return detail(id);
    case "bag":
      return bag();
    case "close":
      return dialog.close();
    case "prefs":
      pending = [...state.interests];
      return preferences();
    case "toggle":
      pending = pending.includes(arg)
        ? pending.filter((c) => c !== arg)
        : [...pending, arg];
      return preferences();
    case "reset":
      return popup(
        '<div class="panel"><h2>Reset this browser?</h2><p>This removes ratings, views, preferences, saved products and your bag.</p>' +
          btn("erase", "Reset everything", "dark") +
          btn("close", "Cancel", "reset") +
          "</div>",
      );
    case "erase":
    case "apply":
      if (act === "erase") state = fresh();
      else state.interests = pending;
      clear();
      dialog.close();
      persist();
      location.hash = "discover";
      return;
    case "cat":
      cat = arg;
      limit = 12;
      break;
    case "more":
      limit += 12;
      break;
    case "resetfilter":
      clear();
      location.hash = "discover";
      break;
    case "slide":
    case "prev":
    case "next":
      slide = act === "slide" ? id : (slide + (act === "next" ? 1 : 2)) % 3;
      break;
  }
  render();
};
render();
