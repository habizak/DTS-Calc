# DTS-Calc review notes

App risks for any reviewer. The steps, levels and report format are in `.monoform/review.md`; do not repeat them here.

- Calculation accuracy, units and rounding: pace and speed sync, 1 mi = 1.609344 km, digit entry to time (`123456` → `01:23:45`)
- A target field (time, distance, speed) not recomputed when its inputs change
- Stored state (`pace-calculator-state`, `multi-pace-state`, `pace-mode`): old data must still load, and corrupt JSON must not crash
- `lib/pure/calculator.golden.json` must not be regenerated to make a test pass
- `public/sw.js` and `lib/pure/swCacheStrategy.ts` change together; upgrades must keep offline use working
- Mobile viewport and keyboard behaviour: check narrow and short screens
- Layering: `app`, `components` and `hooks` do not import `lib/infra/*`
