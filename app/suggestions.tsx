"use client";
import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { MapPin, ArrowUpRight } from "lucide-react";
import { indexFor, matches } from "@/lib/suggestions";
import { parseCoordinates, type Place } from "@/lib/places";
import { cities, type City } from "@/lib/types";
import { useCity } from "./city";

export function useSuggestions(
  query: string,
  onSelect: (p: Place) => void,
  enabled = true,
  selectedCity?: City,
) {
  const ctx = useCity();
  const city = selectedCity ?? ctx.city;
  const name = cities[city].name;
  const [active, setActive] = useState(false);
  const [options, setOptions] = useState<Place[]>([]);
  const [index, highlight] = useState(-1);
  const id = useId();
  useEffect(() => {
    let ignore = false;
    setOptions([]);
    highlight(-1);
    if (
      !active ||
      !enabled ||
      query.trim().length < 2 ||
      parseCoordinates(query) ||
      /https?:|^#?CIV-/i.test(query)
    )
      return;
    indexFor(city).then((data) => {
      if (!ignore) setOptions(matches(data, query, city));
    });
    return () => {
      ignore = true;
    };
  }, [active, query, city, enabled]);
  const expanded = active && enabled && options.length > 0;
  function dismiss() {
    setActive(false);
    highlight(-1);
  }
  function choose(item: Place) {
    dismiss();
    onSelect(item);
  }
  function keyboard(e: KeyboardEvent<HTMLInputElement>) {
    if (!expanded || e.nativeEvent.isComposing) return false;
    const down = e.key === "ArrowDown";
    if (down || e.key === "ArrowUp") {
      const next =
        index < 0
          ? down
            ? 0
            : options.length - 1
          : (index + (down ? 1 : -1) + options.length) % options.length;
      highlight(next);
      document.getElementById(id + next)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && index >= 0) choose(options[index]);
    else if (e.key === "Escape") {
      dismiss();
      e.stopPropagation();
    } else return false;
    e.preventDefault();
    return true;
  }
  return {
    dismiss,
    keyboard,
    activate: () => setActive(true),
    inputProps: {
      role: "combobox",
      "aria-autocomplete": "list" as const,
      "aria-controls": expanded ? id : undefined,
      "aria-expanded": expanded,
      "aria-activedescendant": expanded && index >= 0 ? id + index : undefined,
      autoComplete: "off",
      onFocus: () => {
        setActive(true);
        if (enabled) void indexFor(city);
      },
      onBlur: dismiss,
    },
    menu: expanded && (
      <div
        className="suggest-list"
        id={id}
        role="listbox"
        aria-label={"Places in " + name}
      >
        {options.map((p, i) => (
          <button
            type="button"
            key={i}
            id={id + i}
            role="option"
            aria-selected={index === i}
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => choose(p)}
          >
            <MapPin size={17} />
            <span>
              <strong>{p.name}</strong>
              <small>{p.detail}</small>
            </span>
            <ArrowUpRight size={15} />
          </button>
        ))}
        <small className="credit">© OpenStreetMap contributors</small>
      </div>
    ),
  };
}
