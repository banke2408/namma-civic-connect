"use client";
import { useState, useEffect, useRef, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
  LockKeyhole,
  UserRound,
  LogOut,
  RefreshCw,
  ClipboardList,
  UsersRound,
  History,
  KeyRound,
  Plus,
} from "lucide-react";
import { cities, stamp } from "@/lib/types";
import {
  roles,
  activeIn,
  type Desk,
  type Brief,
  type Member,
} from "@/lib/team";
import { Modal } from "../ui";
import { Queue } from "./queue";

export type Submit = (
  action: object,
  message?: string,
) => Promise<Brief | true | undefined>;
export type Controls = {
  desk: Desk;
  submit: Submit;
  busy: boolean;
  error: string;
  clear: () => void;
};

function Credentials({
  label = "Password",
  name = "password",
  fresh = false,
}: {
  label?: string;
  name?: string;
  fresh?: boolean;
}) {
  const [show, toggle] = useState(false);
  return (
    <label>
      {label}
      <span className="staff-pass">
        <input
          aria-label={label}
          name={name}
          type={show ? "text" : "password"}
          required
          minLength={fresh ? 15 : 1}
          maxLength={128}
          placeholder={fresh ? "At least 15 characters" : "Enter your password"}
          autoComplete={fresh ? "new-password" : "current-password"}
        />
        <button
          type="button"
          className="icon-button"
          onClick={() => toggle(!show)}
          aria-label={show ? "Hide password" : "Show password"}
        >
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </span>
    </label>
  );
}
function fields(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget));
}
function Login({
  submit,
  busy,
  error,
}: Pick<Controls, "submit" | "busy" | "error">) {
  return (
    <main className="sign-stage">
      <div className="staff-login card">
        <div className="city-pair">
          {(["bengaluru", "kalaburagi"] as const).map((city) => (
            <div key={city}>
              <h2>{cities[city].name}</h2>
              <span>{cities[city].alias} · Karnataka</span>
              <img src={"/" + city + ".webp"} alt={cities[city].art} />
            </div>
          ))}
        </div>
        <form
          className="stack"
          onSubmit={(e) => submit({ action: "login", ...fields(e) })}
        >
          <span className="staff-symbol">
            <ShieldCheck size={26} />
          </span>
          <div>
            <h1>Staff login</h1>
            <p>
              Sign in with your assigned municipal officer or administrator
              account.
            </p>
          </div>
          <label>
            Username
            <input
              name="username"
              autoCapitalize="none"
              required
              spellCheck={false}
              maxLength={40}
              autoComplete="username"
              placeholder="Enter your username"
            />
          </label>
          <Credentials />
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button disabled={busy} className="primary">
            {busy ? "Signing in…" : "Sign in"}
            <ArrowRight size={18} />
          </button>
          <small>Need access? Contact your portal administrator.</small>
          <a href="/" className="row link">
            <ArrowLeft size={15} />
            Continue as a resident
          </a>
        </form>
      </div>
    </main>
  );
}

