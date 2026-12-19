"use client";
import { useState, useRef, useEffect } from "react";
import { Sparkles, X, ArrowUp, Plus, ScanSearch } from "lucide-react";
import { useCity } from "./city";
import { cities, type Report } from "@/lib/types";

type Message = { role: "user" | "model"; text: string };
export function Chat({
  report,
  track,
  reports,
}: {
  report: () => void;
  track: () => void;
  reports: Report[];
}) {
  const { city } = useCity();
  const [show, setShow] = useState(false);
  const [messages, set] = useState<Message[]>([]);
  const [text, type] = useState("");
  const [thinking, think] = useState(false);
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (show) scroll.current?.scrollTo({ top: scroll.current.scrollHeight });
  }, [messages, show, thinking]);
  async function ask(question: string) {
    if (thinking || !question.trim()) return;
    const history: Message[] = [
      ...messages,
      { role: "user", text: question.trim() },
    ];
    set(history);
    type("");
    think(true);
    let answer =
      "I couldn’t connect. Please try again, or use the buttons below.";
    const issue = question.toUpperCase().match(/CIV-\d{4}-\d{4,}/)?.[0];
    if (issue) {
      const r = reports.find((r) => r.id === issue);
      answer = r
        ? (r.sample ? "Sample report · " : "") +
          "#" +
          r.id +
          " is " +
          r.status +
          ". " +
          r.title +
          " in " +
          r.area +
          ", " +
          cities[r.city].name +
          ". Open Track Issue to see the timeline."
        : "I couldn’t find #" + issue + ". Check the ID and try Track Issue.";
    } else
      try {
        const res = await fetch("/api/chat?city=" + city, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(history.slice(-9)),
        });
        const json = await res.json();
        answer = json.text || json.error || answer;
      } catch {}
    set([...history, { role: "model", text: answer }]);
    think(false);
  }
  if (!show)
    return (
      <button
        className="chat-trigger"
        onClick={() => setShow(true)}
        aria-label="Ask Namma AI"
      >
        <Sparkles size={21} />
        <span>Ask Namma AI</span>
      </button>
    );
  return (
    <aside
      className="chat"
      aria-label="Namma AI"
      onKeyDown={(e) => {
        if (e.key === "Escape") setShow(false);
      }}
    >
      <div className="chat-head">
        <Sparkles />
        <h3>Namma AI</h3>
        <button
          className="icon-button"
          aria-label="Close assistant"
          onClick={() => setShow(false)}
        >
          <X size={20} />
        </button>
      </div>
      <div className="messages" ref={scroll} aria-live="polite">
        <div className="model">
          Namaskara! I can help you report a problem, check a tracking ID, or
          find the right category. Ask in English or ಕನ್ನಡ.
        </div>
        {!messages.length &&
          [
            "How do I report a pothole?",
            "Can I report anonymously?",
            "Help me write a complaint",
          ].map((q) => (
            <button key={q} onClick={() => ask(q)}>
              {q}
            </button>
          ))}
        {messages.map((m, i) => (
          <div className={m.role} key={i}>
            {m.text}
          </div>
        ))}
        {thinking && <div className="model">Thinking…</div>}
      </div>
      <div className="chat-footer">
        <div className="row">
          <button
            className="link"
            onClick={() => {
              setShow(false);
              report();
            }}
          >
            <Plus size={16} />
            Report an issue
          </button>
          <button
            className="link"
            onClick={() => {
              setShow(false);
              track();
            }}
          >
            <ScanSearch size={16} />
            Track issue
          </button>
        </div>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            ask(text);
          }}
        >
          <input
            aria-label="Message Namma AI"
            autoFocus
            placeholder="Ask Namma AI…"
            value={text}
            maxLength={600}
            onChange={(e) => type(e.target.value)}
          />
          <button
            aria-label="Send question"
            disabled={!text.trim() || thinking}
            className="primary"
          >
            <ArrowUp size={19} />
          </button>
        </form>
        <small>
          Messages go to Gemini. Avoid personal details. AI can make mistakes.
        </small>
      </div>
    </aside>
  );
}
