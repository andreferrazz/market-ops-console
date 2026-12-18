// Projects the world once, at authoring time, into plain SVG path strings.
// The browser then needs no projection library and no atlas: it draws paths.
// Run with `pnpm build:map` after changing the projection or the size.
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { geoArea, geoEqualEarth, geoPath } from "d3-geo";
import { feature } from "topojson-client";

const require = createRequire(import.meta.url);
const atlas = require("world-atlas/countries-110m.json");

const WIDTH = 960;
const HEIGHT = 470;
const ANTARCTICA = "010";

const countries = feature(atlas, atlas.objects.countries).features.filter(
  (f) => f.id !== ANTARCTICA,
);
const projection = geoEqualEarth().fitSize([WIDTH, HEIGHT], {
  type: "FeatureCollection",
  features: countries,
});
const path = geoPath(projection).digits(0);

// A country's mainland: its largest polygon. France's centre should be in
// France, not pulled across the Atlantic by French Guiana.
function mainland(f) {
  if (f.geometry.type !== "MultiPolygon") return f;
  const parts = f.geometry.coordinates.map((coordinates) => ({ type: "Polygon", coordinates }));
  parts.sort((a, b) => geoArea(b) - geoArea(a));
  return { type: "Feature", geometry: parts[0] };
}

const out = {
  width: WIDTH,
  height: HEIGHT,
  countries: countries
    .filter((f) => f.id !== undefined)
    .map((f) => ({
      id: String(f.id),
      name: f.properties.name,
      d: path(f),
      center: path.centroid(mainland(f)).map((n) => Math.round(n)),
      // [x0, y0, x1, y1] of the mainland, used to zoom the map to a region
      box: path
        .bounds(mainland(f))
        .flat()
        .map((n) => Math.round(n)),
    })),
};
writeFileSync(new URL("../src/data/world-map.json", import.meta.url), JSON.stringify(out));
console.log(`${out.countries.length} countries written`);