function Team({
  desk: { user, team, reports },
  busy,
  error,
  submit,
  clear,
}: Controls) {
  const [edit, set] = useState<"add" | Member>();
  const open = (m?: "add" | Member) => {
    clear();
    set(m);
  };
  const all = user.role === "super";
  const title = all ? "Staff accounts" : "Municipal officers";
  return (
    <section className="card staff-panel stack">
      <div className="between wrap">
        <h2>{title}</h2>
        <button className="primary" onClick={() => open("add")}>
          <Plus size={17} />
          {all ? "Add staff" : "Add officer"}
        </button>
      </div>
      {!edit && error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {team.map((member) => (
        <div key={member.id} className="member between wrap">
          <div className="member-info">
            <strong>{member.name}</strong>
            <p>
              {roles[member.role]} · @{member.username}
            </p>
            {member.role === "officer" && (
              <small>
                {
                  reports.filter(
                    (r) => r.officer === member.id && r.status !== "Resolved",
                  ).length
                }{" "}
                active assignments
              </small>
            )}
          </div>
          <div className="member-scopes">
            {member.cities.map((city) => {
              const active = activeIn(member, city);
              const cityName = cities[city].name;
              return (
                <div className="between" key={city}>
                  <span>
                    {cityName} ·{" "}
                    <b className={active ? "verified" : ""}>
                      {active ? "Active" : "Suspended"}
                    </b>
                  </span>
                  {member.role !== "super" && (
                    <button
                      disabled={busy}
                      className="link"
                      onClick={() => {
                        if (
                          active &&
                          !confirm(
                            "Suspend " +
                              member.name +
                              " in " +
                              cityName +
                              "?" +
                              (member.role === "officer"
                                ? " This also clears their assignments in this city."
                                : ""),
                          )
                        )
                          return;
                        submit(
                          {
                            action: "access",
                            member: member.id,
                            city,
                            paused: active,
                          },
                          active ? "Access suspended" : "Access restored",
                        );
                      }}
                    >
                      {active ? "Suspend" : "Restore"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          {all && member.role !== "super" && (
            <button className="secondary" onClick={() => open(member)}>
              <KeyRound size={15} />
              Reset password
            </button>
          )}
        </div>
      ))}
      {edit && (
        <Modal
          title={
            edit === "add"
              ? all
                ? "Add staff"
                : "Add officer"
              : "Reset password"
          }
          close={() => open()}
        >
          <form
            className="stack"
            onSubmit={async (e) => {
              const form = fields(e);
              const payload =
                edit === "add"
                  ? { action: "create", role: "officer", ...form }
                  : { action: "reset", member: edit.id, ...form };
              if (
                await submit(
                  payload,
                  edit === "add"
                    ? "Account created"
                    : "Password reset and sessions closed",
                )
              )
                open();
            }}
          >
            {edit === "add" ? (
              <>
                <label>
                  Display name
                  <input name="name" minLength={2} maxLength={60} required />
                </label>
                <label>
                  Username
                  <input
                    name="username"
                    required
                    minLength={3}
                    maxLength={40}
                    pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]{2,39}"
                    autoCapitalize="none"
                    autoComplete="off"
                    placeholder="e.g. ward.12"
                  />
                </label>
                {all && (
                  <label>
                    Role
                    <select name="role">
                      <option value="officer">Municipal officer</option>
                      <option value="admin">City admin</option>
                    </select>
                  </label>
                )}
                <label>
                  City
                  <select name="city">
                    {user.cities.map((c) => (
                      <option key={c} value={c}>
                        {cities[c].name}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            ) : (
              <p>
                Resetting the password will sign {edit.name} out on all devices.
              </p>
            )}
            <Credentials label="New password" fresh />
            <small>
              Share the password privately with the staff member. They can
              change it under Account.
            </small>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button disabled={busy} className="primary">
              {edit === "add" ? "Create account" : "Reset password"}
            </button>
          </form>
        </Modal>
      )}
    </section>
  );
}

function Account({ desk: { user }, busy, error, submit }: Controls) {
  const [mismatch, set] = useState("");
  return (
    <section className="card staff-panel stack">
      <div>
        <h2>{user.name}</h2>
        <p>
          @{user.username} · {roles[user.role]} ·{" "}
          {user.cities.map((c) => cities[c].name).join(" & ")}
        </p>
      </div>
      <form
        className="stack change-pass"
        onSubmit={(e) => {
          const { current, password, repeat } = fields(e);
          if (password !== repeat)
            return set("The two new passwords do not match.");
          set("");
          submit(
            { action: "password", current, password },
            "Password changed. Sign in again.",
          );
        }}
      >
        <h3>Change password</h3>
        <input
          type="hidden"
          name="username"
          autoComplete="username"
          value={user.username}
        />
        <Credentials label="Current password" name="current" />
        <Credentials label="New password" fresh />
        <Credentials label="Confirm new password" name="repeat" fresh />
        {(mismatch || error) && (
          <p role="alert" className="error">
            {mismatch || error}
          </p>
        )}
        <small>Changing your password signs you out on all devices.</small>
        <button disabled={busy} className="primary">
          <LockKeyhole size={17} />
          Change password
        </button>
      </form>
    </section>
  );
}

export default function Portal() {
  const [desk, setDesk] = useState<Desk>();
  const [started, init] = useState(false);
  const [busy, working] = useState(false);
  const [error, warn] = useState("");
  const [message, notify] = useState("");
  const [tab, pick] = useState("Complaints");
  const changing = useRef(false);
  const revision = useRef(0);
  const user = desk?.user;
  const manager = user?.role !== "officer";
  const clear = () => warn("");
  function signOut() {
    setDesk(undefined);
    pick("Complaints");
  }
  async function refresh() {
    if (changing.current) return;
    const rev = ++revision.current;
    try {
      const res = await fetch("/api/staff", { cache: "no-store" });
      const result = await res.json();
      if (rev !== revision.current) return;
      if (res.status === 401) {
        signOut();
        return;
      }
      if (!res.ok) throw Error(result.error);
      setDesk(result);
    } catch {
      if (rev === revision.current)
        warn("Could not refresh the staff workspace. Please try again.");
    } finally {
      init(true);
    }
  }
  useEffect(() => {
    refresh();
    const visible = () => {
      if (!document.hidden) refresh();
    };
    const timer = setInterval(visible, 45000);
    document.addEventListener("visibilitychange", visible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);
  useEffect(() => {
    if (!desk) return;
    const timer = setTimeout(
      () => {
        signOut();
        warn("Your session ended. Please sign in again.");
      },
      Math.max(0, desk.expires - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [desk]);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => notify(""), 3700);
    return () => clearTimeout(t);
  }, [message]);
  const submit: Submit = async (payload, success) => {
    if (changing.current) return;
    changing.current = true;
    revision.current++;
    working(true);
    clear();
    try {
      const res = await fetch("/api/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) signOut();
      if (!res.ok)
        throw Error(data.error || "Request failed. Refresh and try again.");
      if (data.brief) return data.brief as Brief;
      if (data.user) setDesk(data);
      else signOut();
      if (success) notify(success);
      return true;
    } catch (e) {
      warn(e instanceof Error ? e.message : "Please try again.");
    } finally {
      changing.current = false;
      working(false);
    }
  };
  const tabs = [
    ["Complaints", ClipboardList],
    ["Team", UsersRound],
    ["Activity", History],
    ["Account", UserRound],
  ] as const;
  const props = desk && { desk, submit, busy, error, clear };
  return (
    <div className="staff">
      <header>
        <div className="frame head-inner">
          <a className="brand" href="/">
            <img src="/mark.svg" alt="" />
            <span>
              <em>Namma</em> Civic Connect
            </span>
          </a>
          {user ? (
            <div className="row staff-actions">
              <a className="link" href="/">
                Public feed
              </a>
              <button
                onClick={() => submit({ action: "logout" })}
                disabled={busy}
                className="secondary"
              >
                <LogOut size={16} />
                Sign out
              </button>
            </div>
          ) : (
            <a className="link row" href="/">
              <ArrowLeft size={16} />
              <span>Public feed</span>
            </a>
          )}
        </div>
      </header>
      {!started ? (
        <p className="loading-staff">Checking your session…</p>
      ) : props && desk && user ? (
        <main className="frame staff-board" key={user.id}>
          <div className="between wrap staff-heading">
            <div>
              <p className="row">
                <ShieldCheck size={17} />
                {roles[user.role]}
              </p>
              <h1>
                {user.role === "officer"
                  ? "My assignments"
                  : user.role === "super"
                    ? "City operations"
                    : cities[user.cities[0]].name}
              </h1>
              <p>
                {user.role === "officer"
                  ? "Only reports assigned to you appear here."
                  : user.role === "super"
                    ? "Oversee complaints and staff in Bengaluru and Kalaburagi."
                    : "Assign local complaints and manage municipal officers."}
              </p>
            </div>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => {
                clear();
                refresh();
              }}
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>
          <div className="staff-tabs">
            {tabs.map(
              ([t, Icon]) =>
                (manager || t === "Complaints" || t === "Account") && (
                  <button
                    key={t}
                    aria-pressed={tab === t}
                    onClick={() => {
                      clear();
                      pick(t);
                    }}
                  >
                    <Icon size={17} />
                    {t}
                  </button>
                ),
            )}
          </div>
          {tab === "Complaints" && <Queue {...props} />}
          {tab === "Team" && manager && <Team {...props} />}
          {tab === "Activity" && manager && (
            <section className="card stack staff-panel">
              <h2>Recent staff activity</h2>
              {!desk.events.length && (
                <p>
                  Assignments, team changes and progress updates will appear
                  here.
                </p>
              )}
              {desk.events.map((e, i) => (
                <div className="between wrap member" key={i}>
                  <div>
                    <strong>{e.message}</strong>
                    <p>
                      {e.by} · {e.city ? cities[e.city].name : "Platform"}
                    </p>
                  </div>
                  <small>{stamp(e.time)} IST</small>
                </div>
              ))}
            </section>
          )}
          {tab === "Account" && <Account {...props} />}
        </main>
      ) : (
        <Login {...{ submit, busy, error }} />
      )}
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </div>
  );
}
