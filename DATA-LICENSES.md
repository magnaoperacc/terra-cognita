# Data licenses

The code is under the [MIT license](LICENSE). The data below keeps its own terms.

## Historical borders: Cliopatria, CC BY 4.0

`public/data/borders/since-1900.json` is adapted from **Cliopatria v0.1.3**, by the Seshat Global History Databank.

- Data: https://doi.org/10.5281/zenodo.14714684
- Paper: Bennett, J. S. et al. (2025), "Cliopatria - A geospatial database of world-wide political entities from 3400BCE to 2024CE", *Scientific Data*, https://www.nature.com/articles/s41597-025-04516-9
- License: [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)

The license asks that the authors are credited, the license is linked and changes are stated. The app does this in the timeline, in every image and animation, and in the export panel. Keep that credit when you publish a map. The authors do not endorse this project.

It was modified in two steps. [Terra Historica](https://github.com/magnaoperacc/terra-historica/blob/main/DATA-LICENSES.md) corrected dates and names, filled land the source leaves blank, and moved every shoreline to Natural Earth's. `scripts/prepare-borders.mjs` then kept the years from 1900 and linked each state to a present-day country or a former state, by the rules in `data/borders/identities.json`. The source ends in 2024, and its last map is held through 2026. The adapted file is offered under CC BY 4.0 as well.

## Geography: Natural Earth, public domain

Land, countries, subdivisions, lakes and rivers come from [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/).

## World Bank and country facts

The World Bank snapshot in `public/data/world-bank/` records the provider, license and retrieval date of each indicator. Country facts in `public/data/countries/` come from the CIA World Factbook, a United States government work.
