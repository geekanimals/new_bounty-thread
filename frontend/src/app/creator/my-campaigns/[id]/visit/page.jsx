"use client";

import { useState } from "react";
import Link from "next/link";
import BountyShell from "@/components/creator/BountyShell";
import TrackerFrame, { useTracker, TrackerWait, StepMismatch } from "@/components/creator/TrackerSteps";
import { safeLink, myVisitBook, myVisitDone, uploadVisitPhoto } from "@/services/creator";

const COVER_TXT = { food: "Food / meal", stay: "Stay", entry: "Entry / experience", travel: "Travel", service: "Service / treatment" };
const cap = (e) => {
  const m = String((e && (e.message || e)) || "Something went wrong — try again");
  return m.charAt(0).toUpperCase() + m.slice(1);
};
const todayIST = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
// "Lunch 12:30 PM (6 creators), Dinner 7:30 PM" → ["Lunch 12:30 PM", "Dinner 7:30 PM"]
const slotList = (s) =>
  String(s || "")
    .split(/[,\n;]+/)
    .map((x) => x.replace(/\(([^)]*creator[^)]*)\)/i, "").trim())
    .filter(Boolean);
const fday = (d) => (d ? new Date(d + "T00:00:00").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }) : "");

/**
 * /creator/my-campaigns/[id]/visit — Physical visit: kahan jaana hai, kab (date + slot), kya covered hai.
 * Team "Visited" mark karti hai → video brief khulta hai, deadline shuru.
 */
export default function VisitStep() {
  const t = useTracker();
  if (!t.m)
    return (
      <BountyShell>
        <TrackerWait t={t} />
      </BountyShell>
    );
  const { c, m } = t;
  const onStep = t.step === "visit";
  const vz = (m._flow && m._flow.visit) || {};
  const bk = m._visit || {};
  const venues = vz.venues || [];
  const days = (m.contract && m.contract.content_days) || (m.terms && m.terms.content_days);

  const sf = (vz.self && typeof vz.self === "object" && vz.self) || {};
  const bookable = !!(sf.place || sf.slot);
  const selfMode = bookable || !!(sf.proof_link || sf.proof_place || sf.proof_photo);

  const body = () => {
    if (!onStep) return <StepMismatch t={t} />;
    if (selfMode) return <SelfVisit t={t} m={m} c={c} vz={vz} sf={sf} bk={bk} venues={venues} days={days} bookable={bookable} />;
    return (
      <>
        <span className="ts-ic">📍</span>
        <h2>{bk.missed_at ? "Your visit was missed — we'll set a new date" : bk.visit_on ? "Your visit is booked" : "We're booking your visit"}</h2>
        {bk.visit_on ? (
          <div className="vs-when">
            <b>{fday(bk.visit_on)}</b>
            {bk.slot && <span>{bk.slot}</span>}
          </div>
        ) : (
          <p>Our team will set your date and time soon — it shows here as soon as it&apos;s booked.</p>
        )}
        {venues.map((v, i) => (
          <div key={i} className="vs-place">
            <b>{v.name}</b>
            {(v.address || v.city) && <span>{[v.address, v.city].filter(Boolean).join(", ")}</span>}
            {v.map_url && (
              <a className="bx-btn bx-btn--ghost" href={safeLink(v.map_url)} target="_blank" rel="noopener noreferrer">
                🗺️ Open in Google Maps ↗
              </a>
            )}
          </div>
        ))}
        <ul className="vs-list">
          {(vz.covers || []).length > 0 && <li>Covered for you: {(vz.covers || []).map((k) => COVER_TXT[k] || k).join(", ")}{vz.plus_one ? " · plus one allowed" : ""}</li>}
          {vz.notes && <li>{vz.notes}</li>}
          <li>Shoot your content at the place. Your video brief opens once the team marks you <b>Visited</b>{days ? ` — post within ${days} days of your visit` : ""}.</li>
        </ul>
        {m.video_brief && (
          <Link href={`${t.base}#brief`} className="bx-btn bx-btn--ghost">
            📖 Read the brief before you go
          </Link>
        )}
      </>
    );
  };

  return (
    <BountyShell>
      <title>{`Your visit — ${c.title} — Bounty`}</title>
      <TrackerFrame t={t} step={onStep ? "visit" : undefined}>
        {body()}
      </TrackerFrame>
      <style>{`
        .vs-when { display: flex; flex-direction: column; gap: 2px; margin: 8px 0 12px; padding: 12px 14px; border-radius: 12px; background: #fbe7b5; }
        .vs-when b { font-family: var(--bx-serif); font-size: 18px; color: #14231a; }
        .vs-when span { font-size: 14px; font-weight: 700; color: #8a5d14; }
        .vs-place { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; margin: 10px 0; padding: 12px 14px; border-radius: 12px; border: 1px solid var(--bx-line); background: #fff; }
        .vs-place b { font-size: 15px; color: #14231a; }
        .vs-place span { font-size: 13.5px; color: var(--bx-muted); }
        .vs-when { position: relative; }
        .vs-link { align-self: flex-start; margin-top: 4px; padding: 0; border: 0; background: none; font-size: 13px; font-weight: 700; color: #8a5d14; text-decoration: underline; cursor: pointer; }
        .vs-two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .vs-gap { margin-top: 8px; }
        .vs-acts { display: flex; gap: 8px; flex-wrap: wrap; margin: 12px 0 6px; }
        .vs-sub { margin: 16px 0 4px; font-size: 13px; font-weight: 700; color: var(--bx-muted); }
        .vs-sub2 { display: block; margin: 2px 0 8px; font-size: 13.5px; color: var(--bx-muted); }
        .vs-box { margin: 12px 0; padding: 14px; border-radius: 12px; border: 1px solid var(--bx-line); background: #fff; }
        .vs-boxh { display: block; font-size: 15px; color: #14231a; }
        .vs-proof { display: flex; flex-wrap: wrap; gap: 10px 16px; align-items: center; margin: 8px 0 12px; padding: 12px 14px; border-radius: 12px; background: #eef7f0; font-size: 13.5px; color: #14231a; }
        .vs-proof a { color: #1c6b3a; font-weight: 700; }
        .vs-proof .vs-link { color: #1c6b3a; margin: 0; }
        @media (max-width: 480px) { .vs-two { grid-template-columns: 1fr; } }
        .vs-list { margin: 10px 0 14px; padding-left: 18px; font-size: 13.5px; line-height: 1.6; color: #14231a; }
      `}</style>
    </BountyShell>
  );
}

