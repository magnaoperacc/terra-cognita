import { exportedMap } from './exportedMap.js';
import { decodeState } from './share.js';
import { openShared } from './worlds/shared.js';

/** Open the map inside an exported file. Throws when the file is damaged. */
export async function openLockedMap() { openShared(await decodeState(exportedMap.state)); }
