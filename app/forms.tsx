"use client";
import { useState, useRef, useEffect } from "react";
import {
  Check,
  ImagePlus,
  MapPinned,
  Send,
  LocateFixed,
  X,
  TriangleAlert,
  ArrowBigUp,
  ChevronDown,
  Copy,
  MapPin,
} from "lucide-react";
import {
  type Report,
  type Draft,
  type Status,
  type Coords,
  age,
  stamp,
  areas,
  areaPoint,
  categories,
  severities,
  statuses,
} from "@/lib/types";
import { Badge, Modal, Toolbar, type Actions } from "./ui";
import CityMap from "./map";

export type SendAction = (data: object) => Promise<string | undefined>;

async function compress(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 12 * 1024 * 1024
  )
    throw Error("Use a JPEG, PNG or WebP under 12 MB.");
  const img = await createImageBitmap(file);
  const ratio = Math.min(1, 1400 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * ratio);
  canvas.height = Math.round(img.height * ratio);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  const src = canvas.toDataURL("image/jpeg", 0.82);
  if (src.length > 3000000) throw Error("Try a smaller image.");
  return src;
}
export function ReportForm({
  close,
  reports,
  name,
  area,
  send,
  done,
  actions,
}: {
  close: () => void;
  reports: Report[];
  name: string;
  area: string;
  send: SendAction;
  done: (id: string) => void;
  actions: Actions;
}) {
  const [draft, set] = useState<Draft>({
    category: categories[0],
    title: "",
    description: "",
    landmark: "",
    area,
    author: name,
    severity: "Medium",
  });
  const [anonymous, anon] = useState(true);
  const [map, showMap] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, warn] = useState("");
  const [locating, locate] = useState(false);
  const change = (update: Partial<Draft>) => {
    warn("");
    set((d) => ({ ...d, ...update }));
  };
  const similar = reports
    .filter(
      (r) =>
        !r.sample &&
        r.status !== "Resolved" &&
        r.category === draft.category &&
        ((draft.area.trim() &&
          r.area.toLowerCase() === draft.area.trim().toLowerCase()) ||
          draft.title
            .toLowerCase()
            .split(/\s+/)
            .filter(
              (word) => word.length > 3 && r.title.toLowerCase().includes(word),
            ).length >= 2),
    )
    .slice(0, 2);
  async function upload(file: File) {
    setBusy(true);
    try {
      change({ photo: await compress(file) });
    } catch (e) {
      warn(e instanceof Error ? e.message : "Unable to read image.");
    } finally {
      setBusy(false);
    }
  }
  function locateMe() {
    if (!navigator.geolocation)
      return warn("Geolocation is unavailable. Select a pin on the map.");
    locate(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        locate(false);
        choose([coords.latitude, coords.longitude]);
      },
      () => {
        locate(false);
        warn("Location unavailable. Tap the map to choose a point instead.");
      },
      { timeout: 10000 },
    );
  }
  function choose(pt: Coords) {
    if (pt[0] < 12.65 || pt[0] > 13.35 || pt[1] < 77.25 || pt[1] > 77.95)
      return warn("Please select a point within Bengaluru.");
    change({ point: pt });
  }
  return (
    <Modal wide close={close} title="Report an Issue">
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!anonymous && !draft.author.trim())
            return warn("Add your display name or choose anonymous reporting.");
          try {
            const id = await send({
              ...draft,
              author: anonymous ? "" : draft.author,
              action: "create",
            });
            if (id) done(id);
          } catch (e) {
            warn((e as Error).message);
          }
        }}
      >
        <p>
          Share a neighborhood problem with the Bengaluru community. Reports and
          photos are public.
        </p>
        <div className="field-grid">
          <label>
            Category
            <select
              value={draft.category}
              onChange={(e) =>
                change({ category: e.target.value as Draft["category"] })
              }
            >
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
                change({ severity: e.target.value as Draft["severity"] })
              }
            >
              {severities.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Issue title
          <input
            required
            minLength={5}
            maxLength={105}
            placeholder="e.g. Pothole near the metro station"
            value={draft.title}
            onChange={(e) => change({ title: e.target.value })}
          />
        </label>
        <label>
          Description
          <textarea
            required
            minLength={10}
            maxLength={1400}
            placeholder="What happened? How is it affecting your neighborhood?"
            value={draft.description}
            onChange={(e) => change({ description: e.target.value })}
          />
        </label>
        <div className="field-grid">
          <label>
            Ward or area
            <input
              list="areas"
              required
              minLength={2}
              maxLength={65}
              placeholder="e.g. Indiranagar"
              value={draft.area}
              onChange={(e) =>
                change({ area: e.target.value, point: undefined })
              }
            />
          </label>
          <label>
            Street or landmark
            <input
              required
              minLength={2}
              maxLength={100}
              placeholder="e.g. 100 Feet Road"
              value={draft.landmark}
              onChange={(e) => change({ landmark: e.target.value })}
            />
          </label>
        </div>
        <datalist id="areas">
          {Object.keys(areas)
            .sort()
            .map((a) => (
              <option key={a}>{a}</option>
            ))}
        </datalist>
        {!!similar.length && (
          <section className="similar">
            <strong>Already reported? Upvote instead</strong>
            {similar.map((r) => (
              <div className="between" key={r.id}>
                <span>
                  {r.title} · {r.area}
                </span>
                <button
                  disabled={actions.pending}
                  type="button"
                  aria-label="Upvote similar issue"
                  className={"vote " + (r.voted ? "voted" : "")}
                  onClick={() => actions.vote(r)}
                >
                  <ArrowBigUp size={16} />
                  {r.votes}
                </button>
              </div>
            ))}
          </section>
        )}
        <button type="button" className="link" onClick={() => showMap(!map)}>
          <MapPinned size={17} />
          {draft.point
            ? "Map pin added"
            : map
              ? "Hide map"
              : "Add a map pin (optional)"}{" "}
          <ChevronDown size={15} />
        </button>
        {map && (
          <div>
            <div className="between loc">
              <p>Tap a public location on the map.</p>
              <button
                className="link"
                type="button"
                disabled={locating}
                onClick={locateMe}
              >
                <LocateFixed size={16} />
                {locating ? "Locating…" : "Use my location"}
              </button>
            </div>
            <CityMap
              pick={choose}
              point={draft.point}
              center={areaPoint(draft.area)}
            />
            {draft.point && (
              <button
                className="link"
                type="button"
                onClick={() => change({ point: undefined })}
              >
                Remove pin
              </button>
            )}
          </div>
        )}
        {draft.photo ? (
          <div className="upload-preview">
            <img src={draft.photo} alt="Attachment" />
            <button
              className="icon-button"
              aria-label="Remove photo"
              type="button"
              onClick={() => change({ photo: undefined })}
            >
              <X size={19} />
            </button>
          </div>
        ) : (
          <label className="upload">
            <ImagePlus size={22} />
            {busy ? "Preparing…" : "Add a photo (optional)"}
            <small>JPEG, PNG or WebP up to 12 MB</small>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) upload(file);
                e.target.value = "";
              }}
            />
          </label>
        )}
        <label className="check">
          <input
            type="checkbox"
            checked={anonymous}
            onChange={(e) => anon(e.target.checked)}
          />
          Report anonymously
        </label>
        {!anonymous && (
          <label>
            Public display name
            <input
              required
              maxLength={50}
              value={draft.author}
              onChange={(e) => change({ author: e.target.value })}
              placeholder="Your name"
            />
          </label>
        )}
        <small>
          Leave out private details and faces. This community board doesn’t send
          reports to city authorities.
        </small>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button
          disabled={busy || actions.pending || locating}
          className="primary"
        >
          {actions.pending ? "Submitting…" : "Submit Report"} <Send size={16} />
        </button>
      </form>
    </Modal>
  );
}

