import assert from 'node:assert/strict';
import { parseCSV, csvToData, mergeDataPatch, dataToCSV } from '../src/parsers.js';
const regions = [{ key: 'USA', iso: 'USA', name: 'United States' }];
assert.deepEqual(parseCSV('\uFEFFcode,value\r\nUSA,12\r\n'), [['code', 'value'], ['USA', '12']]);
assert.deepEqual(parseCSV('code;value\r\nUSA;"1,200"'), [['code', 'value'], ['USA', '1,200']]);
assert.deepEqual(parseCSV('code\tvalue\nUSA\t12'), [['code', 'value'], ['USA', '12']]);
assert.deepEqual(parseCSV('code,"a,b"\nUSA,"line 1\nline ""2"""'), [['code', 'a,b'], ['USA', 'line 1\nline "2"']]);
const first = csvToData('\uFEFFcode,population,color\nUSA,100,#abcdef', regions).patch;
const next = csvToData('code;income\nUSA;200', regions).patch;
const merged = mergeDataPatch(first, next);
assert.equal(merged.newFields, 1);
assert.equal(merged.data.USA.color, '#abcdef');
assert.deepEqual(merged.data.USA.fields, [{k:'population',v:'100'}, {k:'income',v:'200'}]);
const replaced = mergeDataPatch(merged.data, csvToData('code,population,color\nUSA,101,#123456', regions).patch);
assert.equal(replaced.newFields, 0);
assert.equal(replaced.data.USA.fields[0].v, '101');
assert.equal(replaced.data.USA.color, '#123456');
assert.equal(first.USA.fields.length, 1);
console.log('PASS CSV BOM, delimiters, CRLF, quotes and composable field/color imports');
const pointImport = csvToData('name,latitude,longitude,size,color\nParis,48.86,2.35,8,#ff4400\nBad,999,0,4,#ff4400\nEmpty,,0,4,#ff4400', regions);
assert.equal(pointImport.points.length,1);
assert.equal(pointImport.points[0].lat,48.86);
assert.equal(pointImport.points[0].size,8);
assert.equal(pointImport.missed.length,2);
console.log('PASS point coordinates, size, color and invalid-row rejection');

const exported = dataToCSV({ USA: { fields: [
  { k: '=1+1', v: '@SUM(1)' }, { k: 'population', v: '42' }, { k: 'note', v: '  +2+3' },
  { k: 'tab', v: '\t=1+1' }, { k: 'return', v: '\r=1+1' }, { k: 'quote', v: 'say "hello"' },
] } }, regions);
assert(exported.includes("region,color,'=1+1,population,note,tab,return,quote"));
assert(exported.includes("USA,,'@SUM(1),42,'  +2+3,'\t=1+1,'\r=1+1,\"say \"\"hello\"\"\""));
const exportedRows = parseCSV(exported);
assert(exportedRows[0].every(cell => !/^\s*[=+\-@]/.test(cell)));
for (const value of exportedRows[1].slice(2)) assert(!/^[\t\r\n]|^\s*[=+\-@]/.test(value));
assert.equal(exportedRows[1][2], "'@SUM(1)");
assert.equal(exportedRows[1][3], '42');
assert.equal(exportedRows[1][4], "'  +2+3");
assert.equal(exportedRows[1][5], "'\t=1+1");
console.log('PASS CSV exports neutralize spreadsheet formulas and preserve ordinary cells');
