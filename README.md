# Filing revision tracker

Companies revise the numbers they publish. This is the code behind
[aurumquanta.com/tracker](https://aurumquanta.com/tracker/): search a US company
and see which of its reported figures later changed, with the original value and
filing, the latest value and filing, links to both on sec.gov, and a label when a
change looks like a data quirk rather than a real revision.

Filings to the SEC dated 3 January 2023 to 31 December 2025. **426,706 changed
figures from 7,544 companies**, out of 8,693 that can be searched. 67,304 of the
changes (15.77%) carry a quirk label.

General factual information from public filings, not financial advice. Data may
be incomplete or wrong, so check the original filing.

## How it works

```
engine/        revision detection, with nothing specific to the SEC in it
sources/sec/   reads the SEC pipeline's database, runs the engine, exports JSON
web/           a static Next.js site served at /tracker
```

The data comes from [Sec-Restatement-Analysis](https://github.com/Aurum-Quanta/Sec-Restatement-Analysis),
a Postgres and dbt warehouse over the SEC's Financial Statement Data Sets. The
engine does not copy that project's results. It recomputes them from the raw
facts and must agree with them: `sources.sec.acceptance --all` compares every
company with the pipeline's `int_restatements` and matches all 426,706 rows with
no column differences.

**What counts as a change.** A figure is one company's value for

```
(cik, coregistrant, segments, tag, period_end_date, qtrs, unit_of_measure)
```

ordered by filing date. Facts with no value are left out. Where one date carries
two values for the same figure, the highest accession number wins, then the
highest value, so the choice never depends on row order. The engine compares the
first value published with the latest, not each value with the next, so a figure
that changed and changed back is not a revision. A difference under 0.1% of the
first value counts as a change in precision. A move away from zero always counts.

**Data quirks.** Six rules in `sources/sec/quirks.py`, run on each revision's
first and latest values:

| Rule | Revisions |
|---|---:|
| first reported as zero | 6,950 |
| changed by more than 10,000% | 10,061 |
| same size, opposite sign | 29,118 |
| exactly ×/÷ 10, 100 or 1,000 | 11,846 |
| reported in Argentine pesos (IAS 29) | 9,725 |
| under 1%, re-reported as a whole thousand | 4,420 |
| **any of the six** | **67,304** |

The rules overlap, so the rows add up to more than the total. The first three
are the pipeline's own definitions; the other three come from its sampled
findings. Quirks are labelled, never removed. Some sign flips are real
corrections, which is why the label says a change *looks like* a quirk.

**The site.** One page per company with changes, plus search, a method page and
a 404 page: 7,628 files, served as static assets by a Cloudflare Worker on the
route `aurumquanta.com/tracker*`. There is no database at run time, and no
cookies, browser storage, analytics or requests to other sites. Fonts are
bundled. Each page carries a Content-Security-Policy listing the hashes of its
own inline scripts, so only the site's own scripts can run. The company list downloads the
first time someone uses the search box, and searches never leave the browser.

## Running it

Clone this repository next to `Sec-Restatement-Analysis`, build that project's
database (its README, "Running it"), and start it with `make up`. The scripts
here read the database password and the SEC contact string from that project's
`.env` (or the file named by `SEC_PIPELINE_ENV`) and never print them.

Requires Python 3.12 with [uv](https://docs.astral.sh/uv/), and Node 22.19 or
later.

```bash
uv sync
scripts/with-sec-db.sh .venv/bin/pytest -q
scripts/with-sec-db.sh .venv/bin/python -m sources.sec.acceptance --all   # ~3 min
scripts/with-sec-db.sh .venv/bin/python -m sources.sec.export             # ~3 min, writes data/sec/
scripts/with-sec-db.sh .venv/bin/python -m sources.sec.verify_export      # every row against the pipeline
scripts/with-sec-db.sh .venv/bin/python -m sources.sec.quirk_counts       # the table above

cd web
npm ci
npm run lint && npm run typecheck && npm test
npm run build                                                             # static site in out/
npm run check:build                                                       # every page against the export
node scripts/check-pages.mjs /tmp/shots 320193                            # browser checks, incl. WCAG 2.1 AA
```

`npm run check:build` compares every company page with its export file, row by
row: figure, values, change, quirk label and the exact filing links. It also
checks the free plan's limits of 20,000 files and 25 MiB per file.
`scripts/check-pages.mjs` opens pages in Chromium at 375 and 1280 pixels wide
and fails on requests to other sites, cookies, console errors (including
Content-Security-Policy violations), missing security headers, accessibility
violations and sideways scrolling. From the repository root,
`scripts/with-sec-contact.sh npm --prefix web run check:links` opens 50 filing
links on sec.gov, one a second.

To serve the site as the Worker does: `npm run stage`, then
`npm run worker:local` (port 8787).

## Limitations

The window ends on 31 December 2025, so the most recent figures have had the
least time to change. The values show that a published figure changed, never
why: a correction and a reclassification look the same, and a figure that moved
to a different tag leaves no trace. Whether either value is right is untested.

## Licence

MIT. See [LICENSE](LICENSE).
