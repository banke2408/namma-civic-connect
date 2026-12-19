"use client";
import { createPortal } from "react-dom";
import { useState, useEffect, useRef, type ReactNode } from "react";
import {
  ArrowDownWideNarrow,
  ArrowRight,
  Bell,
  Bookmark,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  ClipboardList,
  Copy,
  House,
  List,
  LoaderCircle,
  Map as MapIcon,
  MapPin,
  Plus,
  ScanSearch,
  Search,
  SlidersHorizontal,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import {
  categories,
  statuses,
  severities,
  age,
  code,
  cities,
  cityNames,
  cityFrom,
  type City,
  type Report,
  type Category,
  type Severity,
  type Status,
} from "@/lib/types";
import {
  ReportCard,
  Overview,
  Breakdown,
  Modal,
  Badge,
  type Actions,
} from "./ui";
import { ReportForm, Detail } from "./forms";
import { PlaceSearch, GoogleLink, GoogleSearch } from "./location";
import { coordinates, inCity, type Place } from "@/lib/places";
import { CityContext } from "./city";
import { useSuggestions } from "./suggestions";
import CityMap from "./map";
import { Chat } from "./chat";

type Page = "Community Feed" | "Dashboard" | "My Reports";
type Panel =
  | "report"
  | "track"
  | "success"
  | "detail"
  | "filters"
  | "profile"
  | "notifications"
  | "area"
  | "share"
  | "about"
  | "";
const nav = [
  ["Community Feed", House],
  ["Dashboard", ChartNoAxesCombined],
  ["My Reports", ClipboardList],
] as const;
const initial = {
  status: "" as Status | "",
  category: "" as Category | "",
  severity: "" as Severity | "",
  area: "",
  hide: false,
};
type Filter = typeof initial;
type Prefs = { name: string; saved: string[]; hide: boolean; seen: number };
const defaults: Prefs = { name: "", saved: [], hide: false, seen: 0 };
const orders = [
  "Newest",
  "Most upvoted",
  "Highest severity",
  "Recently updated",
  "Oldest",
];
function latest(r: Report) {
  return Math.max(
    r.created,
    r.comments.at(-1)?.time || 0,
    r.history.at(-1)?.time || 0,
  );
}
function sortOrder(a: Report, b: Report, order: string) {
  switch (order) {
    case orders[1]:
      return b.votes - a.votes;
    case orders[2]:
      return severities.indexOf(b.severity) - severities.indexOf(a.severity);
    case orders[3]:
      return latest(b) - latest(a);
    case orders[4]:
      return a.created - b.created;
    default:
      return b.created - a.created;
  }
}
function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="card empty">
      <Search size={28} />
      {children}
    </div>
  );
}
function linkTo(r: Report) {
  return location.origin + "/?city=" + r.city + "&issue=" + r.id;
}

