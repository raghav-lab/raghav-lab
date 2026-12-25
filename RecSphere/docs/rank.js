// A weighted history vector projected onto the three exported item kernels.
function rank(data, state) {
  const { products, models, weights } = data;
  const editorial = [
    88, 106, 174, 7, 103, 155, 46, 101, 175, 91, 93, 78, 10, 100, 14, 173, 193,
    90,
  ];
  const vector = products.map(({ id }) => {
    const r = state.ratings[id];
    if (r && r <= 2) return -4;
    return (
      (r ? (r - 3) * 2 : 0) +
      (state.saved.includes(id) ? 3 : 0) +
      (state.bag[id] ? 3 : 0) +
      (state.views.includes(id) ? 0.6 : 0)
    );
  });
  const mass = vector.reduce((a, b) => a + Math.abs(b), 0) || 1;
  return products
    .map((p, i) => {
      let score = 0,
        best = 0,
        reason = "";
      vector.forEach((v, j) => {
        if (!v || i === j) return;
        let sim = 0;
        for (const k in weights) sim += weights[k] * models[k][i][j];
        score += (v * sim) / mass;
        if (v * sim > best && sim >= 0.16 && products[j].group === p.group) {
          best = v * sim;
          reason = products[j].name;
        }
      });
      const chosen = state.interests.includes(p.category);
      const priority = editorial.indexOf(p.id);
      score += chosen ? 0.33 : 0;
      score += priority < 0 ? 0.001 : 0.055 * (1 - priority / editorial.length);
      if (state.ratings[p.id] <= 2) score -= 2;
      return {
        ...p,
        score,
        why:
          best > 0.035
            ? "Based on " + reason
            : chosen
              ? "You chose " + p.category
              : priority >= 0
                ? "Editor’s pick"
                : "Explore " + p.category,
      };
    })
    .sort((a, b) => b.score - a.score);
}
if (typeof module !== "undefined") module.exports = rank;
