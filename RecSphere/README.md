# RecSphere

[Open live demo](https://recsphere-raghav-lab.appreciativesycamore512.chatgpt.site/) · [Try Model Lab](https://recsphere-raghav-lab.appreciativesycamore512.chatgpt.site/#lab)

A personalized storefront and a reproducible offline ranking experiment. Python trains the models once. JavaScript re-ranks the catalog locally as you interact. The app includes the fitted similarity matrices, photos and fonts, so exploring the demo requires no API key, server account or model download.

## Run on a Mac

Open **docs/index.html** in Chrome. For a stable browser storage origin run the following inside the RecSphere folder and visit http://127.0.0.1:8080.

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory docs
```

Try saving Air Jordan 1. Look for related sneakers near the top and open one to see the explanation. Give an item one star to downrank it. Choose Personalize to add interests or reset this browser. Ratings, ten recent views, favorites, preferences and the demo bag persist in local storage where available. There is no checkout, user tracking or cloud sync.

## Model design

- **Catalog demo** uses 61 products and 2,500 seeded synthetic shoppers. The simulator samples purchases by category, product family and price. A new visitor sees a curated mix. The profile gives recent views 0.6, saves and bag membership 3 each, and positive ratings 2 or 4. Ratings of 1 or 2 override positive signals with a weight of −4.
- **Training** converts item text into TF-IDF unigram and bigram vectors, measures cosine similarity between columns of a binary shopper × item matrix, and learns item vectors from truncated SVD. Each latent dimension is scaled by the square root of its singular value. We clip negative latent cosine values to zero. The storefront uses 12 factors and the larger benchmark uses 32.
- **Inference** combines 45% item cosine, 30% text cosine and 25% latent cosine. The browser projects a normalized profile onto the blended matrix. Selected categories gain 0.33, editorial boosts are at most 0.055, and poorly rated items lose 2. The strongest positive same-family contribution above the similarity threshold can explain a pick. Updates change the profile, without retraining the matrices. The demo keeps the full catalog browsable.
- **Model lab** is a separate real-data experiment. It compares five methods and lets you construct a history of up to ten products from the 800 training items. No raw customer histories are shipped.

## Live ranking demo

Open Model lab and try Baking, Lunch bags and Home decor. Compare the five personalized suggestions against the most popular unseen products. Clear the history to demonstrate cold start. Switch to TF-IDF to isolate the effect of text, or use item cosine for co-purchase behavior. A similarity score measures average affinity to your basket, not purchase probability.

The Python export stores the upper triangles of three similarity matrices as unsigned 16-bit integers. The browser decodes these when needed. Near ties may differ slightly from full-precision training. The optional More variety control greedily maximizes average relevance minus 0.35 times the highest similarity to an already recommended item (maximal marginal relevance). It illustrates a tradeoff between relevance and repetition. Offline metrics below use the original model without this optional penalty. No live sales impact has been measured.

## Independent benchmark

| Method | Precision@10 | Recall@10 | NDCG@10 | Coverage |
| --- | ---: | ---: | ---: | ---: |
| Popularity | 4.302% | 3.170% | 4.833% | 8.125% |
| TF-IDF | 8.133% | 8.050% | 10.517% | 84.750% |
| Item cosine | 7.456% | 6.819% | 9.628% | 65.625% |
| SVD | 5.420% | 5.691% | 6.912% | 97.250% |
| **Hybrid** | **8.465%** | **8.375%** | **11.106%** | **94.625%** |

Training uses positive-price, positive-quantity transactions with identified customers and product codes matching five digits plus optional letters before October 1, 2011. The 800 most widely purchased items by unique shopper count yield 124,915 distinct training pairs. Test data starts October 1. Each of the 1,655 evaluated customers had at least three training products, at least ten unseen candidates and at least one new test purchase in the catalog. Already purchased products are masked. Ties favor earlier catalog positions. Precision and recall average customer-level results. NDCG uses binary relevance with logarithmic discounts. Coverage measures unique products in all top-ten lists.

The comparison evaluates new-item discovery among returning purchasers. It excludes cold-start users and reorders. It does not estimate conversion or revenue. The hybrid beats text alone by 0.332 percentage points in Precision@10 on this split. No significance testing or online experiment was performed. A larger system could store only top neighbors per item to avoid quadratic matrix storage.

## Reproduce and test

Use Python 3.11 or 3.12 and Node 24. Dependencies are only needed for retraining or running tests.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m unittest discover -s tests
npm install
npm test
python ml/train.py
```

The last command downloads the UCI workbook, retrains both models and rewrites docs/data.js. For an existing CSV export with original headers use `python ml/train.py --csv retail.csv`. For a fast offline catalog rebuild keeping the shipped lab results use `python ml/train.py --store-only`. Exact floating point results may vary slightly across systems.

## Attribution

- [Online Retail](https://doi.org/10.24432/C5BW33), Daqing Chen, UCI Machine Learning Repository (2015), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Filtered and transformed into model results, product labels and neighbors.
- Demo images and adapted metadata from [DummyJSON](https://dummyjson.com/products). Original image URLs are in ml/catalog.json. Names and rounded prices are illustrative. Product trademarks and imagery belong to their respective owners.
- Manrope and Lucide licenses are bundled in docs.