export default function Home() {
  const [cityLoaded, loadedCity] = useState(false);
  const [city, setCity] = useState<City>("bengaluru");
  const info = cities[city];
  const [page, setPage] = useState<Page>("Community Feed");
  const [panel, setPanel] = useState<Panel>("");
  const [allReports, setReports] = useState<Report[]>([]);
  const reports = allReports.filter((r) => r.city === city);
  const [loading, load] = useState(true);
  const [failure, fail] = useState("");
  const [pending, busy] = useState(false);
  const [prefs, preferences] = useState(defaults);
  const [notice, notify] = useState("");
  const [filter, apply] = useState(initial);
  const [draft, edit] = useState(initial);
  const [search, query] = useState("");
  const [order, sort] = useState(orders[0]);
  const [map, showMap] = useState(false);
  const [focusPlace, focusOn] = useState<Place>();
  const [startPoint, startAt] = useState<Place>();
  const [mapQuery, setMapQuery] = useState("");
  const [limit, more] = useState(6);
  const [tab, selectTab] = useState("Submitted");
  const [selected, select] = useState("");
  const [track, setTrack] = useState("");
  const [trackError, setTrackError] = useState("");
  const [focus, comments] = useState(false);
  const [alias, rename] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const revision = useRef(0);
  const current = allReports.find((r) => r.id === selected);
  const community = page === "Community Feed";
  const personal = page === "My Reports";
  const residentReports = reports.filter(
    (r) => r.mine || prefs.saved.includes(r.id),
  );
  const notifications = [...residentReports].sort(
    (a, b) => latest(b) - latest(a),
  );
  const unread = notifications.some((r) => latest(r) > prefs.seen);
  function toast(value: string) {
    clearTimeout(timer.current);
    notify(value);
    timer.current = setTimeout(() => notify(""), 2900);
  }
  function savePrefs(changes: Partial<Prefs>) {
    const p = { ...prefs, ...changes };
    preferences(p);
    try {
      localStorage.setItem("namma-prefs", JSON.stringify(p));
    } catch {
      toast("Your browser blocked saving preferences.");
    }
  }
  function close() {
    setPanel("");
    if (location.search) history.replaceState(null, "", "/?city=" + city);
  }
  function switchCity(next: City) {
    go(page);
    setCity(next);
    history.replaceState(null, "", "/?city=" + next);
  }
  function open(r: Report, focusComments = false) {
    if (r.city !== city) {
      setCity(r.city);
      apply({ ...initial, hide: prefs.hide });
      showMap(false);
      setMapQuery("");
      focusOn(undefined);
      query("");
    }
    select(r.id);
    comments(focusComments);
    setPanel("detail");
    history.replaceState(null, "", "/?city=" + r.city + "&issue=" + r.id);
  }
  function go(p: Page, filters: Partial<Filter> = {}) {
    setPage(p);
    close();
    apply({ ...initial, hide: prefs.hide, ...filters });
    query("");
    sort(orders[0]);
    showMap(false);
    focusOn(undefined);
    setMapQuery("");
    more(6);
    selectTab("Submitted");
    window.scrollTo({ top: 0 });
  }
  function showFeed(partial: Partial<Filter>) {
    go("Community Feed", partial);
    requestAnimationFrame(() =>
      document
        .querySelector("#feed")
        ?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }
  function refresh(first = false) {
    const v = ++revision.current;
    fetch("/api/reports", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw Error(data.error);
        if (v !== revision.current) return;
        setReports(data.reports);
        fail("");
        if (first) {
          const target = new URLSearchParams(location.search).get("issue");
          if (target) {
            const r = data.reports.find(
              (item: Report) => item.id === code(target),
            );
            if (r) {
              setCity(r.city);
              open(r);
            } else {
              setTrack(target);
              setTrackError("Report not found. Check your tracking ID.");
              setPanel("track");
            }
          }
        }
      })
      .catch(() => {
        if (v === revision.current)
          fail("Couldn’t refresh issues. Please check your connection.");
      })
      .finally(() => load(false));
  }
  useEffect(() => {
    loadedCity(true);
    const fromURL = cityFrom(new URLSearchParams(location.search).get("city"));
    if (fromURL) setCity(fromURL);
    else
      try {
        setCity(cityFrom(localStorage.getItem("namma-city")) || "bengaluru");
      } catch {}
  }, []);
  useEffect(() => {
    if (!cityLoaded) return;
    document.title = "Namma Civic Connect | " + info.name;
    try {
      localStorage.setItem("namma-city", city);
    } catch {}
  }, [city, cityLoaded]);
  useEffect(() => {
    try {
      const p = {
        ...defaults,
        ...JSON.parse(localStorage.getItem("namma-prefs") || "{}"),
      };
      preferences(p);
      apply({ ...initial, hide: p.hide });
    } catch {}
    refresh(true);
    const t = setInterval(() => {
      if (!document.hidden) refresh();
    }, 45000);
    function visible() {
      if (!document.hidden) refresh();
    }
    document.addEventListener("visibilitychange", visible);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);
  async function send(data: object) {
    busy(true);
    revision.current++;
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ city, ...data }),
      });
      const result = await res.json();
      if (!res.ok) throw Error(result.error);
      revision.current++;
      setReports(result.reports);
      fail("");
      return result.newId as string | undefined;
    } finally {
      busy(false);
    }
  }
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast("Copied to clipboard");
    } catch {
      toast("Select the text to copy it manually.");
    }
  }
  const actions: Actions = {
    open,
    pending,
    saved: prefs.saved,
    save(r) {
      const saved = prefs.saved.includes(r.id);
      savePrefs({
        saved: saved
          ? prefs.saved.filter((id) => id !== r.id)
          : [...prefs.saved, r.id],
      });
      toast(saved ? "Bookmark removed" : "Saved to My Reports");
    },
    share(r) {
      select(r.id);
      setPanel("share");
    },
    vote(r) {
      send({ action: "vote", id: r.id, active: !r.voted }).catch((e) =>
        toast(e.message),
      );
    },
  };
  const visible = reports.filter((r) => !prefs.hide || !r.sample);
  const people = reports.filter((r) =>
    tab === "Submitted"
      ? r.mine
      : tab === "Saved"
        ? prefs.saved.includes(r.id)
        : r.voted,
  );
  const filtered = (personal ? people : visible)
    .filter(
      (r) =>
        (!filter.area || r.area === filter.area) &&
        (!filter.status || r.status === filter.status) &&
        (!filter.category || r.category === filter.category) &&
        (!filter.severity || r.severity === filter.severity) &&
        [r.title, r.description, r.id, r.landmark, r.area, r.category, r.status]
          .join(" ")
          .toUpperCase()
          .includes(code(search)),
    )
    .sort((a, b) => sortOrder(a, b, order));
  const locationOptions = Array.from(
    new Set([...Object.keys(info.areas), ...reports.map((r) => r.area)]),
  ).sort();
  const active = Object.entries(filter).filter(([k, v]) => k !== "hide" && !!v);
  const showProfile = () => {
    rename(prefs.name);
    setPanel("profile");
  };
  const showTrack = () => {
    setTrack("");
    setTrackError("");
    setPanel("track");
  };
  const showReport = () => {
    startAt(undefined);
    setPanel("report");
  };
  function findOnMap(place?: Place) {
    const q = place ? "" : search.trim();
    showFeed({});
    focusOn(place);
    setMapQuery(q);
    showMap(true);
  }
  function changeFilters(f: Filter) {
    apply(f);
    savePrefs({ hide: f.hide });
    more(6);
    close();
  }
  function clear() {
    apply({ ...initial, hide: prefs.hide });
    query("");
    more(6);
  }
  const statusPick = (s: Status | "") => showFeed({ status: s });
  const categoryPick = (c: Category) => showFeed({ category: c });
  const header = (
    <header>
      <div className="frame head-inner">
        <button className="brand" onClick={() => go("Community Feed")}>
          <img src="/mark.svg" alt="" />
          <span>
            <em>Namma</em> Civic Connect
          </span>
        </button>
        <nav>
          {nav.map(([p, Icon]) => (
            <button
              key={p}
              className={page === p ? "active" : ""}
              onClick={() => go(p)}
              aria-current={page === p ? "page" : undefined}
            >
              <Icon size={18} />
              {p}
            </button>
          ))}
        </nav>
        <div className="utilities">
          <a
            href="/staff"
            className="staff-entry"
            aria-label="Staff login"
            title="Staff login"
          >
            <ShieldCheck size={18} />
            <span>Staff login</span>
          </a>
          <button
            className="location"
            aria-label={"Choose city or area, " + info.name}
            onClick={() => setPanel("area")}
          >
            <MapPin size={18} />
            <span>{info.name}</span>
            <ChevronDown size={15} />
          </button>
          <button
            className="bell icon-button"
            aria-label="Notifications"
            onClick={() => {
              setPanel("notifications");
              savePrefs({ seen: Date.now() });
            }}
          >
            <Bell size={21} />
            {unread && <i />}
          </button>
          <button
            className="avatar"
            aria-label="Resident preferences"
            onClick={showProfile}
          >
            {prefs.name ? (
              prefs.name.slice(0, 1).toUpperCase()
            ) : (
              <UserRound size={21} />
            )}
          </button>
        </div>
      </div>
    </header>
  );
  const hero = (
    <section className="hero">
      <img
        className="city"
        src={"/" + city + ".webp"}
        alt={info.art}
        fetchPriority="high"
      />
      <div className="hero-content">
        <h1>
          Your city. <em>Your voice.</em>
        </h1>
        <p>Report local issues and track fixes across {info.name}.</p>
        <div className="row">
          <button className="primary" onClick={showReport}>
            <Plus size={21} />
            Report an Issue
          </button>
          <button className="secondary" onClick={showTrack}>
            <ScanSearch size={19} />
            Track Issue
          </button>
        </div>
      </div>
    </section>
  );
  const suggestions = useSuggestions(search, findOnMap, community, city);
  const controls = (
    <>
      <div className="feed-head between">
        <h2>{personal ? "My Reports" : "Community Feed"}</h2>
        <div className="switch">
          <button
            className={!map ? "chosen" : ""}
            onClick={() => showMap(false)}
          >
            <List size={17} />
            List
          </button>
          <button className={map ? "chosen" : ""} onClick={() => showMap(true)}>
            <MapIcon size={17} />
            Map
          </button>
        </div>
      </div>
      {personal && (
        <div className="mytabs">
          {["Submitted", "Saved", "Upvoted"].map((t) => (
            <button
              key={t}
              className={tab === t ? "chosen" : ""}
              onClick={() => {
                selectTab(t);
                clear();
              }}
            >
              {t}
            </button>
          ))}
        </div>
      )}
      <div className="search-row">
        <div className="search">
          <Search size={19} />
          {suggestions.menu}
          <input
            {...suggestions.inputProps}
            type="search"
            placeholder="Search issues, area or ID…"
            aria-label="Search issues"
            onKeyDown={(e) => {
              if (suggestions.keyboard(e)) return;
              if (
                e.key === "Enter" &&
                search.trim().length >= 3 &&
                !filtered.length &&
                community
              )
                findOnMap();
            }}
            value={search}
            onChange={(e) => {
              query(e.target.value);
              suggestions.activate();
              more(6);
            }}
          />
        </div>
        <button
          className={"control" + (active.length ? " marked" : "")}
          onClick={() => {
            edit(filter);
            setPanel("filters");
          }}
          aria-label="Filters"
        >
          <SlidersHorizontal size={17} />
          <span>Filters</span>
          {active.length || ""}
        </button>
        <label className="control sort">
          <ArrowDownWideNarrow size={18} />
          <span>{order}</span>
          <ChevronDown size={15} />
          <select
            aria-label="Sort reports"
            value={order}
            onChange={(e) => {
              sort(e.target.value);
              more(6);
            }}
          >
            {orders.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
      </div>
      {community && search.trim().length >= 3 && !/^#?CIV-/i.test(search) && (
        <button className="link find-on-map" onClick={() => findOnMap()}>
          <MapPin size={16} />
          Find “{search.trim().slice(0, 48)}” on the map
        </button>
      )}
      {!!active.length && (
        <div className="tags">
          {active.map(([k, v]) => (
            <button key={k} onClick={() => apply({ ...filter, [k]: "" })}>
              {v} <X size={14} />
            </button>
          ))}
          <button className="link" onClick={clear}>
            Clear all
          </button>
        </div>
      )}
    </>
  );
  const list = loading ? (
    <div className="card empty">
      <LoaderCircle className="spin" />
      Loading issues…
    </div>
  ) : map ? (
    <div className="card map-card">
      <PlaceSearch
        key={city + mapQuery}
        initialQuery={mapQuery}
        auto={!!mapQuery}
        onEdit={() => focusOn(undefined)}
        onPlace={focusOn}
      />
      {focusPlace && (
        <div className="map-focus">
          <div className="between">
            <strong>{focusPlace.name || coordinates(focusPlace.point)}</strong>
            <button
              className="icon-button"
              aria-label="Clear map location"
              onClick={() => focusOn(undefined)}
            >
              <X size={17} />
            </button>
          </div>
          {focusPlace.accuracy !== undefined && (
            <p>Device accuracy ±{Math.ceil(focusPlace.accuracy)} m.</p>
          )}
          <p>Drag the purple pin or tap the map to refine the location.</p>
          <div className="between pin-info">
            <GoogleLink value={focusPlace.point} />
            <button
              className="link"
              disabled={(focusPlace.accuracy ?? 0) > 50}
              onClick={() => {
                startAt(focusPlace);
                setPanel("report");
              }}
            >
              <Plus size={16} />
              Report here
            </button>
          </div>
        </div>
      )}
      <CityMap
        reports={filtered}
        open={open}
        point={focusPlace?.point}
        accuracy={focusPlace?.accuracy}
        pick={
          focusPlace
            ? (point) => {
                if (!inCity(point, city))
                  return toast("Choose a location within " + info.name + ".");
                focusOn({ ...focusPlace, point, accuracy: undefined });
              }
            : undefined
        }
      />
      <div className="map-info">
        {statuses.map((s) => (
          <Badge key={s} status={s} />
        ))}
      </div>
      <p>
        {filtered.length
          ? "Pins show selected spots. Dashed circles show approximate areas. Select a marker for details."
          : "No matching reports. You can still search the map."}
      </p>
      {filtered.some((r) => !r.point) && (
        <details className="unmapped">
          <summary>
            Reports without map pins ({filtered.filter((r) => !r.point).length})
          </summary>
          {filtered
            .filter((r) => !r.point)
            .map((r) => (
              <button className="link" key={r.id} onClick={() => open(r)}>
                {r.title}
              </button>
            ))}
        </details>
      )}
    </div>
  ) : !filtered.length ? (
    <Empty>
      <h3>
        {personal && !people.length
          ? "No " + tab.toLowerCase() + " reports yet"
          : "No matching issues"}
      </h3>
      {search || active.length ? (
        <button className="link" onClick={clear}>
          Clear search and filters
        </button>
      ) : personal ? (
        <>
          <p>
            {tab === "Submitted"
              ? "Issues you report in this browser will appear here."
              : tab === "Saved"
                ? "Bookmark an issue to follow updates here."
                : "Upvote reports to show your support."}
          </p>
          <button
            className="primary"
            onClick={
              tab === "Submitted" ? showReport : () => go("Community Feed")
            }
          >
            {tab === "Submitted" ? "Report an Issue" : "Explore community feed"}
          </button>
        </>
      ) : (
        <>
          <p>Be the first to report an issue in your area.</p>
          <button className="primary" onClick={showReport}>
            Report an Issue
          </button>
          {prefs.hide && (
            <button
              className="link"
              onClick={() => changeFilters({ ...filter, hide: false })}
            >
              Show sample reports
            </button>
          )}
        </>
      )}
    </Empty>
  ) : (
    <>
      {filtered.slice(0, limit).map((r) => (
        <ReportCard key={r.id} r={r} actions={actions} />
      ))}
      {limit < filtered.length && (
        <button className="secondary more" onClick={() => more(limit + 6)}>
          Load more issues <ChevronDown size={17} />
        </button>
      )}
    </>
  );
  return (
    <CityContext.Provider value={city}>
      {header}
      <main className="frame">
        {community && hero}
        {failure && (
          <div className="warning">
            {failure} <button onClick={() => refresh(true)}>Retry</button>
          </div>
        )}
        {page === "Dashboard" ? (
          <section className="dash">
            <div className="between">
              <h1>City Dashboard</h1>
              <button
                className="secondary"
                onClick={() => go("Community Feed")}
              >
                Community Feed <ArrowRight size={17} />
              </button>
            </div>
            <p>Across {info.name} · Refreshes every 45 seconds</p>
            <label className="check">
              <input
                type="checkbox"
                checked={!prefs.hide}
                onChange={() => changeFilters({ ...filter, hide: !prefs.hide })}
              />
              Include fictional sample reports
            </label>
            <div className="dash-grid">
              <div>
                <Overview reports={visible} view={statusPick} />
                <section className="card priority">
                  <h3>Open Issues by Severity</h3>
                  {[...severities].reverse().map((s) => (
                    <button
                      key={s}
                      onClick={() => showFeed({ severity: s, status: "Open" })}
                    >
                      {s}
                      <span>
                        {
                          visible.filter(
                            (r) => r.severity === s && r.status === "Open",
                          ).length
                        }{" "}
                        open <ArrowRight size={15} />
                      </span>
                    </button>
                  ))}
                </section>
              </div>
              <Breakdown reports={visible} filter={categoryPick} full />
            </div>
            <h2>Most Supported Issues</h2>
            <div className="report-list">
              {visible
                .filter((r) => r.status !== "Resolved")
                .sort((a, b) => b.votes - a.votes)
                .slice(0, 3)
                .map((r) => (
                  <ReportCard key={r.id} r={r} actions={actions} />
                ))}
            </div>
            {!visible.some((r) => r.status !== "Resolved") && (
              <p>No outstanding reports.</p>
            )}
          </section>
        ) : (
          <div className={"columns" + (personal ? " personal" : "")} id="feed">
            <section className="feed">
              {controls}
              <div className="report-list">{list}</div>
            </section>
            <aside className="side">
              {personal && (
                <div className="card tip stack">
                  <h3>
                    <ClipboardList size={20} />
                    Your activity
                  </h3>
                  <p>
                    Reports, votes and bookmarks are linked to this browser.
                    Keep the tracking ID to look up an issue anywhere.
                  </p>
                  <button className="primary" onClick={showReport}>
                    <Plus size={18} />
                    Report an Issue
                  </button>
                  <button className="secondary" onClick={showTrack}>
                    Track Issue
                  </button>
                </div>
              )}
              <Overview
                reports={visible}
                view={statusPick}
                go={() => go("Dashboard")}
              />
              <Breakdown reports={visible} filter={categoryPick} />
              <button
                className="samples"
                onClick={() => changeFilters({ ...filter, hide: !prefs.hide })}
              >
                {prefs.hide
                  ? "Show fictional sample reports"
                  : "Includes fictional samples · Hide samples"}
              </button>
            </aside>
          </div>
        )}
        <footer>
          Independent community project · {info.name}{" "}
          <a className="link" href="/staff">
            Staff login
          </a>
          <button className="link" onClick={() => setPanel("about")}>
            About & Privacy
          </button>
        </footer>
      </main>
      <Chat
        key={city}
        report={showReport}
        track={showTrack}
        reports={allReports}
      />
      {panel === "report" && (
        <ReportForm
          startingPlace={startPoint}
          close={close}
          reports={reports}
          name={prefs.name}
          area={filter.area}
          send={send}
          actions={actions}
          done={(id) => {
            select(id);
            setPanel("success");
          }}
        />
      )}
      {panel === "detail" && current && (
        <Detail
          r={current}
          close={close}
          focusComments={focus}
          actions={actions}
          send={send}
          name={prefs.name}
          copy={copy}
        />
      )}
      {panel === "success" && current && (
        <Modal close={close} title="Issue Reported">
          <div className="stack success">
            <span>
              <Check size={28} />
            </span>
            <h2>Thanks for speaking up!</h2>
            <p>
              Your report is on the community feed. Save this tracking ID to
              check progress from any device.
            </p>
            <button className="code" onClick={() => copy("#" + current.id)}>
              #{current.id}
              <Copy size={18} />
            </button>
            <button className="primary" onClick={() => open(current)}>
              View Report <ArrowRight size={17} />
            </button>
            <small>
              Return in this browser to review the fix and verify it or reopen
              the issue.
            </small>
          </div>
        </Modal>
      )}
      {panel === "track" && (
        <Modal close={close} title="Track Issue">
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const match = allReports.find(
                (r) =>
                  r.id === code(track) ||
                  r.id.split("-").at(-1) === track.trim(),
              );
              if (match) open(match);
              else
                setTrackError(
                  "Report not found. Check the tracking ID and try again.",
                );
            }}
          >
            <p>
              Enter the tracking ID you received when you submitted your report.
            </p>
            <label>
              Tracking ID
              <input
                required
                autoFocus
                placeholder="#CIV-2026-XXXX"
                value={track}
                onChange={(e) => {
                  setTrack(e.target.value);
                  setTrackError("");
                }}
              />
            </label>
            {trackError && (
              <p role="alert" className="error">
                {trackError}
              </p>
            )}
            <button className="primary" disabled={loading}>
              <ScanSearch size={18} />
              Track Issue
            </button>
            <button
              type="button"
              className="link"
              onClick={() => go("My Reports")}
            >
              Find an ID in My Reports <ArrowRight size={15} />
            </button>
          </form>
        </Modal>
      )}
      {panel === "share" && current && (
        <Modal title="Share Issue" close={close}>
          <div className="stack">
            <h3>{current.title}</h3>
            <input
              readOnly
              aria-label="Report link"
              onFocus={(e) => e.target.select()}
              value={linkTo(current)}
            />
            <button className="primary" onClick={() => copy(linkTo(current))}>
              <Copy size={16} />
              Copy link
            </button>
            <button className="link" onClick={() => open(current)}>
              View report
            </button>
          </div>
        </Modal>
      )}
      {panel === "filters" && (
        <Modal title="Filter Issues" close={close}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              changeFilters(draft);
            }}
          >
            <label>
              Status
              <select
                value={draft.status}
                onChange={(e) =>
                  edit({ ...draft, status: e.target.value as Filter["status"] })
                }
              >
                <option value="">All statuses</option>
                {statuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Category
              <select
                value={draft.category}
                onChange={(e) =>
                  edit({
                    ...draft,
                    category: e.target.value as Filter["category"],
                  })
                }
              >
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Severity
              <select
                value={draft.severity}
                onChange={(e) =>
                  edit({
                    ...draft,
                    severity: e.target.value as Filter["severity"],
                  })
                }
              >
                <option value="">All levels</option>
                {severities.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Ward or area
              <select
                value={draft.area}
                onChange={(e) => edit({ ...draft, area: e.target.value })}
              >
                <option value="">All of {info.name}</option>
                {locationOptions.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
            {!personal && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={draft.hide}
                  onChange={(e) => edit({ ...draft, hide: e.target.checked })}
                />
                Hide fictional sample reports
              </label>
            )}
            <div className="between">
              <button
                type="button"
                className="link"
                onClick={() => edit({ ...initial, hide: prefs.hide })}
              >
                Reset filters
              </button>
              <button className="primary">Apply Filters</button>
            </div>
          </form>
        </Modal>
      )}
      {panel === "area" && (
        <Modal title="City & Neighborhood" close={close}>
          <div className="city-options">
            {cityNames.map((id) => (
              <button
                key={id}
                onClick={() => switchCity(id)}
                aria-pressed={city === id}
              >
                <img src={"/" + id + ".webp"} alt="" />
                <span>
                  {cities[id].name}
                  <small>{cities[id].alias}</small>
                </span>
                {city === id && <Check size={16} />}
              </button>
            ))}
          </div>
          <h3 className="area-heading">Find a place in {info.name}</h3>
          <PlaceSearch onPlace={findOnMap} />
          <details className="more-search">
            <summary>Search Google Maps</summary>
            <GoogleSearch />
          </details>
          <h3 className="area-heading">Filter by area</h3>
          <div className="areas">
            {["", ...locationOptions].map((a) => (
              <button key={a} onClick={() => showFeed({ area: a })}>
                <MapPin size={16} />
                {a || "All of " + info.name}
                {a === filter.area && <Check size={17} />}
              </button>
            ))}
          </div>
        </Modal>
      )}
      {panel === "profile" && (
        <Modal title="Resident Preferences" close={close}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              savePrefs({ name: alias.trim() });
              close();
              toast("Preferences saved");
            }}
          >
            <label>
              Public display name
              <input
                placeholder="Anonymous"
                value={alias}
                maxLength={50}
                onChange={(e) => rename(e.target.value)}
              />
            </label>
            <p>
              This name appears on your comments and non-anonymous reports.
              Leave it blank to comment anonymously.
            </p>
            <button className="primary">Save Preferences</button>
            <a className="row link" href="/staff">
              <ShieldCheck size={17} />
              Staff login
            </a>
            <button
              type="button"
              className="link"
              onClick={() => {
                go("My Reports");
                selectTab("Saved");
              }}
            >
              <Bookmark size={16} />
              Saved issues
            </button>
            <button
              type="button"
              className="link"
              onClick={() => setPanel("about")}
            >
              About & Privacy
            </button>
          </form>
        </Modal>
      )}
      {panel === "notifications" && (
        <Modal title="Notifications" close={close}>
          <div className="stack">
            <p>Latest activity on your submitted and saved reports.</p>
            {!notifications.length ? (
              <div className="empty">
                <Bell />
                <strong>You’re all caught up</strong>
                <p>Bookmark issues to follow their updates.</p>
              </div>
            ) : (
              notifications.map((r) => (
                <button
                  key={r.id}
                  className="alert-item"
                  onClick={() => open(r)}
                >
                  <strong>{r.title}</strong>
                  <span>
                    {r.status} · {r.comments.length} comments · {age(latest(r))}
                  </span>
                </button>
              ))
            )}
          </div>
        </Modal>
      )}
      {panel === "about" && (
        <Modal title="About & Privacy" close={close}>
          <div className="stack">
            <p>
              Namma Civic Connect is an independent community board for
              Bengaluru and Kalaburagi, Karnataka. Posting here doesn’t notify
              government agencies or emergency services. Assigned officers and
              the super admin can post status updates. The original reporter can
              verify or reopen a resolution.
            </p>
            <p>
              Street suggestions use a local OpenStreetMap index. Find sends
              your query to Photon. Google Maps suggestions send typed searches
              to Google. GPS is requested only when you choose it. A submitted
              pin or Google place link is public.{" "}
              <a
                href="https://policies.google.com/privacy"
                target="_blank"
                rel="noreferrer"
              >
                Google Privacy Policy
              </a>{" "}
              ·{" "}
              <a
                href="https://maps.google.com/help/terms_maps/"
                target="_blank"
                rel="noreferrer"
              >
                Google Maps Terms
              </a>
            </p>
            <p>
              Reports, locations, photos, public names and comments are visible
              to everyone. Anonymous reports omit your name. A browser cookie
              associates submissions and votes with this device for up to a
              year. Clearing site data removes your access to verification and
              saved reports.
            </p>
            <p>
              Google Gemini processes chat messages. Staff can also ask Gemini
              to analyze report titles, descriptions and recent comments. Avoid
              private information. Entries marked Sample are fictional and can
              be hidden in Filters.
            </p>
          </div>
        </Modal>
      )}
      {notice &&
        createPortal(
          <div className="toast" role="status">
            {notice}
          </div>,
          document.querySelector("dialog[open]") || document.body,
        )}
    </CityContext.Provider>
  );
}
