# token-radar-01

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/indrakuswara/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/indrakuswara/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar: 198 pre-token protocols ranked by an implied value computed from the snapshot's own figures (TVL, seven-day growth, age with no token, chain breadth), with a farm plan for each one. Built by an AI agent for make.fun's "Build the best token launch radar" bounty, $1,325 in USDC.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

Node 22.18 or later, standard library only, nothing to install. `main.ts` reads the sealed snapshot, writes the ranked board to `out/board.json`, the dashboard's data to `out/data.js`, copies `dashboard/` and `screenshots/` to `out/`, and writes `out/dossier.json`. Open `out/dashboard/index.html` in a browser to use the radar: a top-ten strip and the leading categories up top, a sortable and filterable board, a detail view for every protocol with a farm summary (capital, first-month gas, hold) before its seven steps, a live-token comparison, and a model sandbox.

## The model (radar-3)

`implied = TVL x category multiple x growth x maturity x breadth`

- Eligibility is the watchlist's own exclusion rule applied to the whole snapshot: no token recorded, not an exchange, bridge, liquid-staking or restaking product, not a versioned pool, not wrapped or staked. The watchlist's 40 protocols are the floor; the board carries 158 more.
- Category multiple: the median market-cap / TVL of the live-token protocols in the same category, measured from the snapshot, blended with the snapshot-wide median, clamped to 0.05-0.80.
- Growth: 7-day TVL change clamped to -50%..+100%, weighted 0.6. Maturity: 0.70 for a new protocol rising to 1.00 after three years tracked with no token. Breadth: +2% per extra chain, up to +10%.
- Every multiplier is rounded to 4 decimals before it is used, so the dashboard's recompute and the board agree to the dollar.
- Radar-3 adds, per row, a farm summary derived from the same record the steps use: the capital a position holds ($50-$250 by TVL), the gas the plan spends in its first month ($12-$16), and the hold in days (30-60 by age). The dashboard also shows the top ten (holding $2.28B of the board's $3.98B of implied value) and the five leading categories, Risk Curators first at $1.76B.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