/** Creator decides the visit: place / date / slot → "I've visited" + proof */
function SelfVisit({ t, m, c, vz, sf, bk, venues, days, bookable }) {
  const today = todayIST();
  const booked = (!sf.place || !!bk.place_name) && (!sf.slot || !!bk.visit_on);
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState({ place: bk.place_name || "", on: bk.visit_on || "", slot: bk.slot || "" });
  const [p, setP] = useState({ link: bk.place_link || "", address: bk.place_address || "", photo: bk.proof_photo || "" });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const slots = slotList(vz.slots);
  const minDay = vz.window_start && vz.window_start > today ? vz.window_start : today;
  const tooEarly = !!(bk.visit_on && bk.visit_on > today);
  const sent = !!bk.proof_at && !bk.visited_at;
  const [proofEdit, setProofEdit] = useState(false);

  const book = async () => {
    setErr("");
    if (sf.place && !f.place.trim()) return setErr("Write the place you will visit.");
    if (sf.slot && !f.on) return setErr("Choose your visit date.");
    if (sf.slot && !f.slot.trim()) return setErr("Choose your time slot.");
    setBusy("book");
    const r = await myVisitBook(m.participation_id, { place: f.place.trim(), on: f.on, slot: f.slot.trim() });
    setBusy("");
    if (r.error) return setErr(cap(r.error));
    setEdit(false);
    t.reload();
  };
  const done = async () => {
    setErr("");
    if (sf.proof_link && !/^https:\/\//i.test(p.link.trim())) return setErr("Paste the place link — it starts with https://");
    if (sf.proof_place && !p.address.trim()) return setErr("Write the location / address you visited.");
    if (sf.proof_photo && !p.photo && !file) return setErr("Add a photo at the place.");
    setBusy("done");
    let photo = p.photo;
    try {
      if (file) photo = await uploadVisitPhoto(c.id || m.campaign_id, file);
    } catch (e) {
      setBusy("");
      return setErr(cap(e));
    }
    const r = await myVisitDone(m.participation_id, { link: p.link.trim(), address: p.address.trim(), photo });
    setBusy("");
    if (r.error) return setErr(cap(r.error));
    setP((x) => ({ ...x, photo }));
    setFile(null);
    setProofEdit(false);
    t.reload();
  };

  const places = (
    <>
      {venues.map((v, i) => (
        <div key={i} className="vs-place">
          <b>{v.name}</b>
          {(v.address || v.city) && <span>{[v.address, v.city].filter(Boolean).join(", ")}</span>}
          {v.map_url && (
            <a className="bx-btn bx-btn--ghost" href={safeLink(v.map_url)} target="_blank" rel="noopener noreferrer">
              🗺️ Open in Google Maps ↗
            </a>
          )}
        </div>
      ))}
    </>
  );
  const info = (
    <ul className="vs-list">
      {(vz.covers || []).length > 0 && <li>Covered for you: {(vz.covers || []).map((k) => COVER_TXT[k] || k).join(", ")}{vz.plus_one ? " · plus one allowed" : ""}</li>}
      {vz.window_start && vz.window_end && <li>Visit between {fday(vz.window_start)} and {fday(vz.window_end)}.</li>}
      {vz.notes && <li>{vz.notes}</li>}
      <li>
        Shoot your content at the place. Your video brief opens {sf.auto_visited ? "as soon as you add your visit proof" : "once the team checks your proof and marks you Visited"}
        {days ? ` — post within ${days} days of your visit` : ""}.
      </li>
    </ul>
  );

  // 1) choose place / date / slot
  if (bookable && (!booked || edit)) {
    return (
      <>
        <span className="ts-ic">📍</span>
        <h2>{booked ? "Change your visit" : "Book your visit"}</h2>
        <p>{sf.place && sf.slot ? "Choose where and when you will go." : sf.place ? "Choose where you will go." : "Choose the day and time you will go."}</p>
        {sf.place && (
          <>
            <label className="bx-label" htmlFor="vs-place">Place / branch</label>
            <input id="vs-place" className="bx-input" list="vs-places" value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} placeholder={venues[0] ? `e.g. ${venues[0].name}` : "Name of the place and area"} />
            <datalist id="vs-places">
              {venues.map((v, i) => (
                <option key={i} value={[v.name, v.city].filter(Boolean).join(", ")} />
              ))}
            </datalist>
          </>
        )}
        {sf.slot && (
          <div className="vs-two">
            <div>
              <label className="bx-label" htmlFor="vs-on">Date</label>
              <input id="vs-on" type="date" className="bx-input" value={f.on} min={minDay} max={vz.window_end || undefined} onChange={(e) => setF({ ...f, on: e.target.value })} />
            </div>
            <div>
              <label className="bx-label" htmlFor="vs-slot">Time slot</label>
              {slots.length ? (
                <select id="vs-slot" className="bx-input" value={slots.includes(f.slot) ? f.slot : f.slot ? "__other" : ""} onChange={(e) => setF({ ...f, slot: e.target.value === "__other" ? " " : e.target.value })}>
                  <option value="">Choose a slot</option>
                  {slots.map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                  <option value="__other">Another time…</option>
                </select>
              ) : (
                <input id="vs-slot" className="bx-input" value={f.slot} onChange={(e) => setF({ ...f, slot: e.target.value })} placeholder="e.g. 7–8 AM" />
              )}
              {slots.length > 0 && f.slot && !slots.includes(f.slot) && (
                <input className="bx-input vs-gap" value={f.slot.trim()} onChange={(e) => setF({ ...f, slot: e.target.value || " " })} placeholder="Write your time, e.g. 6:30 PM" aria-label="Your time" />
              )}
            </div>
          </div>
        )}
        {err && <p className="bx-err">{err}</p>}
        <div className="vs-acts">
          <button type="button" className="bx-btn" disabled={!!busy} onClick={book}>
            {busy === "book" ? "Saving…" : booked ? "Save changes" : "Book my visit"}
          </button>
          {booked && (
            <button type="button" className="bx-btn bx-btn--ghost" onClick={() => (setEdit(false), setErr(""))}>
              Cancel
            </button>
          )}
        </div>
        {venues.length > 0 && <p className="vs-sub">Places you can go</p>}
        {places}
        {info}
      </>
    );
  }

  const needs = [sf.proof_link && "place link", sf.proof_place && "location", sf.proof_photo && "photo"].filter(Boolean);
  const showForm = !sent || proofEdit;
  return (
    <>
      <span className="ts-ic">{sent ? "⏳" : "📍"}</span>
      <h2>{sent ? "Proof sent — the team will mark you Visited" : bookable ? "Your visit is booked" : "Visit the place"}</h2>
      {(bk.place_name || bk.visit_on) && (
        <div className="vs-when">
          {bk.place_name && <b>{bk.place_name}</b>}
          {bk.visit_on && <span>{fday(bk.visit_on)}{bk.slot ? ` · ${bk.slot}` : ""}</span>}
          {bookable && !bk.proof_at && (
            <button type="button" className="vs-link" onClick={() => (setF({ place: bk.place_name || "", on: bk.visit_on || "", slot: bk.slot || "" }), setEdit(true))}>
              Change
            </button>
          )}
        </div>
      )}
      {!bookable && places}
      {sent && !proofEdit && (
        <div className="vs-proof">
          {bk.place_address && <span>📍 {bk.place_address}</span>}
          {bk.place_link && (
            <a href={safeLink(bk.place_link)} target="_blank" rel="noopener noreferrer">
              🔗 Place link ↗
            </a>
          )}
          {bk.proof_photo && (
            <a href={safeLink(bk.proof_photo)} target="_blank" rel="noopener noreferrer">
              📷 Photo ↗
            </a>
          )}
          <button type="button" className="vs-link" onClick={() => setProofEdit(true)}>
            Edit proof
          </button>
        </div>
      )}
      {showForm && (
        <div className="vs-box">
          <b className="vs-boxh">After your visit</b>
          {tooEarly ? (
            <p className="vs-sub2">You can add this on your visit day ({fday(bk.visit_on)}).</p>
          ) : (
            <>
              <p className="vs-sub2">{needs.length ? `Add your ${needs.join(", ").replace(/, ([^,]*)$/, " and $1")} so we know where you went.` : "Tap below once you have visited."}</p>
              {sf.proof_link && (
                <>
                  <label className="bx-label" htmlFor="vs-link">Place link (Google Maps or Instagram location)</label>
                  <input id="vs-link" className="bx-input" value={p.link} onChange={(e) => setP({ ...p, link: e.target.value })} placeholder="https://maps.app.goo.gl/…" />
                </>
              )}
              {sf.proof_place && (
                <>
                  <label className="bx-label" htmlFor="vs-addr">Location / address</label>
                  <input id="vs-addr" className="bx-input" value={p.address} onChange={(e) => setP({ ...p, address: e.target.value })} placeholder="Branch name, area, city" />
                </>
              )}
              {sf.proof_photo && (
                <>
                  <label className="bx-label" htmlFor="vs-photo">Photo at the place</label>
                  <input id="vs-photo" type="file" accept="image/*" className="bx-input" onChange={(e) => setFile(e.target.files && e.target.files[0])} />
                  {p.photo && !file && <small className="vs-sub2">Photo added ✓ — choose another to replace it.</small>}
                </>
              )}
              {err && <p className="bx-err">{err}</p>}
              <div className="vs-acts">
                <button type="button" className="bx-btn" disabled={!!busy} onClick={done}>
                  {busy === "done" ? "Sending…" : sent ? "Save proof" : "I've visited"}
                </button>
                {proofEdit && (
                  <button type="button" className="bx-btn bx-btn--ghost" onClick={() => (setProofEdit(false), setErr(""))}>
                    Cancel
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
      {info}
      {m.video_brief && (
        <Link href={`${t.base}#brief`} className="bx-btn bx-btn--ghost">
          📖 Read the brief before you go
        </Link>
      )}
    </>
  );
}
