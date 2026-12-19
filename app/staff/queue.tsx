import { useState } from "react";
import {
  ArrowBigUp,
  ArrowRight,
  Check,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  ImagePlus,
  MapPin,
  MessageSquare,
  Search,
  Sparkles,
  UserRoundCheck,
  X,
} from "lucide-react";
import { cities, statuses, stamp, age, type Status } from "@/lib/types";
import { googleMaps } from "@/lib/places";
import { activeIn, type Ticket, type Brief } from "@/lib/team";
import { compress } from "@/lib/compress";
import { Badge, CategoryIcon, Modal } from "../ui";
import type { Controls } from "./portal";

type View = Controls & { ticket: Ticket };
function Assign({ ticket: r, desk, busy, submit }: View) {
  const officers = desk.team.filter(
    (o) => o.role === "officer" && activeIn(o, r.city),
  );
  const [chosen, set] = useState(r.officer || "");
  return (
    <form
      className="stack staff-box"
      onSubmit={(e) => {
        e.preventDefault();
        submit(
          {
            action: "assign",
            id: r.id,
            officer: chosen || null,
            previous: r.officer ?? null,
          },
          chosen ? "Officer assigned" : "Assignment removed",
        );
      }}
    >
      <label>
        Assigned officer
        <select value={chosen} onChange={(e) => set(e.target.value)}>
          <option value="">Unassigned</option>
          {officers.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name} · @{o.username}
            </option>
          ))}
        </select>
      </label>
      {officers.length === 0 && (
        <p>Activate an officer in Team before assigning this issue.</p>
      )}
      <button
        className="primary"
        disabled={busy || (r.officer || "") === chosen}
      >
        <UserRoundCheck size={17} />
        {chosen ? "Assign officer" : "Remove assignment"}
      </button>
    </form>
  );
}

function Progress({ ticket: r, desk, busy, submit }: View) {
  const [status, choose] = useState<Status>(
    r.status === "Open" ? "In Progress" : r.status,
  );
  const [note, type] = useState("");
  const [photo, attach] = useState("");
  const [loading, wait] = useState(false);
  const [error, warn] = useState("");
  const requiresPhoto = status === "Resolved";
  return (
    <form
      className="stack staff-box"
      onSubmit={async (e) => {
        e.preventDefault();
        await submit(
          {
            action: "status",
            id: r.id,
            note,
            status,
            previous: r.history.at(-1)?.time,
            proof: requiresPhoto ? photo : undefined,
          },
          "Public update posted",
        );
      }}
    >
      <h3>Post a public update</h3>
      <label>
        New status
        <select
          value={status}
          onChange={(e) => choose(e.target.value as Status)}
        >
          {statuses.map(
            (s) =>
              (s !== "Open" || desk.user.role === "super") && (
                <option key={s}>{s}</option>
              ),
          )}
        </select>
      </label>
      <label>
        Work note
        <textarea
          value={note}
          minLength={3}
          required
          maxLength={300}
          placeholder="Describe what was checked or repaired"
          onChange={(e) => type(e.target.value)}
        />
      </label>
      {requiresPhoto && (
        <>
          {photo ? (
            <div className="between">
              <img className="staff-thumb" src={photo} alt="Proof preview" />
              <button type="button" className="link" onClick={() => attach("")}>
                <X size={15} />
                Remove photo
              </button>
            </div>
          ) : (
            <label>
              <span className="row">
                <ImagePlus size={17} />
                Resolution photo (required)
              </span>
              <input
                type="file"
                required
                disabled={loading}
                accept="image/png,image/jpeg,image/webp"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  e.target.value = "";
                  wait(true);
                  warn("");
                  try {
                    attach(await compress(file));
                  } catch {
                    warn("Choose a valid JPEG, WebP or PNG photo under 12 MB.");
                  } finally {
                    wait(false);
                  }
                }}
              />
            </label>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <small>
            Proof photos are public. Avoid faces, number plates and personal
            details.
          </small>
        </>
      )}
      {!!r.verifiedAt && (
        <p>
          This issue is verified. Posting a new update clears that confirmation.
        </p>
      )}
      <button
        className="primary"
        disabled={
          busy || loading || note.trim().length < 3 || (requiresPhoto && !photo)
        }
      >
        Post update
        <ArrowRight size={17} />
      </button>
    </form>
  );
}

