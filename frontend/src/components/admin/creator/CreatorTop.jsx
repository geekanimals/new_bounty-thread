"use client";

import { useState } from "react";
import { Stats } from "@/components/admin/ui";
import { useRpc, errText } from "@/lib/supabase";
import { DRIPS } from "@/components/admin/msg/snaptoDrips";

/**
 * Creators page (List + Cards dono) ke upar ka hissa:
 *  CreatorStats — same boxes dono view mein
 *  CreatorActivity — 📤 Uploads (kisne, kab, kitne) · 💬 Messages (kis din kitne, kaunsa message kitno ko, har entry)
 * Data: api.admin_upload_log · api.admin_message_log (Super Admin only, read-only)
 */
export function CreatorStats({ N }) {
  const pct = (n) => (N.total ? `${Math.round((100 * n) / N.total)}% of creators` : "—");
  return (
    <>
      <Stats
        items={[
          { value: N.total, label: "Total registered", note: "Live · refreshes every 30s" },
          { value: N.ig, label: "Instagram linked", note: pct(N.ig) },
          { value: N.complete, label: "Profiles complete", note: pct(N.complete) },
          { value: N.applied, label: "Applied", note: "At least one campaign" },
          { value: N.approved, label: "Approved", note: "Across campaigns" },
        ]}
      />
      <div className="ct-more">
        {[
          [N.incomplete, "Profile incomplete"],
          [N.barter, "Open to barter"],
          [N.rate, "Reel rate added"],
          [N.multi, "2+ Instagram accounts"],
        ].map(([n, l]) => (
          <div key={l} className="ct-stat">
            <strong>{Number(n || 0).toLocaleString("en-IN")}</strong>
            <span>{l}</span>
          </div>
        ))}
      </div>
      <style>{`
        .ct-more { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin: -8px 0 22px; }
        .ct-stat { display: flex; align-items: baseline; gap: 10px; padding: 12px 16px; border-radius: 14px; background: #fff; border: 1px solid var(--ad-line, #e6e8f0); }
        .ct-stat strong { font-size: 20px; font-weight: 800; color: #1d2340; }
        .ct-stat span { font-size: 12.5px; font-weight: 600; color: var(--ad-muted, #8793a9); }
        @media (max-width: 900px) { .ct-more { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      `}</style>
    </>
  );
}

const ist = (t) => (t ? new Date(t).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "—");
const dayTxt = (d) => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short" });
const msgName = (kind, drip) => {
  if (kind === "start") return (DRIPS[drip] && DRIPS[drip].name) || `Drip ${drip}`;
  return String(drip || "").replace(/_/g, " ").replace(/\b(\d+)$/, "#$1").replace(/^\w/, (c) => c.toUpperCase());
};
const ST = { sent: ["Sent", "ct-ok"], skipped: ["Skipped", "ct-mute"], failed: ["Failed", "ct-bad"], scheduled: ["Scheduled", "ct-wait"], waiting: ["Waiting", "ct-wait"] };

