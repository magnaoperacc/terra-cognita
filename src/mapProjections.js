import { geoEquirectangular, geoMercator, geoNaturalEarth1, geoPath } from 'd3-geo';
import { geoRobinson, geoWinkel3, geoVanDerGrinten } from 'd3-geo-projection';

export const PROJECTIONS = {
  equirectangular: { label: 'Equirectangular', make: geoEquirectangular },
  mercator: { label: 'Mercator', make: geoMercator },
  naturalEarth: { label: 'Natural Earth', make: geoNaturalEarth1 },
  robinson: { label: 'Robinson', make: geoRobinson },
  winkel3: { label: 'Winkel Tripel', make: geoWinkel3 },
  vanDerGrinten: { label: 'Van der Grinten', make: geoVanDerGrinten }
};
export const SPHERE = { type: 'Sphere' };
// Nominal surface area of the spherical Earth used for a global pixel budget.
export const EARTH_KM2 = 4 * Math.PI * 6371.0088 ** 2;
export function qualityValue(value) { return Math.max(1, Math.min(1000, Number(value) || 20)); }
export function exportProjection(id, km2PerPixel = 20, centralMeridian = 0) {
  const quality = qualityValue(km2PerPixel);
  const projection = (PROJECTIONS[id] || PROJECTIONS.naturalEarth).make()
    .rotate([-centralMeridian, 0]).scale(150).translate([0, 0]);
  const path = geoPath(projection);
  // Refine after rescaling because adaptive curve sampling changes with scale.
  projection.precision(0.05 + (quality-1)/999 * 0.95);
  for(let i=0;i<3;i++) projection.scale(projection.scale()*Math.sqrt(EARTH_KM2/quality/path.area(SPHERE)));
  const [[x0,y0],[x1,y1]]=path.bounds(SPHERE);
  const width=Math.ceil(x1-x0),height=Math.ceil(y1-y0);
  projection.translate([-x0,-y0]);
  return { projection, width, height, quality };
}

// Dataset polygons close at ±180° for GeoJSON. Those closure edges are not
// political borders or coastlines and must not move into Russia with the seam.
export function geographicBorders(features) {
  const coordinates=[];
  for(const feature of features) {
    const g=feature.geometry;
    const polygons=g?.type==='MultiPolygon' ? g.coordinates : g?.type==='Polygon' ? [g.coordinates] : [];
    for(const polygon of polygons) for(const ring of polygon) {
      let line=[];
      for(let i=1;i<ring.length;i++) {
        const a=ring[i-1],b=ring[i];
        const seam=Math.abs(Math.abs(a[0])-180)<1e-5 && Math.abs(Math.abs(b[0])-180)<1e-5;
        const pole=Math.abs(a[1])>89.9999 && Math.abs(b[1])>89.9999;
        if(seam||pole) {if(line.length>1) coordinates.push(line);line=[];}
        else {if(!line.length) line.push(a);line.push(b);}
      }
      if(line.length>1) coordinates.push(line);
    }
  }
  return {type:'MultiLineString',coordinates};
}
