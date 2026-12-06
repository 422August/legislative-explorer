# 立委圖鑑（Taiwan Legislative Archive）

台灣立法院第 1 屆（1948 年）至第 11 屆歷屆立法委員名錄與問政紀錄檢索系統。

A historical Legislative Yuan member and parliamentary record search system for Taiwan.

Supports legislators from the 1st through 11th Legislative Yuan, including member directories, profiles, legislative proposals, attendance records, and parliamentary proceedings.

## Features

* Search legislators by term and name
* View official member profiles, service history, and shareable profile cards
* Search and browse legislative proposals and co-signatories
* Browse committees, parliamentary meetings, attendance, and questioning records
* Support for the 1st–11th Legislative Yuan

## Architecture

* Static frontend built with HTML5, CSS3, and modern ES module JavaScript
* No database and no npm runtime dependency
* Path-based SPA routing (History API)
* IndexedDB for client-side caching
* Vercel Serverless Functions (`api/render.js` for crawler/bot SEO metadata injection and `api/image-proxy.js` for allowlisted legislator portrait CORS proxying)

### Data Sources

**Terms 2–11**

Data is retrieved from the [OpenFun Legislative Yuan API](https://v2.ly.govapi.tw/), which provides CORS-enabled access to Legislative Yuan data.

**Term 1**

Historical data from the Legislative Yuan National Library is stored as static JSON under:

```text
static/data/term-01-legislators.json
```

## Development

Start a local static server:

```bash
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

## Deployment

The project is configured for deployment on Vercel (`vercel.json` handles SPA path rewrites, caching headers, and bot SEO routing to `api/render.js`).

## License

Licensed under the GNU General Public License v3.0 (GPL-3.0).

See `LICENSE` for the full license text.
