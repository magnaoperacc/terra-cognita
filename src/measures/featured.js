// The measures offered before anyone searches, in both the app and the MCP server.
export const FEATURED = [
  { id: 'NY.GDP.MKTP.CD', title: 'GDP', unit: 'current US$', provider: 'wb' },
  { id: 'SP.POP.TOTL', title: 'Population', unit: 'people', provider: 'wb' },
  { id: 'NY.GDP.PCAP.CD', title: 'GDP per capita', unit: 'current US$ / person', provider: 'wb' },
  { id: 'SP.DYN.LE00.IN', title: 'Life expectancy', unit: 'years', provider: 'wb' },
  { id: 'wpp:TPopulation1July', title: 'Population since 1950', unit: 'people', provider: 'un' },
  { id: 'hdr:hdi', title: 'Human Development Index', unit: '0 to 1', provider: 'un' },
  { id: 'wpp:TFR', title: 'Fertility rate', unit: 'births per woman', provider: 'un' },
  { id: 'wpp:MedianAgePop', title: 'Median age', unit: 'years', provider: 'un' },
  { id: 'wpp:IMR', title: 'Infant mortality', unit: 'deaths per 1,000 births', provider: 'un' },
  { id: 'sdg:SG_GEN_PARL', title: 'Women in parliament', unit: '% of seats', provider: 'un' }
];
export const PROVIDERS = { wb: 'World Bank', un: 'United Nations' };
/** Kept whole in the app's own snapshot, so they need no connection. */
export const isBundled = (id) => FEATURED.some((one) => one.id === id && one.provider === 'wb');
