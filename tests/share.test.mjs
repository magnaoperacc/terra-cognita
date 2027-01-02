import assert from 'node:assert/strict';
import {encodeState,decodeState,gzip,gunzip,toBase64Url,fromBase64Url,sanitizePayload} from '../src/share.js';
const state={data:{USA:{fields:[{k:'name',v:'United States 🇺🇸'}]}},view:'map',timeline:{label:'GDP',years:['2020'],values:{USA:{2020:'1'}}}};
const decoded=await decodeState(await encodeState(state));
assert.equal(decoded.v,1);assert.deepEqual(decoded.data,state.data);assert.deepEqual(decoded.timeline,state.timeline);
const encode=async p=>toBase64Url(await gzip(new TextEncoder().encode(JSON.stringify(p))));
await assert.rejects(decodeState(await encode({v:2})),/format 2/);
for(let n=0;n<260;n++) {
 const bytes=Uint8Array.from({length:n},(_,i)=>i);
 assert.deepEqual(fromBase64Url(toBase64Url(bytes)),bytes);
}
assert.throws(()=>sanitizePayload({data:[]}),/must be an object/);
assert.throws(()=>sanitizePayload({timeline:{values:[]}}),/must be an object/);
const safe=sanitizePayload(JSON.parse('{"data":{"__proto__":{},"USA":{"fields":[{"k":1,"v":2}],"constructor":{}}},"timeline":{"values":{"prototype":{}}}}'));
assert.equal(Object.hasOwn(safe.data,'__proto__'),false);
assert.deepEqual(safe.data.USA.fields,[{k:'1',v:'2'}]);assert.deepEqual(safe.timeline.values,{});
assert.deepEqual(sanitizePayload({sources:{data:{kind:'file',name:'data.csv'},series:{GDP:{kind:'file',name:'gdp.csv'},bad:{}}}}).sources,
 {data:{kind:'file',name:'data.csv'},series:{GDP:{kind:'file',name:'gdp.csv'}}});
assert.deepEqual(sanitizePayload({}).sources,{data:null,series:{}});
await assert.rejects(gunzip(await gzip(new Uint8Array(32*1024*1024+1))),/32 MB/);
console.log('PASS share round-trip, versions, base64url, sanitation and decompression ceiling');

// Links and exports made from the removed workspace open on present-day data.
const oldLink = sanitizePayload({ v: 1, destination: 'history', detail: 'history-old', dataset_id: 'history-old', as_of: '1914', frameIndex: 12, data: {} });
assert.equal(oldLink.detail, 'countries'); assert.equal(oldLink.retiredHistory, true); assert.equal(oldLink.frameIndex, 0);
assert(!('as_of' in oldLink) && !('dataset_id' in oldLink));
const oldExport = sanitizePayload(sanitizePayload({ destination: 'history', detail: 'history-old', data: {},
  workspaceScenes: { create: { detail: 'provinces', as_of: null, data: { 'USA-1': { fields: [{ k: 'a', v: 1 }] } } }, history: { detail: 'history-old' } } }));
assert.equal(oldExport.destination, 'create'); assert.equal(oldExport.detail, 'provinces'); assert.equal(oldExport.data['USA-1'].fields[0].v, '1');
assert.deepEqual(oldExport.workspaceScenes, {}); assert.equal(oldExport.retiredHistory, true);
const ordinary = sanitizePayload({ destination: 'create', detail: 'provinces', dataset_id: 'provinces', as_of: null, frameIndex: 2, data: {} });
assert.equal(ordinary.detail, 'provinces'); assert.equal(ordinary.frameIndex, 2); assert(!('retiredHistory' in ordinary));
console.log('PASS retired History links');

// Links come with the map, so anyone can write one. Only web addresses may be opened.
const linked = (url) => sanitizePayload({ sources: { series: { GDP: { kind: 'world-bank', code: 'X', url, termsUrl: url, apiUrl: url, licenseUrl: url } } } }).sources.series.GDP;
for (const bad of ['javascript:alert(1)', ' JavaScript:alert(1)', 'java\nscript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', 'http://a.example', '//a.example', 'https://', 7, {}]) {
  assert.deepEqual(linked(bad), { kind: 'world-bank', code: 'X', name: '' }, String(bad));
}
assert.equal(linked('https://data.worldbank.org/indicator/X').url, 'https://data.worldbank.org/indicator/X');
console.log('PASS addresses in a map that are not web addresses are dropped');