export function Detail({
  r,
  close,
  name,
  send,
  actions,
  focusComments,
  copy,
}: {
  r: Report;
  close: () => void;
  name: string;
  send: SendAction;
  actions: Actions;
  focusComments: boolean;
  copy: (v: string) => void;
}) {
  const [error, warn] = useState("");
  const [comment, write] = useState("");
  const [status, choose] = useState<Status>(r.status);
  const [note, setNote] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focusComments) {
      input.current?.focus();
      input.current?.scrollIntoView({ block: "center" });
    }
  }, [focusComments]);
  async function save(data: object, reset: () => void) {
    try {
      warn("");
      await send({ ...data, id: r.id });
      reset();
    } catch (e) {
      warn((e as Error).message);
    }
  }
  return (
    <Modal title="Issue Details" close={close} wide>
      <div className="detail stack">
        <div className="between">
          <button className="link" onClick={() => copy("#" + r.id)}>
            #{r.id} <Copy size={15} />
          </button>
          <Badge status={r.status} />
        </div>
        <div>
          <h2>{r.title}</h2>
          <p className="where">
            <MapPin size={15} /> {r.landmark}, {r.area}
          </p>
        </div>
        {r.sample && (
          <p className="sample-info">
            Sample report with fictional details for demonstration.
          </p>
        )}
        {r.photo && (
          <a href={r.photo} target="_blank" rel="noreferrer">
            <img className="detail-image" src={r.photo} alt={r.title} />
          </a>
        )}
        <div className="between">
          <strong>{r.category}</strong>
          <span className="row">
            <TriangleAlert size={15} />
            {r.severity} severity
          </span>
        </div>
        <p className="body-copy">{r.description}</p>
        <small>
          Reported by {r.author} · {stamp(r.created)} IST
        </small>
        <Toolbar r={r} actions={actions} />
        {r.point && (
          <details>
            <summary>
              {r.approximate
                ? "Area map (approximate)"
                : "View pinned location"}
            </summary>
            <MapWhenOpen r={r} />
          </details>
        )}
        <h3>Status Timeline</h3>
        <div className="timeline">
          {r.history.map((h, i) => (
            <div className={"s" + statuses.indexOf(h.status)} key={i}>
              <strong>{h.status}</strong> · {stamp(h.time)}
              <p>{h.note}</p>
            </div>
          ))}
        </div>
        {r.mine && (
          <form
            className="stack update"
            onSubmit={(e) => {
              e.preventDefault();
              save({ action: "update", status, note }, () => setNote(""));
            }}
          >
            <label>
              Update status
              <select
                value={status}
                onChange={(e) => choose(e.target.value as Status)}
              >
                {statuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Public update
              <input
                value={note}
                maxLength={300}
                onChange={(e) => setNote(e.target.value)}
                placeholder="What has changed?"
              />
            </label>
            <button
              className="primary"
              disabled={
                actions.pending || (!note.trim() && r.status === status)
              }
            >
              Update Status <Check size={16} />
            </button>
          </form>
        )}
        <h3>Comments ({r.comments.length})</h3>
        {r.comments.map((c, i) => (
          <div className="comment" key={i}>
            <strong>{c.name}</strong> · {age(c.time)}
            <p>{c.body}</p>
          </div>
        ))}
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            save({ action: "comment", author: name, body: comment }, () =>
              write(""),
            );
          }}
        >
          <input
            ref={input}
            placeholder={"Comment as " + (name || "Anonymous")}
            aria-label="Comment"
            value={comment}
            required
            maxLength={500}
            onChange={(e) => write(e.target.value)}
          />
          <button
            className="primary"
            disabled={actions.pending || !comment.trim()}
            aria-label="Post comment"
          >
            <Send size={17} />
          </button>
        </form>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}

function MapWhenOpen({ r }: { r: Report }) {
  const el = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  useEffect(() => {
    const parent = el.current?.parentElement as HTMLDetailsElement;
    function toggle() {
      setActive(parent.open);
    }
    parent.addEventListener("toggle", toggle);
    return () => parent.removeEventListener("toggle", toggle);
  }, []);
  return <div ref={el}>{active && <CityMap reports={[r]} />}</div>;
}
