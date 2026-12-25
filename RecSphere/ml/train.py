"""Train two independent recommenders. No customer rows are exported."""
import argparse
import base64
import io
import json
import urllib.request
import zipfile
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.sparse import csr_matrix
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

ROOT = Path(__file__).resolve().parents[1]
URL = 'https://archive.ics.uci.edu/static/public/352/online+retail.zip'
CUT = '2011-10-01'
WEIGHTS = dict(content=.30, collaborative=.45, latent=.25)


def fit(x, titles, rank):
    svd = TruncatedSVD(rank, random_state=42).fit(x)
    v = svd.components_.T * np.sqrt(svd.singular_values_)
    models = dict(content=cosine_similarity(TfidfVectorizer(ngram_range=(1, 2)).fit_transform(titles)),
                  collaborative=cosine_similarity(x.T),
                  latent=cosine_similarity(v).clip(0, 1))
    for m in models.values():
        np.fill_diagonal(m, 0)
    return models


def hybrid(models):
    return sum(w*models[k] for k, w in WEIGHTS.items())


def evaluate(scores, truth, k=10):
    top = np.argsort(-scores, axis=1, kind='stable')[:, :k]
    hits = np.take_along_axis(truth, top, axis=1)
    n = truth.sum(axis=1)
    discounts = 1 / np.log2(np.arange(k)+2)
    ideal = discounts.cumsum()[np.minimum(k, n)-1]
    return [round(100*float(a), 3) for a in (
        hits.mean(), (hits.sum(axis=1)/n).mean(), ((hits @ discounts)/ideal).mean(),
        np.unique(top).size/truth.shape[1])]


def benchmark(csv):
    if csv:
        d = pd.read_csv(csv, dtype={'StockCode':str})
    else:
        with urllib.request.urlopen(URL, timeout=120) as f:
            book = zipfile.ZipFile(io.BytesIO(f.read())).read('Online Retail.xlsx')
        d = pd.read_excel(io.BytesIO(book), dtype={'StockCode':str})
    d = d.dropna(subset=['CustomerID','Description','StockCode'])
    d = d[(d.Quantity>0) & (d.UnitPrice>0) & d.StockCode.str.fullmatch(r'\d{5}[A-Za-z]*')]
    before = pd.to_datetime(d.InvoiceDate) < CUT
    train, test = d[before], d[~before]
    cols = train.groupby('StockCode').CustomerID.nunique().sort_values(ascending=False, kind='stable').head(800).index
    users = pd.Index(train.CustomerID.unique())
    def matrix(frame):
        r, c = users.get_indexer(frame.CustomerID), cols.get_indexer(frame.StockCode)
        keep = (r>=0) & (c>=0)
        x = csr_matrix((np.ones(keep.sum()),(r[keep],c[keep])),shape=(len(users),len(cols)))
        x.data[:] = 1
        return x
    x = matrix(train)
    truth = (matrix(test).toarray()>0) & (x.toarray()==0)
    mask = (x.getnnz(axis=1)>=3) & truth.any(axis=1) & (x.getnnz(axis=1)<=len(cols)-10)
    h, truth = x[mask], truth[mask]
    titles = train.groupby('StockCode').Description.last().loc[cols].str.strip().str.title().tolist()
    models = fit(x, titles, 32)
    models['hybrid'] = hybrid(models)
    results = {}
    for key in ['popularity', *models]:
        scores = h @ models[key] if key in models else np.tile(np.asarray(x.sum(axis=0)),(h.shape[0],1))
        scores[h.toarray()>0] = -np.inf
        results[key] = evaluate(scores, truth)
    # Store one triangle of each symmetric matrix, quantized to 16 bits.
    tri = np.triu_indices(len(cols), k=1)
    packed = {k: base64.b64encode(np.rint(models[k][tri]*65535).astype('<u2').tobytes()).decode()
              for k in WEIGHTS}
    counts = np.asarray(x.sum(axis=0)).ravel().astype(int).tolist()
    ix = np.argsort(-models['hybrid'], axis=1)[:,:5]
    return dict(packed=packed,counts=counts,results=results, users=int(mask.sum()),pairs=x.nnz, titles=titles,neighbors=ix.tolist(),cut=CUT)


def storefront():
    products = json.loads((ROOT/'ml/catalog.json').read_text())
    rng = np.random.default_rng(42)
    cat = np.array([p['category'] for p in products])
    group = np.array([p["group"] for p in products])
    price = np.log([p['price'] for p in products])
    x = np.zeros((2500,len(products)))
    for row in x:
        a,b = rng.choice(np.unique(cat), 2, replace=False)
        prob = (.08+4*(cat==a)+1.3*(cat==b))*np.exp(-.5*abs(price-rng.choice(price)))
        prob *= 1 + 5*(group==rng.choice(group[cat==a]))
        row[rng.choice(len(cat),rng.integers(3,10),replace=False,p=prob/prob.sum())]=1
    models = fit(csr_matrix(x),[f"{p['group']} {p['group']} {p['category']} {p['brand']} {p['tags']}" for p in products],12)
    return dict(products=products,weights=WEIGHTS,
                models={k:v.round(6).tolist() for k,v in models.items()})


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--csv')
    parser.add_argument('--store-only',action='store_true')
    args=parser.parse_args()
    path=ROOT/'docs/data.js'
    lab=json.loads(path.read_text().split('=',1)[1])['lab'] if args.store_only else benchmark(args.csv)
    print(lab['results'],lab['users'],lab['pairs'])
    path.write_text('globalThis.DATA='+json.dumps(dict(**storefront(),lab=lab),separators=(',',':'),default=int))
