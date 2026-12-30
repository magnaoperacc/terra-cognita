import { exportedMap, storage } from '../exportedMap.js';
import { exporting } from '../exportService.js';

// The only file in this folder that differs between Terra Altera and Terra Cognita.
// Code says "world" throughout; people see the nouns below.
export const APP = {
  title: 'Terra Cognita',
  db: 'terra-cognita-worlds',
  noun: 'map',
  plural: 'maps',
  earth: 'Explore',
  slug: 'terra-cognita',
  // Terra Altera makes worlds from a picture of a map. This app does not.
  pictures: false
};

/** An exported map: read only, with no maps of its own. */
export const isLocked = () => !!exportedMap;
/** Is a file being made of this map on the server (worker/exports.js)? */
export const isExporting = () => exporting;
export const localStore = storage;
