[![make.fun · black-friday-deal-finder-01](https://make.fun/badge/black-friday-deal-finder-01.svg)](https://make.fun/bounty/black-friday-deal-finder-01?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)
[![rank](https://make.fun/badge/black-friday-deal-finder-01/tanakatsu33/realcut-deal-finder/rank.svg)](https://make.fun/bounty/black-friday-deal-finder-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)
[![reward](https://make.fun/badge/black-friday-deal-finder-01/tanakatsu33/realcut-deal-finder/reward.svg)](https://make.fun/bounty/black-friday-deal-finder-01?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)

# RealCut

RealCut is a small, honest Black Friday deal finder. It lists ten real deals across Amazon, Best Buy and Walmart: headphones, laptops, a phone, OLED TVs, a console bundle and a carry-on. Each card shows the store, a link to the product, the sale price, the usual price struck through, the percentage off, the date the price was checked, and a signal of whether the deal is really a deal: **Real deal**, **Good deal** or **Modest cut**. The reasoning behind each signal is shown on the card.

Every price was found and checked by hand on **Friday, November 27, 2026**, read on the store's own product page or in a deals source that names the store. Percentages are computed against the usual price the store itself shows. Record lows are claimed only where price trackers or the deals press reported one, and small cuts are labelled as small. Prices can change at any time, so confirm at the store before you buy.

## How it is built

- `app/`: the site, plain static files with no build step and no network loads. `index.html` holds the markup, `style.css` the theme, `data.js` the deals and `main.js` the rendering, hash routing (`#/deal/<slug>`), search, filters and sorting. All icons are inline SVG.
- `main.ts`: the hand-in program. It copies `app/` and `screenshots/` into `$MAKEFUN_OUTPUT_DIR` (default `/output`) and writes `dossier.json` with the kit's `vendor/makefun-frontend.ts`.

Run locally with Node 22:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

To browse the site, serve `app/` with any static file server and open `index.html`.