export function CreatorActivity() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("uploads");
  const [days, setDays] = useState(7);
  const [upN, setUpN] = useState(10);
  const [rowN, setRowN] = useState(50);
  const ups = useRpc("admin", "api.admin_upload_log", { p_limit: 500 }, { skip: !open, refreshMs: 120000 });
  const msg = useRpc("admin", "api.admin_message_log", { p_days: days, p_limit: rowN, p_offset: 0 }, { skip: !open || tab !== "messages", refreshMs: 120000 });
  const U = Array.isArray(ups.data) ? ups.data : [];
  const M = msg.data || {};
  const totSent = (M.days || []).reduce((a, d) => a + (d.sent || 0), 0);

  return (
    <section className="ga-card ct-act">
      <button type="button" className="ct-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>
          <b>📤 Uploads &amp; 💬 Messages log</b>
          <small>Who uploaded creators and when · which WhatsApp messages went to how many creators, day by day</small>
        </span>
        <em>{open ? "▴ Hide" : "▾ Show"}</em>
      </button>
      {open && (
        <>
          <div className="ct-tabs">
            <button type="button" className={tab === "uploads" ? "is-on" : ""} onClick={() => setTab("uploads")}>
              📤 Uploads {U.length ? `(${U.length})` : ""}
            </button>
            <button type="button" className={tab === "messages" ? "is-on" : ""} onClick={() => setTab("messages")}>
              💬 Messages
            </button>
            {tab === "messages" && (
              <select value={days} onChange={(e) => (setDays(Number(e.target.value)), setRowN(50))} aria-label="Days">
                {[1, 3, 7, 14, 30].map((d) => (
                  <option key={d} value={d}>
                    Last {d} day{d > 1 ? "s" : ""}
                  </option>
                ))}
              </select>
            )}
          </div>

          {tab === "uploads" && (
            <div className="ct-body">
              {ups.error && <p className="ct-err">{errText(ups.error)}</p>}
              {!U.length && !ups.error && <p className="ct-mutep">{ups.loading ? "Loading uploads…" : "No uploads yet."}</p>}
              {U.length > 0 && (
                <div className="ct-scroll">
                  <table className="ga-table ct-table">
                    <thead>
                      <tr>
                        <th>When</th>
                        <th>By</th>
                        <th>Where</th>
                        <th>Rows</th>
                        <th>Result</th>
                      </tr>
                    </thead>
                    <tbody>
                      {U.slice(0, upN).map((u) => (
                        <tr key={u.source + u.batch}>
                          <td>{ist(u.at)}</td>
                          <td>{u.by || "—"}</td>
                          <td>
                            <b>{u.source === "Creator upload" ? `Creator upload${u.brand ? " · " + u.brand : ""}` : `Campaign sheet · ${u.campaign || "campaign"}`}</b>
                          </td>
                          <td>
                            <b>{u.rows}</b>
                          </td>
                          <td className="ct-res">
                            {u.source === "Creator upload" ? (
                              <>
                                <span className="ct-ok">{u.invited || 0} invited</span>
                                <span className="ct-ok">{u.joined || 0} joined Geek OS</span>
                              </>
                            ) : (
                              <>
                                <span className="ct-ok">{u.new || 0} new</span>
                                <span className="ct-wait">{u.updated || 0} updated</span>
                                {u.skipped ? <span className="ct-bad">{u.skipped} skipped</span> : null}
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {U.length > upN && (
                <button type="button" className="ct-more-btn" onClick={() => setUpN(upN + 10)}>
                  Load more ({Math.min(10, U.length - upN)}) ↓
                </button>
              )}
            </div>
          )}

          {tab === "messages" && (
            <div className="ct-body">
              {msg.error && <p className="ct-err">{errText(msg.error)}</p>}
              {!M.days && !msg.error && <p className="ct-mutep">Loading messages…</p>}
              {M.days && (
                <>
                  <p className="ct-cap">
                    <b>{totSent.toLocaleString("en-IN")}</b> WhatsApp messages sent in the last {days} day{days > 1 ? "s" : ""}
                  </p>
                  <div className="ct-days">
                    {M.days.map((d) => (
                      <div key={d.day} className="ct-day">
                        <small>{dayTxt(d.day)}</small>
                        <strong>{d.sent}</strong>
                        <span>
                          sent{d.skipped ? ` · ${d.skipped} skipped` : ""}
                          {d.failed ? ` · ${d.failed} failed` : ""}
                          {d.waiting ? ` · ${d.waiting} waiting` : ""}
                        </span>
                      </div>
                    ))}
                  </div>

                  <p className="ct-sub">Which message went to how many</p>
                  <div className="ct-scroll">
                    <table className="ga-table ct-table">
                      <thead>
                        <tr>
                          <th>Message</th>
                          <th>Sent</th>
                          <th>Skipped</th>
                          <th>Failed</th>
                          <th>Waiting / scheduled</th>
                          <th>Last sent</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(M.messages || []).map((m) => (
                          <tr key={m.kind + m.drip}>
                            <td>
                              <b>{msgName(m.kind, m.drip)}</b>
                              <small className="ct-k">{m.kind === "start" ? "reminder series" : "one message"}</small>
                            </td>
                            <td>
                              <b>{m.sent}</b>
                            </td>
                            <td>{m.skipped || "—"}</td>
                            <td className={m.failed ? "ct-badt" : ""}>{m.failed || "—"}</td>
                            <td>{m.waiting || "—"}</td>
                            <td>{ist(m.last)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <p className="ct-sub">Every message (newest first)</p>
                  <div className="ct-scroll">
                    <table className="ga-table ct-table">
                      <thead>
                        <tr>
                          <th>When</th>
                          <th>Creator</th>
                          <th>Message</th>
                          <th>Campaign</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(M.rows || []).map((r) => {
                          const s = ST[r.status] || [r.status, ""];
                          return (
                            <tr key={r.id}>
                              <td>{ist(r.status === "scheduled" ? r.not_before : r.at)}</td>
                              <td>{r.name || "—"}</td>
                              <td>{msgName(r.kind, r.drip)}</td>
                              <td>{r.campaign || "—"}</td>
                              <td>
                                <span className={s[1]} title={r.note || ""}>
                                  {s[0]}
                                </span>
                                {r.note && r.status !== "sent" ? <small className="ct-k">{r.note.replace(/^skipped:\s*/i, "")}</small> : null}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {(M.rows || []).length >= rowN && rowN < (M.total || 0) && (
                    <button type="button" className="ct-more-btn" onClick={() => setRowN(rowN + 50)} disabled={msg.loading}>
                      {msg.loading ? "Loading…" : `Load more (${Math.min(50, (M.total || 0) - rowN)}) ↓`}
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </>
      )}
      <style>{`
        .ct-act { margin-bottom: 22px; padding: 0; overflow: hidden; }
        .ct-head { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 20px; border: 0; background: none; text-align: left; font: inherit; cursor: pointer; }
        .ct-head span { display: grid; gap: 2px; }
        .ct-head b { font-size: 15px; color: #1d2340; }
        .ct-head small { font-size: 12.5px; color: var(--ad-muted, #8793a9); }
        .ct-head em { font-style: normal; font-size: 13px; font-weight: 800; color: var(--ad-primary, #5a4bf2); }
        .ct-tabs { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 0 20px 12px; border-bottom: 1px solid var(--ad-line, #e6e8f0); }
        .ct-tabs button { height: 34px; padding: 0 14px; border-radius: 999px; border: 1px solid var(--ad-line, #e6e8f0); background: #fff; font: inherit; font-size: 13px; font-weight: 700; color: #4b4f66; cursor: pointer; }
        .ct-tabs button.is-on { background: var(--ad-primary, #5a4bf2); border-color: transparent; color: #fff; }
        .ct-tabs select { margin-left: auto; height: 34px; padding: 0 10px; border-radius: 10px; border: 1px solid var(--ad-line, #e6e8f0); font: inherit; font-size: 13px; }
        .ct-body { padding: 14px 20px 18px; }
        .ct-scroll { overflow-x: auto; }
        .ct-table td, .ct-table th { white-space: nowrap; }
        .ct-table td small.ct-k { display: block; font-size: 11.5px; color: var(--ad-muted, #8793a9); white-space: normal; max-width: 280px; }
        .ct-res { display: flex; flex-wrap: wrap; gap: 6px; }
        .ct-ok, .ct-wait, .ct-bad, .ct-mute { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 12px; font-weight: 700; }
        .ct-ok { background: #e7f6ee; color: #1c7a4a; }
        .ct-wait { background: #fff4e5; color: #8a5a00; }
        .ct-bad { background: #fdebe8; color: #c0392b; }
        .ct-mute { background: #f1f2f6; color: #6b7088; }
        .ct-badt { color: #c0392b; font-weight: 800; }
        .ct-cap { margin: 0 0 10px; font-size: 13.5px; color: #4b4f66; }
        .ct-days { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; margin-bottom: 18px; }
        .ct-day { display: grid; gap: 1px; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--ad-line, #e6e8f0); background: #fafbfe; }
        .ct-day small { font-size: 11.5px; font-weight: 700; color: var(--ad-muted, #8793a9); }
        .ct-day strong { font-size: 20px; color: #1d2340; }
        .ct-day span { font-size: 11.5px; color: #6b7088; }
        .ct-sub { margin: 16px 0 8px; font-size: 12px; font-weight: 800; letter-spacing: .5px; text-transform: uppercase; color: var(--ad-muted, #8793a9); }
        .ct-more-btn { display: block; margin: 12px auto 0; height: 36px; padding: 0 18px; border-radius: 999px; border: 1px solid #ddd8fb; background: #fff; font: inherit; font-size: 13px; font-weight: 800; color: var(--ad-primary, #5a4bf2); cursor: pointer; }
        .ct-err { color: #c0392b; font-size: 13px; }
        .ct-mutep { color: var(--ad-muted, #8793a9); font-size: 13px; }
      `}</style>
    </section>
  );
}
