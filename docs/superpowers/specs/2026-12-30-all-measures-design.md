# Every World Bank and UN measure, and borders for presets

**Asked for:** all possible UN and World Bank data as presets, and an option to change borders while a preset's timeline plays.

**Rule for "all":** a measure goes in if it has yearly figures by country and terms that allow reuse. Quarterly, subnational and one-off classified data does not fit a map that plays by year. What is left out is listed with the reason in `public/data/measures/left-out.json`.

## Approaches

1. **Mixed (chosen).** The World Bank catalog is checked ahead of time and its figures are loaded from the World Bank when a measure is picked. UN data is stored with the app. Full, current catalog; UN maps open fast. New World Bank maps need its service, and UN data needs a refresh by script.
2. Store everything: dependable, but tens of thousands of files to collect and refresh.
3. Load everything live: UN population needs a login and the SDG service takes 9 seconds a page.

## Design

- **One shape.** `loadMeasure(id)` in `src/measures/load.js` answers `{ label, years, values, source }`, which `atlasDocument` already accepts from the MCP server. The four bundled World Bank measures keep coming from their snapshot, so they still work offline and in the country guides.
- **Ids.** World Bank codes stay as they are. UN ids are `sdg:CODE`, `wpp:CODE`, `hdr:CODE` and `una:CODE`, with `~n` for one split of a series (by sex, age, place).
- **Catalog.** `public/data/measures/world-bank.json` and `un.json`: code, name, topic, coverage, latest year. Loaded when the search is used. UN figures are one file per series in `public/data/measures/un/`.
- **Explore.** Featured measures from both sources first, then a search over all of them with source and topic filters. A split menu appears for a series that has splits. Any two measures compare, across sources.
- **Borders.** "Historical borders" is offered on every country timeline, preset or imported, off by default, and travels with saved maps, links and exports. Figures stay those of present-day countries, and the app says so.
- **Values.** Never gap-filled. A figure the UN publishes as a bound, such as "<2.5", is drawn at the bound and says so in its note. UN projections are left out.
- **MCP.** `list_indicators` searches the same catalog. `measure` and `compare_with` accept any id. Borders remain an app setting.
- **Credits.** Every measure carries its source, license and retrieval date into the map, exports and links.

## Order

Borders and World Bank; UN development goals, population and human development; other UN collections that pass the rule.
