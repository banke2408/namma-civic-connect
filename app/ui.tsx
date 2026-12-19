import { useEffect, useRef, type ReactNode } from "react";
import {
  Activity,
  ArrowBigUp,
  ArrowRight,
  Bookmark,
  ChartNoAxesColumn,
  CheckCircle2,
  CircleAlert,
  CircleDashed,
  Clock3,
  Construction,
  Droplets,
  Ellipsis,
  Lightbulb,
  MapPin,
  MessageSquare,
  Share2,
  Trash2,
  TreePine,
  Waves,
  X,
} from "lucide-react";
import {
  categories,
  statuses,
  age,
  type Report,
  type Category,
  type Status,
} from "@/lib/types";

export const categoryIcons = [
  Construction,
  Trash2,
  Lightbulb,
  Droplets,
  Waves,
  TreePine,
  Ellipsis,
];
export function CategoryIcon({
  name,
  size = 16,
}: {
  name: Category;
  size?: number;
}) {
  const Icon = categoryIcons[categories.indexOf(name)];
  return <Icon size={size} />;
}
export function Badge({ status }: { status: Status }) {
  return (
    <span className={"status s" + statuses.indexOf(status)}>
      <i />
      {status}
    </span>
  );
}

export function Modal({
  children,
  title,
  close,
  wide = false,
}: {
  children: ReactNode;
  title: string;
  close: () => void;
  wide?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      element.close();
      document.body.style.overflow = before;
    };
  }, []);
  return (
    <dialog
      className={wide ? "wide" : ""}
      ref={dialog}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div>
        <div className="modal-head">
          <h2>{title}</h2>
          <button aria-label="Close" className="icon-button" onClick={close}>
            <X size={21} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </dialog>
  );
}
export type Actions = {
  open: (r: Report, comments?: boolean) => void;
  save: (r: Report) => void;
  saved: string[];
  share: (r: Report) => void;
  vote: (r: Report) => void;
  pending: boolean;
};

export function Toolbar({ r, actions: a }: { r: Report; actions: Actions }) {
  const saved = a.saved.includes(r.id);
  return (
    <div className="toolbar">
      <button
        className={"vote" + (r.voted ? " voted" : "")}
        aria-label={r.voted ? "Remove upvote" : "Upvote"}
        aria-pressed={r.voted}
        disabled={a.pending}
        onClick={() => a.vote(r)}
      >
        <ArrowBigUp size={19} fill={r.voted ? "currentColor" : "none"} />
        {r.votes}
      </button>
      <button
        onClick={() => a.open(r, true)}
        aria-label={"Comments (" + r.comments.length + ")"}
      >
        <MessageSquare size={17} />
        {r.comments.length}
      </button>
      <button onClick={() => a.share(r)} aria-label="Share issue">
        <Share2 size={17} />
        <span>Share</span>
      </button>
      <button
        className={"bookmark" + (saved ? " saved" : "")}
        aria-label={saved ? "Remove bookmark" : "Save issue"}
        aria-pressed={saved}
        onClick={() => a.save(r)}
      >
        <Bookmark size={19} fill={saved ? "currentColor" : "none"} />
      </button>
    </div>
  );
}
export function ReportCard({ r, actions }: { r: Report; actions: Actions }) {
  return (
    <article className="report card">
      <button
        className={"thumb c" + categories.indexOf(r.category)}
        onClick={() => actions.open(r)}
        aria-label={"View " + r.id}
      >
        {r.photo ? (
          <img loading="lazy" src={r.photo} alt="" />
        ) : (
          <CategoryIcon name={r.category} size={46} />
        )}
        {r.sample && <small>Sample</small>}
        {r.verifiedAt && <small className="confirmed">Verified</small>}
        {r.mine && !r.verifiedAt && r.status === "Resolved" && (
          <small>Review fix</small>
        )}
      </button>
      <div className="summary">
        <div className="row tops">
          <span className={"category c" + categories.indexOf(r.category)}>
            <CategoryIcon name={r.category} />
            {r.category}
          </span>
          <span className="ref">#{r.id}</span>
          <Badge status={r.status} />
        </div>
        <h3>
          <button onClick={() => actions.open(r)}>{r.title}</button>
        </h3>
        <div className="meta">
          <span>
            <MapPin size={15} />
            {r.landmark}, {r.area}
          </span>
          <b />
          <span>
            <Clock3 size={14} />
            {age(r.created)}
          </span>
        </div>
        <Toolbar r={r} actions={actions} />
      </div>
    </article>
  );
}
export function Overview({
  reports,
  view,
  go,
}: {
  reports: Report[];
  view?: (s: Status | "") => void;
  go?: () => void;
}) {
  const counts = [
    reports.length,
    ...statuses.map((s) => reports.filter((r) => r.status === s).length),
  ];
  const rate = counts[0] ? Math.round((100 * counts[3]) / counts[0]) : 0;
  return (
    <section className="card overview">
      <div className="between">
        <h3>
          <Activity size={20} />
          City Overview
        </h3>
        <span className="live">
          <i />
          Live
        </span>
      </div>
      <div className="stats">
        {[ChartNoAxesColumn, CircleAlert, CircleDashed, CheckCircle2].map(
          (Icon, i) => (
            <button
              key={i}
              className={"stat s" + (i - 1)}
              onClick={() => view?.(statuses[i - 1] || "")}
            >
              <span className="bubble">
                <Icon size={20} />
              </span>
              <span>
                <strong>{counts[i].toLocaleString("en-IN")}</strong>
                {["Total Issues", ...statuses][i]}
              </span>
            </button>
          ),
        )}
      </div>
      <div className="between rate">
        Resolution Rate <strong>{rate}%</strong>
      </div>
      <div className="track">
        <div style={{ width: rate + "%" }} />
      </div>
      {go && (
        <button className="link dashboard-link" onClick={go}>
          View full dashboard <ArrowRight size={16} />
        </button>
      )}
    </section>
  );
}
export function Breakdown({
  reports,
  filter,
  full = false,
}: {
  reports: Report[];
  filter: (category: Category) => void;
  full?: boolean;
}) {
  const counts = categories
    .map((name) => ({
      name,
      n: reports.filter((r) => r.category === name).length,
    }))
    .sort((a, b) => b.n - a.n);
  return (
    <section className="card breakdown">
      <h3>
        <ChartNoAxesColumn size={21} />
        {full ? "Issues by Category" : "Top Categories"}
      </h3>
      <div>
        {counts
          .filter((c) => full || c.n > 0)
          .slice(0, full ? 7 : 5)
          .map(({ name, n }) => (
            <button
              key={name}
              onClick={() => filter(name)}
              className={"c" + categories.indexOf(name)}
            >
              <span className="bubble">
                <CategoryIcon name={name} size={17} />
              </span>
              <span className="clabel">{name}</span>
              {full && (
                <div className="track">
                  <div
                    style={{
                      width: (100 * n) / (counts[0].n || 1) + "%",
                      background: "var(--fg)",
                    }}
                  />
                </div>
              )}
              <strong>{n}</strong>
            </button>
          ))}
      </div>
      {!reports.length && !full && <p>Categories appear as reports come in.</p>}
    </section>
  );
}
