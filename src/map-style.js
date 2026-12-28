// CivicLens map colours for MapLibre GL, on top of OpenFreeMap's free "positron" style.
// No API key and no billing. Keep the map credit visible.
//
//   import maplibregl from "maplibre-gl";
//   import "maplibre-gl/dist/maplibre-gl.css";
//   import { loadCivicStyle } from "./map-style.js";
//   const map = new maplibregl.Map({ container, style: await loadCivicStyle("en"), center: [77.0585, 28.583], zoom: 12.7 });

const C = {
  land: "#F0EDE8", homes: "#ECEAE3", building: "#E9E6E0", park: "#CADBB4", water: "#98C4DB",
  airport: "#E9E7E6", runway: "#DAD8D7", rail: "#CAC8C4", roadEdge: "#D2D4C8", road: "#FFFFFF",
  place: "#4A443A", roadName: "#6E675B", waterName: "#3F7488", halo: "#F8F6F2",
};

// Left out: road number shields, borders, ice, piers and country or state names.
const HIDE = /shield|boundary|ice|glacier|country|state|pier|disputed/;

export function civicStyle(base, lang = "en") {
  const style = structuredClone(base);
  style.layers = style.layers.filter((l) => !HIDE.test(l.id) && l.source !== "ne2_shaded");
  delete style.sources.ne2_shaded;

  for (const l of style.layers) {
    const id = l.id;
    l.paint = l.paint || {};
    if (l.type === "background") l.paint = { "background-color": C.land };
    else if (l.type === "fill") {
      const isPark = id === "park" || id === "landcover_wood";
      l.paint = {
        "fill-color": isPark ? C.park : id === "water" ? C.water : id === "landuse_residential" ? C.homes : id === "building" ? C.building : C.airport,
      };
      if (id === "landcover_wood") l.paint["fill-opacity"] = 0.5;
    } else if (l.type === "line") {
      l.paint["line-color"] =
        id === "waterway" ? C.water
        : /aeroway/.test(id) ? C.runway
        : /railway/.test(id) ? (/dash/.test(id) ? C.land : C.rail)
        : /casing/.test(id) ? C.roadEdge
        : C.road;
    } else if (l.type === "symbol") {
      l.layout = l.layout || {};
      delete l.layout["icon-image"];
      if (l.layout["text-field"]) {
        l.layout["text-field"] = lang === "hi"
          ? ["coalesce", ["get", "name:hi"], ["get", "name"]]
          : ["coalesce", ["get", "name:en"], ["get", "name:latin"], ["get", "name"]];
      }
      l.paint["text-color"] = /water/.test(id) ? C.waterName : /highway/.test(id) ? C.roadName : C.place;
      l.paint["text-halo-color"] = C.halo;
      l.paint["text-halo-width"] = 1.4;
    }
  }
  return style;
}

export async function loadCivicStyle(lang = "en") {
  const res = await fetch("https://tiles.openfreemap.org/styles/positron");
  if (!res.ok) throw new Error("Map style did not load: " + res.status);
  return civicStyle(await res.json(), lang);
}
