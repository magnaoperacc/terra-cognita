// What a measure is called, and what its id says about where its figures are.

/** "Name (unit)" → both parts. The unit is the last bracket, brackets inside it included. */
export function splitUnit(name) {
  const text = String(name).trim();
  if (text.endsWith(')')) {
    let depth = 0;
    for (let i = text.length - 1; i > 0; i--) {
      if (text[i] === ')') depth++;
      else if (text[i] === '(' && !--depth) return { title: text.slice(0, i).trim(), unit: text.slice(i + 1, -1).trim() };
    }
  }
  return { title: text, unit: '' };
}

export const labelOf = (title, unit) => (unit ? `${title} (${unit})` : title);

/** `sdg:CODE~2` is the third split of a UN series. Anything else is a World Bank code. */
export function measureParts(id) {
  const un = /^(sdg|wpp|hdr|una):([\w.-]+?)(?:~(\d+))?$/.exec(id);
  return un ? { provider: 'un', base: `${un[1]}:${un[2]}`, file: `${un[1]}-${un[2]}`, split: Number(un[3] || 0) } : { provider: 'wb', base: id, split: 0 };
}