function Review({ ticket: r, busy, submit }: View) {
  const [brief, set] = useState<Brief>();
  const [reading, wait] = useState(false);
  return (
    <section className="stack staff-box review">
      <div className="between wrap">
        <h3 className="row">
          <Sparkles size={18} />
          Namma AI
        </h3>
        <button
          className="secondary"
          disabled={busy}
          onClick={async () => {
            wait(true);
            const result = await submit({ action: "analyze", id: r.id });
            if (result && result !== true) set(result);
            wait(false);
          }}
        >
          {reading ? "Analyzing…" : brief ? "Analyze again" : "Analyze report"}
        </button>
      </div>
      {brief ? (
        <div className="stack ai-copy">
          <div>
            <strong>Issue summary</strong>
            <p>{brief.summary}</p>
          </div>
          <div>
            <strong>
              Resident feedback · {brief.count}{" "}
              {brief.count === 1 ? "comment" : "comments"}
            </strong>
            <p>{brief.comments}</p>
          </div>
          <div>
            <strong>Urgency</strong>
            <p>{brief.priority}</p>
          </div>
          <div>
            <strong>Suggested next step</strong>
            <p>{brief.nextStep}</p>
          </div>
          <small>
            Check the original report before acting. This review is private and
            does not update the complaint.
          </small>
        </div>
      ) : (
        <small>
          Gemini can review the title, description and up to 25 recent comments.
          Check suggestions before acting.
        </small>
      )}
    </section>
  );
}

function TicketDetails(props: View & { close: () => void }) {
  const {
    ticket: r,
    desk: { user },
    busy,
    error,
  } = props;
  const manager = user.role !== "officer";
  const link =
    googleMaps(
      r.point && !r.approximate ? r.point : [r.landmark, r.area].join(", "),
      r.city,
    ) +
    (r.googlePlaceId
      ? "&query_place_id=" + encodeURIComponent(r.googlePlaceId)
      : "");
  return (
    <Modal wide title={"#" + r.id} close={props.close}>
      <div className="stack staff-ticket">
        <div className="between">
          <Badge status={r.status} />
          <small>
            {r.severity} · {r.category}
          </small>
        </div>
        <div>
          <h2>{r.title}</h2>
          <p>
            {r.landmark}, {r.area}, {cities[r.city].name}
          </p>
          <a className="row link" target="_blank" rel="noreferrer" href={link}>
            {r.approximate ? "Search Google Maps" : "Open in Google Maps"}
            <ExternalLink size={14} />
          </a>
        </div>
        <p className="body-copy">{r.description}</p>
        {r.photo && (
          <a href={r.photo} target="_blank" rel="noreferrer">
            <img
              src={r.photo}
              alt="Reported problem"
              className="detail-image"
            />
          </a>
        )}
        <small>
          Reported {stamp(r.created)} IST · {r.votes} upvotes
        </small>
        {r.sample ? (
          <p className="sample-info">This fictional example is read-only.</p>
        ) : (
          <>
            {manager && <Assign {...props} key={r.officer || "unassigned"} />}
            {(user.role === "super" ||
              (!manager && r.status !== "Resolved")) && (
              <Progress {...props} key={r.history.at(-1)?.time} />
            )}
          </>
        )}
        {r.verifiedAt && (
          <strong className="verified row">
            <Check size={16} />
            Verified by the reporter
          </strong>
        )}
        <Review {...props} key={r.comments.length + ":" + r.history.length} />
        <h3>Resident comments ({r.comments.length})</h3>
        {!r.comments.length && <p>No comments yet.</p>}
        {r.comments
          .slice()
          .reverse()
          .map((c, i) => (
            <div key={i} className="comment">
              <strong>{c.name}</strong> · {stamp(c.time)}
              <p>{c.body}</p>
            </div>
          ))}
        <h3>Status history</h3>
        <div className="timeline">
          {r.history
            .slice()
            .reverse()
            .map((h, i) => (
              <div key={i} className={"s" + statuses.indexOf(h.status)}>
                <strong>{h.status}</strong> · {stamp(h.time)}
                <p>
                  {h.by && <b>{h.by} · </b>}
                  {h.note}
                </p>
                {h.proof && (
                  <a
                    href={h.proof}
                    className="proof-link"
                    target="_blank"
                    rel="noreferrer"
                  >
                    <img src={h.proof} alt="Resolution proof" />
                    View full photo
                  </a>
                )}
              </div>
            ))}
        </div>
        <a
          href={"/?city=" + r.city + "&issue=" + r.id}
          target="_blank"
          rel="noreferrer"
          className="row link"
        >
          View public report <ExternalLink size={15} />
        </a>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {busy && <small role="status">Working…</small>}
      </div>
    </Modal>
  );
}

