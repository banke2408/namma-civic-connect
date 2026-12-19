"use client";
import { useState, useRef, useEffect } from "react";
import {
  Check,
  ImagePlus,
  MapPinned,
  Send,
  X,
  TriangleAlert,
  ArrowBigUp,
  Copy,
  MapPin,
} from "lucide-react";
import {
  type Report,
  type Draft,
  age,
  stamp,
  areaPoint,
  categories,
  severities,
  statuses,
} from "@/lib/types";
import { Badge, Modal, Toolbar, type Actions } from "./ui";
import { PinPicker, GoogleLink } from "./location";
import { coordinates, type Place } from "@/lib/places";
import { useCity } from "./city";
import CityMap from "./map";

export type SendAction = (data: object) => Promise<string | undefined>;

import { compress } from "@/lib/compress";
export function ReportForm({
  close,
  reports,
  name,
  area,
  send,
  done,
  actions,
  startingPlace,
}: {
  startingPlace?: Place;
  close: () => void;
  reports: Report[];
  name: string;
  area: string;
  send: SendAction;
  done: (id: string) => void;
  actions: Actions;
}) {
  const { city, name: cityName, areas, example } = useCity();
  const [draft, set] = useState<Draft>({
    category: categories[0],
    title: "",
    description: "",
    landmark: startingPlace?.name.slice(0, 100) || "",
    area: startingPlace?.area.slice(0, 65) || area,
    point: startingPlace?.point,
    author: name,
    severity: "Medium",
  });
  const [anonymous, anon] = useState(true);
  const locationQuery =
    draft.landmark.trim().length >= 3
      ? [draft.landmark, draft.area].filter(Boolean).join(", ")
      : "";
  const [googleFirst, googleMode] = useState(false);
  const [map, showMap] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, warn] = useState("");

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
          Share a neighborhood problem with the {cityName} community. Reports
          and photos are public. Staff can use Gemini to review the text. Leave
          out personal details.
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
              placeholder={"e.g. " + example[0]}
              value={draft.area}
              onChange={(e) => change({ area: e.target.value })}
            />
          </label>
          <label>
            Street or landmark
            <input
              required
              minLength={2}
              maxLength={100}
              placeholder={"e.g. " + example[1]}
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
        <section className="location-field">
          <div className="between">
            <button
              type="button"
              className="link"
              onClick={() => {
                googleMode(false);
                showMap(true);
              }}
            >
              <MapPinned size={17} />
              {draft.googlePlaceId
                ? "Change place"
                : draft.point
                  ? "Adjust pin"
                  : draft.landmark.trim().length >= 3
                    ? "Find on map"
                    : "Add a map pin"}
            </button>
            {draft.point || draft.googlePlaceId ? (
              <button
                type="button"
                className="remove-pin"
                onClick={() =>
                  change({ point: undefined, googlePlaceId: undefined })
                }
              >
                Remove pin
              </button>
            ) : (
              <button
                type="button"
                className="link"
                onClick={() => {
                  googleMode(true);
                  showMap(true);
                }}
              >
                Google Maps
              </button>
            )}
          </div>
          {draft.googlePlaceId ? (
            <GoogleLink
              value={draft.landmark || cityName}
              id={draft.googlePlaceId}
              label="View attached Google Maps place"
            />
          ) : draft.point ? (
            <div className="between pin-info">
              <strong>{coordinates(draft.point)}</strong>
              <GoogleLink value={draft.point} />
            </div>
          ) : (
            <p>
              Search a street or landmark, use GPS or paste coordinates. Without
              a pin, only the area will be shown.
            </p>
          )}
        </section>
        {map && (
          <PinPicker
            googleFirst={googleFirst || !!draft.googlePlaceId}
            attach={(id, q) => {
              change({
                point: undefined,
                googlePlaceId: id,
                landmark:
                  q === locationQuery ? draft.landmark : q.trim().slice(0, 100),
              });
              showMap(false);
            }}
            existing={draft.point}
            initialQuery={locationQuery}
            center={areaPoint(draft.area, city)}
            close={() => showMap(false)}
            save={(place) => {
              change({
                point: place.point,
                googlePlaceId: undefined,
                landmark: place.name.slice(0, 100) || draft.landmark,
                area: place.area.slice(0, 65) || draft.area,
              });
              showMap(false);
            }}
          />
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
        <button disabled={busy || actions.pending || map} className="primary">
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
  const { name: cityName } = useCity();
  const [editingPin, setEditingPin] = useState(false);
  const [comment, write] = useState("");
  const [reopening, setReopening] = useState(false);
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
            <MapPin size={15} /> {r.landmark}, {r.area}, {cityName}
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
        <div className="report-location">
          <div className="between pin-info">
            <GoogleLink
              id={r.googlePlaceId}
              value={
                r.point && !r.approximate
                  ? r.point
                  : [r.landmark, r.area].join(", ")
              }
              label={
                r.googlePlaceId || (r.point && !r.approximate)
                  ? "Open in Google Maps"
                  : "Search Google Maps"
              }
            />
            {r.mine && r.status === "Open" && (
              <button className="link" onClick={() => setEditingPin(true)}>
                <MapPinned size={16} />
                {r.googlePlaceId
                  ? "Change place"
                  : r.approximate || !r.point
                    ? "Add pin"
                    : "Adjust pin"}
              </button>
            )}
          </div>
          {r.point && !r.approximate ? (
            <button
              className="link coord-copy"
              onClick={() => copy(coordinates(r.point!))}
            >
              {coordinates(r.point)} <Copy size={14} />
            </button>
          ) : r.googlePlaceId ? (
            <small>Named place selected by the reporter.</small>
          ) : (
            <small>No exact pin was provided. The address is a guide.</small>
          )}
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
        </div>
        {editingPin && r.status === "Open" && (
          <PinPicker
            googleFirst={!!r.googlePlaceId}
            attach={(id, q) =>
              save(
                {
                  action: "googlePin",
                  googlePlaceId: id,
                  landmark:
                    q === [r.landmark, r.area].join(", ")
                      ? undefined
                      : q.trim().slice(0, 100),
                },
                () => setEditingPin(false),
              )
            }
            pending={actions.pending}
            existing={r.approximate ? undefined : r.point}
            initialQuery={[r.landmark, r.area].join(", ")}
            center={areaPoint(r.area, r.city)}
            close={() => setEditingPin(false)}
            save={(place) =>
              save(
                {
                  action: "pin",
                  point: place.point,
                  landmark: place.name.slice(0, 100) || undefined,
                  area: place.area.slice(0, 65) || undefined,
                },
                () => setEditingPin(false),
              )
            }
          />
        )}
        <h3>Status Timeline</h3>
        <div className="timeline">
          {r.history.map((h, i) => (
            <div className={"s" + statuses.indexOf(h.status)} key={i}>
              <strong>{h.status}</strong> · {stamp(h.time)}
              <p>
                {h.by && <b>{h.by} · </b>}
                {h.note}
              </p>
              {h.proof && (
                <a
                  className="proof-link"
                  href={h.proof}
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
        {r.verifiedAt ? (
          <strong className="verified row">
            <Check size={18} /> Verified by the reporter
          </strong>
        ) : (
          r.mine &&
          !r.sample &&
          r.status === "Resolved" && (
            <div className="stack update">
              <h3>Has this issue been fixed?</h3>
              {reopening ? (
                <form
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    save(
                      {
                        action: "reopen",
                        resolvedAt: r.history.at(-1)?.time,
                        note,
                      },
                      () => {
                        setNote("");
                        setReopening(false);
                      },
                    );
                  }}
                >
                  <label>
                    What still needs work?
                    <textarea
                      required
                      minLength={3}
                      maxLength={300}
                      value={note}
                      placeholder="Your reason will be public"
                      onChange={(e) => setNote(e.target.value)}
                    />
                  </label>
                  <div className="row">
                    <button
                      className="primary"
                      disabled={actions.pending || note.trim().length < 3}
                    >
                      Reopen issue
                    </button>
                    <button type="button" onClick={() => setReopening(false)}>
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <p>
                    Review the work before confirming. You can reopen this
                    report if the problem remains.
                  </p>
                  <div className="row verify-buttons">
                    <button
                      className="primary"
                      disabled={actions.pending}
                      onClick={() =>
                        save(
                          {
                            action: "verify",
                            resolvedAt: r.history.at(-1)?.time,
                          },
                          () => {},
                        )
                      }
                    >
                      <Check size={16} /> Verify resolution
                    </button>
                    <button
                      className="secondary"
                      disabled={actions.pending}
                      onClick={() => setReopening(true)}
                    >
                      Still a problem
                    </button>
                  </div>
                </>
              )}
            </div>
          )
        )}
        <h3>Comments ({r.comments.length})</h3>
        <small>
          Comments are public and staff may use Gemini to summarize them. Avoid
          private details.
        </small>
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
