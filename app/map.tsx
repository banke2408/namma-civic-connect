"use client";
import { useEffect, useRef, useState } from "react";
import { type Coords, type Report, statuses } from "@/lib/types";
import type { Map as LeafMap } from "leaflet";

type Props = {
  reports?: Report[];
  open?: (r: Report) => void;
  center?: Coords;
  point?: Coords;
  pick?: (pt: Coords) => void;
};
export default function CityMap({ reports, open, center, point, pick }: Props) {
  const canvas = useRef<HTMLDivElement>(null);
  const map = useRef<LeafMap | null>(null);
  const [failed, setFailed] = useState(false);
  const callbacks = useRef({ open, pick });
  callbacks.current = { open, pick };
  const key = JSON.stringify([
    reports?.map((r) => [r.id, r.status, r.point]),
    center,
    point,
  ]);
  useEffect(() => {
    let disposed = false;
    import("leaflet")
      .then((L) => {
        if (disposed || !canvas.current) return;
        const m = L.map(canvas.current, { scrollWheelZoom: false }).setView(
          point || center || [12.9716, 77.5946],
          point || center ? 15 : 11,
        );
        map.current = m;
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        })
          .on("tileload", () => setFailed(false))
          .on("tileerror", () => setFailed(true))
          .addTo(m);
        const icon = (s: number) =>
          L.divIcon({
            className: "marker s" + s,
            iconSize: [25, 25],
            iconAnchor: [12, 25],
          });
        if (pick) {
          m.on("click", (e) =>
            callbacks.current.pick?.([e.latlng.lat, e.latlng.lng]),
          );
          if (point) L.marker(point, { icon: icon(-1) }).addTo(m);
        }
        const bounds: Coords[] = [];
        reports?.forEach((r) => {
          if (!r.point) return;
          bounds.push(r.point);
          const label = document.createElement("strong");
          label.textContent = r.title;
          L.marker(r.point, {
            icon: icon(statuses.indexOf(r.status)),
            title: r.title,
            alt: r.title,
          })
            .addTo(m)
            .bindTooltip(label)
            .on("click", () => callbacks.current.open?.(r));
        });
        if (bounds.length)
          m.fitBounds(bounds, { padding: [30, 30], maxZoom: 15 });
        requestAnimationFrame(() => {
          if (!disposed) m.invalidateSize();
        });
      })
      .catch(() => setFailed(true));
    return () => {
      disposed = true;
      map.current?.remove();
      map.current = null;
    };
  }, [key]);
  return (
    <div className="map-shell">
      <div className={"map" + (pick ? " pick" : "")} ref={canvas} />
      {failed && (
        <p role="alert">
          Some map tiles could not load. Check your connection or use the list.
        </p>
      )}
    </div>
  );
}
