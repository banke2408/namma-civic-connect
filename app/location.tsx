"use client";
import { useEffect, useState, useRef } from "react";
import {
  LocateFixed,
  Search,
  MapPin,
  ExternalLink,
  Check,
  LoaderCircle,
} from "lucide-react";
import {
  coordinates,
  googleMaps,
  inCity,
  parseCoordinates,
  type Place,
} from "@/lib/places";
import type { Coords } from "@/lib/types";
import { Modal } from "./ui";
import { useCity } from "./city";
import { useSuggestions } from "./suggestions";
import CityMap from "./map";

export function GoogleLink({
  value,
  id,
  label = "Open in Google Maps",
}: {
  value: string | Coords;
  id?: string;
  label?: string;
}) {
  const { city } = useCity();
  return (
    <a
      className="link google-link"
      href={
        googleMaps(value, city) +
        (id ? "&query_place_id=" + encodeURIComponent(id) : "")
      }
      target="_blank"
      rel="noopener noreferrer"
    >
      {label}
      <ExternalLink size={14} />
    </a>
  );
}

export function PlaceSearch({
  onPlace,
  initialQuery = "",
  auto = false,
  onPending,
  onEdit,
}: {
  onPlace: (p: Place) => void;
  initialQuery?: string;
  auto?: boolean;
  onEdit?: () => void;
  onPending?: (active: boolean) => void;
}) {
  const { city, name: cityName } = useCity();
  const [query, type] = useState(initialQuery);
  const [results, setResults] = useState<Place[]>([]);
  const [busy, work] = useState("");
  const [error, warn] = useState("");
  const request = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const suggestions = useSuggestions(query, select);
  function reset() {
    request.current++;
    setResults([]);
    warn("");
    work("");
    onPending?.(false);
  }
  function select(p: Place) {
    suggestions.dismiss();
    reset();
    type(p.name || coordinates(p.point));
    onPlace(p);
  }
  function locate() {
    reset();
    if (!navigator.geolocation)
      return warn(
        "Location is unavailable. Search for a place or paste its coordinates.",
      );
    const id = request.current;
    work("gps");
    onPending?.(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (request.current !== id) return;
        const point: Coords = [coords.latitude, coords.longitude];
        reset();
        if (!inCity(point, city))
          return warn(
            "Your device reported a position outside " +
              cityName +
              ". Search or set the pin manually.",
          );
        select({
          point,
          name: "",
          area: "",
          detail: "Device location",
          accuracy: coords.accuracy,
        });
      },
      (e) => {
        if (request.current !== id) return;
        reset();
        warn(
          e.code === 1
            ? "Location permission was denied. Search or select a point manually."
            : "Couldn’t get a reliable position. Search or select a point manually.",
        );
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
    );
  }
  async function find() {
    suggestions.dismiss();
    reset();
    const q = query.trim();
    if (q.length < 3) {
      input.current?.focus();
      return warn("Type at least three characters.");
    }
    const point = parseCoordinates(q);
    if (point) {
      if (!inCity(point, city))
        return warn("Enter latitude, then longitude, within " + cityName + ".");
      select({ point, name: "", area: "", detail: "Pasted coordinates" });
      return;
    }
    if (/https?:\/\//i.test(q))
      return warn(
        "This link doesn’t contain a pin. Copy the latitude and longitude from Google Maps and paste them here.",
      );
    const id = request.current;
    work("search");
    onPending?.(true);
    try {
      const res = await fetch("/api/places", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q, city }),
      });
      const data = await res.json();
      if (request.current !== id) return;
      if (!res.ok) warn(data.error);
      else if (!data.places.length)
        warn(
          "No " +
            cityName +
            " matches. Try a nearby landmark or paste coordinates from Google Maps.",
        );
      else setResults(data.places);
    } catch {
      if (request.current === id)
        warn("Search unavailable. Paste coordinates or use the map.");
    } finally {
      if (request.current === id) {
        work("");
        onPending?.(false);
      }
    }
  }
  useEffect(() => {
    if (auto && initialQuery) void find();
    return () => {
      request.current++;
    };
  }, []);
  return (
    <div className="place-search">
      <div className="row place-line">
        {suggestions.menu}
        <input
          type="search"
          {...suggestions.inputProps}
          aria-label="Search locations"
          placeholder="Street, landmark or coordinates"
          value={query}
          ref={input}
          onChange={(e) => {
            type(e.target.value);
            reset();
            suggestions.activate();
            onEdit?.();
          }}
          onKeyDown={(e) => {
            if (suggestions.keyboard(e)) return;
            if (e.key === "Enter") {
              e.preventDefault();
              void find();
            }
          }}
        />
        <button
          className="primary"
          type="button"
          aria-label="Find location"
          onClick={find}
          disabled={!!busy}
        >
          {busy === "search" ? (
            <LoaderCircle size={18} className="spin" />
          ) : (
            <Search size={18} />
          )}
          <span>Find</span>
        </button>
      </div>
      <div className="between loc">
        <button
          className="link"
          type="button"
          disabled={!!busy}
          onClick={locate}
        >
          <LocateFixed size={16} />
          {busy === "gps" ? "Locating…" : "Use my location"}
        </button>
        <small>
          Search by{" "}
          <a href="https://photon.komoot.io/" target="_blank" rel="noreferrer">
            Photon
          </a>{" "}
          ·{" "}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
          >
            © OpenStreetMap
          </a>
        </small>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {error &&
        query.trim().length >= 3 &&
        !query.includes("://") &&
        !parseCoordinates(query) && (
          <GoogleLink value={query} label="Search Google Maps" />
        )}
      {results.length > 0 && (
        <div className="place-results" aria-label="Location results">
          {results.map((place, i) => (
            <button key={i} type="button" onClick={() => select(place)}>
              <MapPin size={18} />
              <span>
                <strong>{place.name}</strong>
                <small>{place.detail}</small>
                <small>{coordinates(place.point)}</small>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function PinPicker({
  existing,
  initialQuery,
  center,
  save,
  close,
  attach,
  googleFirst = false,
  pending = false,
}: {
  attach?: (id: string, q: string) => void;
  googleFirst?: boolean;
  existing?: Coords;
  initialQuery: string;
  center?: Coords;
  save: (place: Place) => void;
  close: () => void;
  pending?: boolean;
}) {
  const { city, name: cityName } = useCity();
  const [google, toggle] = useState(googleFirst);
  const [place, choose] = useState<Place | undefined>(
    existing ? { name: "", area: "", detail: "", point: existing } : undefined,
  );
  const [error, warn] = useState("");
  const [loading, wait] = useState(false);
  const map = useRef<HTMLDivElement>(null);
  function pick(point: Coords) {
    if (!inCity(point, city))
      return warn("Choose a spot within " + cityName + ".");
    warn("");
    choose({
      name: place?.name || "",
      area: place?.area || "",
      detail: "Manually positioned",
      point,
    });
  }
  return (
    <Modal wide title="Pin the issue location" close={close}>
      <div className="pin-picker">
        <SearchTabs
          google={google}
          toggle={(v) => {
            wait(false);
            toggle(v);
          }}
        />
        {google ? (
          <GoogleSearch initialQuery={initialQuery} attach={attach} />
        ) : (
          <>
            <PlaceSearch
              initialQuery={initialQuery}
              auto={!!initialQuery && !existing}
              onPending={wait}
              onEdit={() => choose(undefined)}
              onPlace={(p) => {
                warn("");
                choose(p);
                requestAnimationFrame(() =>
                  map.current?.scrollIntoView({ block: "nearest" }),
                );
              }}
            />
            <div ref={map}>
              <CityMap
                pick={pick}
                point={place?.point}
                accuracy={place?.accuracy}
                center={center}
              />
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              {place && (
                <div className="between pin-info">
                  <strong>{coordinates(place.point)}</strong>
                  <GoogleLink value={place.point} />
                </div>
              )}
              {place?.accuracy !== undefined && (
                <p className={place.accuracy > 50 ? "gps-warning" : ""}>
                  Device accuracy is about ±{Math.ceil(place.accuracy)} m.{" "}
                  {place.accuracy > 50 &&
                    "This is a broad estimate. Move the pin to the issue."}
                </p>
              )}
              <p>
                Zoom in, then tap or drag to mark the exact public spot. Anyone
                can see this pin.
              </p>
            </div>
            <div className="between">
              <button className="link" type="button" onClick={close}>
                Cancel
              </button>
              <button
                className="primary"
                type="button"
                disabled={
                  !place ||
                  loading ||
                  pending ||
                  !!error ||
                  (place.accuracy ?? 0) > 50
                }
                onClick={() => place && save(place)}
              >
                <Check size={17} />
                Use this pin
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

type GoogleResult = { id: string; name: string; detail: string };
export function GoogleSearch({
  initialQuery = "",
  attach,
}: {
  initialQuery?: string;
  attach?: (id: string, q: string) => void;
}) {
  const { city, name: cityName } = useCity();
  const [q, type] = useState(initialQuery);
  const [results, set] = useState<GoogleResult[]>([]);
  const [error, warn] = useState("");
  const [busy, work] = useState(false);
  const revision = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [cursor, highlight] = useState(-1);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      revision.current++;
    },
    [],
  );
  async function find(value = q) {
    clearTimeout(timer.current);
    const qText = value.trim();
    if (/https?:\/\//i.test(qText) || parseCoordinates(qText))
      return warn("Use Drop a pin for coordinates and map links.");
    const id = ++revision.current;
    set([]);
    warn("");
    if (qText.length < 3) return warn("Type at least three characters.");
    work(true);
    try {
      const response = await fetch("/api/google-places", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q: qText, city }),
      });
      const data = await response.json();
      if (id !== revision.current) return;
      if (!response.ok) warn(data.error);
      else if (!data.places?.length)
        warn("No matching places in " + cityName + ". Try another name.");
      else set(data.places);
    } catch {
      if (id === revision.current)
        warn("Search unavailable. Try the street map.");
    } finally {
      if (id === revision.current) work(false);
    }
  }
  return (
    <div className="place-search google-results">
      <div className="row">
        <input
          aria-label="Search Google Maps"
          type="search"
          placeholder="Street, address or place"
          value={q}
          maxLength={170}
          onChange={(e) => {
            revision.current++;
            clearTimeout(timer.current);
            highlight(-1);
            const value = e.target.value;
            type(value);
            if (value.trim().length >= 3)
              timer.current = setTimeout(() => void find(value), 450);
            warn("");
            set([]);
            work(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape" && (results.length || busy)) {
              e.preventDefault();
              e.stopPropagation();
              clearTimeout(timer.current);
              revision.current++;
              set([]);
              highlight(-1);
              work(false);
              return;
            }
            if (
              results.length &&
              (e.key === "ArrowDown" || e.key === "ArrowUp")
            ) {
              e.preventDefault();
              const next =
                (cursor +
                  (e.key === "ArrowDown" ? 1 : cursor < 0 ? 0 : -1) +
                  results.length) %
                results.length;
              highlight(next);
              e.currentTarget
                .closest(".place-search")
                ?.querySelectorAll(".google-result")
                [next]?.scrollIntoView({ block: "nearest" });
            }
            if (e.key === "Enter") {
              e.preventDefault();
              const item = results[cursor];
              if (item && attach) attach(item.id, q);
              else if (item)
                window.open(
                  googleMaps(item.name, city) +
                    "&query_place_id=" +
                    encodeURIComponent(item.id),
                  "_blank",
                  "noopener,noreferrer",
                );
              else void find();
            }
          }}
        />
        <button
          className="primary"
          aria-label="Find Google place"
          type="button"
          onClick={() => void find()}
          disabled={busy}
        >
          {busy ? (
            <LoaderCircle className="spin" size={18} />
          ) : (
            <Search size={18} />
          )}
          <span>Find</span>
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {results.length > 0 && (
        <div className="google-dropdown">
          {results.map((p, i) => (
            <div
              className={"google-result" + (cursor === i ? " highlighted" : "")}
              key={p.id}
            >
              <strong>{p.name}</strong>
              <small>{p.detail}</small>
              <div className="between">
                <GoogleLink
                  value={p.name}
                  id={p.id}
                  label="View on Google Maps"
                />
                {attach && (
                  <button
                    type="button"
                    className="link"
                    onClick={() => attach(p.id, q)}
                  >
                    Use this place
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      <span className="google-credit" translate="no">
        Google Maps
      </span>
      <p>
        {attach
          ? "Choose a named place to attach its Google Maps link. To mark a specific spot along a road, use the pin tab."
          : "Open a result in Google Maps to verify the location."}
      </p>
    </div>
  );
}

export function SearchTabs({
  google,
  toggle,
}: {
  google: boolean;
  toggle: (active: boolean) => void;
}) {
  return (
    <div className="switch place-tabs">
      <button
        type="button"
        onClick={() => toggle(false)}
        className={!google ? "chosen" : ""}
      >
        Drop a pin
      </button>
      <button
        type="button"
        onClick={() => toggle(true)}
        className={google ? "chosen" : ""}
      >
        Google Maps
      </button>
    </div>
  );
}
