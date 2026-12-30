// What the rest of the app needs to know about historical borders without loading them.

export const BORDERS_FROM = 1900;
export const BORDERS_TO = 2026;
export const covered = (year) => Number(year) >= BORDERS_FROM && Number(year) <= BORDERS_TO;

/** Is there a year these borders can change? */
export const bordersAvailable = (timeline, detail) => detail === 'countries' && (timeline?.years || []).some(covered);

// The source's license asks for this wherever the borders are shown.
export const BORDERS_CREDIT = {
  attribution: 'Borders: Cliopatria (Bennett et al. 2025), modified',
  license: 'CC BY 4.0', license_url: 'https://creativecommons.org/licenses/by/4.0/',
  source_url: 'https://doi.org/10.5281/zenodo.14714684'
};
