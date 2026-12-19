"use client";
import { useEffect, useRef, useState } from "react";
import { type Coords, type Report, statuses } from "@/lib/types";
import type { Map as LeafMap } from "leaflet";
import { useCity } from "./city";
import { inCity } from "@/lib/places";

type Props = {
  reports?: Report[];
  open?: (r: Report) => void;
  center?: Coords;
  point?: Coords;
  accuracy?: number;
  pick?: (pt: Coords) => void;
};
export default function CityMap({
  reports,
  open,
  center,
  point,
  accuracy,
  pick,
}: Props) {
  const { city, center: cityCenter, zoom } = useCity();
  const canvas = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [instance, setInstance] = useState<{
    map: LeafMap;
    L: typeof import("leaflet");
  } | null>(null);
  const callbacks = useRef({ open, pick, reports });
  callbacks.current = { open, pick, reports };
  const key = JSON.stringify([
    reports?.map((r) => [r.id, r.status, r.point, r.approximate]),
    center,
    point,
    accuracy,
  ]);
  const adjusted = useRef(false);
  useEffect(() => {
    let disposed = false;
    let m: LeafMap | undefined;
    let observer: ResizeObserver | undefined;
    import("leaflet")
      .then((L) => {
        if (disposed || !canvas.current) return;
        const map = L.map(canvas.current, {
          scrollWheelZoom: false,
          zoomAnimation: false,
          markerZoomAnimation: false,
        }).setView(cityCenter, zoom);
        m = map;
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        })
          .on("tileload", () => setFailed(false))
          .on("tileerror", () => setFailed(true))
          .addTo(map);
        observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
        observer.observe(canvas.current);
        map.on("click", (e) => {
          if (!callbacks.current.pick) return;
          const pt: Coords = [e.latlng.lat, e.latlng.lng];
          adjusted.current = inCity(pt, city);
          callbacks.current.pick(pt);
        });
        setInstance({ map, L });
      })
      .catch(() => setFailed(true));
    return () => {
      disposed = true;
      observer?.disconnect();
      m?.remove();
    };
  }, [city]);
  useEffect(() => {
    if (!instance) return;
    const { map, L } = instance;
    const layer = L.layerGroup().addTo(map);
    const icon = (s: number) =>
      L.divIcon({
        className: "pin-shell s" + s,
        html: '<span class="marker"></span>',
        iconSize: [28, 34],
        iconAnchor: [14, 34],
        tooltipAnchor: [0, -30],
      });
    const locations: Coords[] = [];
    reports?.forEach((r) => {
      if (!r.point) return;
      locations.push(r.point);
      const label = document.createElement("strong");
      label.textContent = r.title + (r.approximate ? " · Area only" : "");
      const status = statuses.indexOf(r.status);
      const marker = r.approximate
        ? L.circleMarker(r.point, {
            bubblingMouseEvents: false,
            radius: 11,
            weight: 2,
            fillOpacity: 0.23,
            dashArray: "4 3",
            className: "area-marker s" + status,
          })
        : L.marker(r.point, {
            icon: icon(status),
            title: r.title,
            alt: r.title,
          });
      marker
        .addTo(layer)
        .bindTooltip(label)
        .on("click", () => {
          callbacks.current.open?.(
            callbacks.current.reports?.find((item) => item.id === r.id) ?? r,
          );
        });
    });
    if (point) {
      if (accuracy && accuracy > 0)
        L.circle(point, {
          radius: accuracy,
          color: "#5837e8",
          fillOpacity: 0.1,
          weight: 1,
          interactive: false,
        }).addTo(layer);
      const pin = L.marker(point, {
        icon: icon(-1),
        title: pick ? "Drag to adjust the pin" : "Search location",
        draggable: !!pick,
        zIndexOffset: 1000,
        autoPan: true,
      }).addTo(layer);
      pin.on("dragend", () => {
        const pos = pin.getLatLng();
        const pt: Coords = [pos.lat, pos.lng];
        adjusted.current = inCity(pt, city);
        if (!adjusted.current) pin.setLatLng(point);
        callbacks.current.pick?.(pt);
      });
      if (!adjusted.current)
        map.setView(point, accuracy && accuracy > 150 ? 15 : 18, {
          animate: false,
        });
      else if (map.getZoom() < 17) map.setView(point, 17, { animate: false });
    } else if (center) map.setView(center, 15, { animate: false });
    else if (locations.length === 1)
      map.setView(
        locations[0],
        reports?.some((r) => r.point && r.approximate) ? 14 : 18,
        { animate: false },
      );
    else if (locations.length)
      map.fitBounds(locations, {
        padding: [32, 36],
        maxZoom: 17,
        animate: false,
      });
    else map.setView(cityCenter, zoom, { animate: false });
    adjusted.current = false;
    return () => {
      layer.remove();
    };
  }, [instance, key]);
  return (
    <div className="map-shell">
      <div
        className={"map" + (pick && !reports ? " pick" : "")}
        aria-label={pick ? "Pick an issue location" : "Issue map"}
        ref={canvas}
      />
      {failed && (
        <p role="alert">
          Some map tiles could not load. Check your connection or open Google
          Maps.
        </p>
      )}
    </div>
  );
}