export function Queue(props: Controls) {
  const {
    desk: { user, reports, team },
    error,
    clear,
  } = props;
  const [selected, pick] = useState("");
  const [city, choose] = useState("");
  const [search, type] = useState("");
  const [status, set] = useState("");
  const [assignment, filter] = useState("");
  const [samples, include] = useState(false);
  const manager = user.role !== "officer";
  const scoped = reports.filter(
    (r) => (samples || !r.sample) && (!city || city === r.city),
  );
  const visible = scoped.filter(
    (r) =>
      (!status || r.status === status) &&
      (!assignment ||
        (assignment === "none" ? !r.officer : assignment === r.officer)) &&
      [r.id, r.title, r.category, r.area, r.landmark, r.description]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase().trim().replace(/^#/, "")),
  );
  const current = reports.find((r) => r.id === selected);
  function select(id: string) {
    clear();
    pick(id);
  }
  return (
    <section className="stack">
      <div className="staff-counts">
        {["", ...statuses].map((s, i) => (
          <button
            key={s}
            className={"card s" + (i - 1)}
            aria-pressed={s === status}
            onClick={() => set(s)}
          >
            <span>{s || "All reports"}</span>
            <strong>{scoped.filter((r) => !s || r.status === s).length}</strong>
          </button>
        ))}
      </div>
      <div className="card staff-list">
        <div className="staff-filters">
          <div className="staff-search">
            <Search size={18} />
            <input
              type="search"
              aria-label="Search complaints"
              placeholder="Search by ID, area or issue"
              value={search}
              onChange={(e) => type(e.target.value)}
            />
          </div>
          {user.cities.length > 1 && (
            <select
              aria-label="City"
              value={city}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">Both cities</option>
              {user.cities.map((c) => (
                <option key={c} value={c}>
                  {cities[c].name}
                </option>
              ))}
            </select>
          )}
          {manager && (
            <select
              aria-label="Filter by officer"
              value={assignment}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">All assignments</option>
              <option value="none">Unassigned</option>
              {team
                .filter((m) => m.role === "officer")
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
            </select>
          )}
          {manager && (
            <label className="check">
              <input
                type="checkbox"
                checked={samples}
                onChange={(e) => include(e.target.checked)}
              />
              Include samples
            </label>
          )}
        </div>
        {error && !current && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {!visible.length && (
          <div className="staff-empty stack">
            <ClipboardList size={34} />
            <h3>
              {!reports.length
                ? "No assignments yet"
                : "No matching complaints"}
            </h3>
            <p>
              {!reports.length
                ? "Your assigned complaints will appear here."
                : !scoped.length
                  ? "New resident reports will appear here."
                  : "Try a different keyword or filter."}
            </p>
            {manager && !samples && !scoped.length && (
              <button className="link" onClick={() => include(true)}>
                Browse sample complaints <ArrowRight size={15} />
              </button>
            )}
          </div>
        )}
        {visible.map((r) => (
          <button
            className="staff-item"
            key={r.id}
            onClick={() => select(r.id)}
          >
            <span className="staff-symbol">
              <CategoryIcon name={r.category} size={19} />
            </span>
            <span className="staff-summary">
              <small>
                #{r.id} · {age(r.created)}
                {r.sample ? " · Sample" : ""}
              </small>
              <strong>{r.title}</strong>
              <span className="row">
                <MapPin size={13} />
                {r.area}, {cities[r.city].name}
              </span>
            </span>
            <span className="staff-activity">
              <ArrowBigUp size={15} />
              {r.votes}
              <MessageSquare size={14} />
              {r.comments.length}
            </span>
            {manager && (
              <span className="staff-person">
                {r.sample
                  ? "Read-only"
                  : team.find((t) => t.id === r.officer)?.name || "Unassigned"}
              </span>
            )}
            <span className="staff-status">
              <Badge status={r.status} />
              <small>
                {r.verifiedAt ? "Verified" : r.severity + " severity"}
              </small>
            </span>
            <ChevronRight size={17} />
          </button>
        ))}
      </div>
      {current && (
        <TicketDetails
          {...props}
          key={current.id}
          ticket={current}
          close={() => select("")}
        />
      )}
    </section>
  );
}
