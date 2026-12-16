"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import BountyShell from "@/components/creator/BountyShell";
import { useSession, useCreator, geoLookup, saveAddress, setDefaultAddress, deleteAddress, INDIA_STATES, canonState, phone10, usePrefill, pfName } from "@/services/creator";
import { PrefillTag, PrefillTip } from "@/components/creator/Prefill";
import { INDIA_CITIES } from "@/services/creator/indiaCities";
import { Check, Pin, Trash, Edit } from "@/components/ui/Icons";


// Figma: shuru mein koi saved address nahi (empty) — save karne par list banti hai
const EMPTY = { flat: "", area: "", landmark: "", city: "", state: "", pin: "", name: "", phone: "", notes: "", label: "Home" };
// "Save as": screen ka Work = database ka Office (purane app ke labels)
const LABEL_DB = { Home: "Home", Work: "Office", Other: "Other" };
const LABEL_UI = (l) => (l === "Office" ? "Work" : ["Home", "Other"].includes(l) ? l : l ? "Other" : "Home");
const geo = (body) => geoLookup(body).then((r) => r.data || null);

/* one spelling per city ("Bangalore" → "Bengaluru") so it matches the state's list */
const CITY_ALIAS = {
  banglore: "Bengaluru", bengalore: "Bengaluru", bangaluru: "Bengaluru", blr: "Bengaluru", hydrabad: "Hyderabad", bangalore: "Bengaluru", "bangalore urban": "Bengaluru", "bengaluru urban": "Bengaluru", bombay: "Mumbai", calcutta: "Kolkata", madras: "Chennai",
  gurgaon: "Gurugram", mysore: "Mysuru", mangalore: "Mangaluru", poona: "Pune", trivandrum: "Thiruvananthapuram", cochin: "Kochi", baroda: "Vadodara", vizag: "Visakhapatnam",
  belgaum: "Belagavi", hubli: "Hubballi", "new delhi": "New Delhi" };
const citiesOf = (st) => INDIA_CITIES[st] || [];
/** city from PIN / map → the matching name in that state's list (else the cleaned name itself) */
function fitCity(st, raw) {
  // "Jaipur Municipal Corporation" / "Bangalore Urban" / "Pune District" → "Jaipur" / "Bengaluru" / "Pune"
  const c = String(raw || "").trim().replace(/\s+/g, " ")
    .replace(/\b(municipal corporation|municipal council|nagar nigam|nagar palika|city corporation|corporation|district|urban|rural|city)\b/gi, "").replace(/\s+/g, " ").trim();
  if (!c) return "";
  const k = c.toLowerCase();
  const name = CITY_ALIAS[k] || c;
  const list = citiesOf(st);
  const hit = list.find((x) => x.toLowerCase() === name.toLowerCase()) || list.find((x) => name.toLowerCase().startsWith(x.toLowerCase() + " "));
  return hit || name.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
}
/* when our server can't reach the map service, ask it from the creator's own browser */
async function reverseInBrowser(lat, lon) {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${lat}&lon=${lon}&accept-language=en`);
    const j = await r.json();
    const a = (j && j.address) || {};
    if (a.state || a.postcode) {
      return { ok: true, house: [a.house_number, a.building || a.amenity].filter(Boolean).join(", "), street: [a.road, a.neighbourhood || a.suburb].filter(Boolean).join(", "),
        landmark: a.amenity || a.shop || "", city: a.city || a.town || a.village || a.state_district || a.county || "", state: a.state || "", pin: a.postcode || "", lat, lon };
    }
  } catch {
    /* next */
  }
  try {
    const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`);
    const j = await r.json();
    if (j && (j.principalSubdivision || j.postcode)) return { ok: true, house: "", street: j.locality || "", landmark: "", city: j.city || j.locality || "", state: j.principalSubdivision || "", pin: j.postcode || "", lat, lon };
  } catch {
    /* none */
  }
  return null;
}
/* address suggestions while typing (OpenStreetMap / Photon, from the browser — no key needed) */
async function searchInBrowser(q, state) {
  try {
    // creator already picked a state → show addresses from that state first
    q = state && !q.toLowerCase().includes(state.toLowerCase()) ? `${q}, ${state}` : q;
    const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&lang=en&bbox=68.1,6.5,97.4,35.7`);
    const j = await r.json();
    return ((j && j.features) || [])
      .filter((x) => (x.properties || {}).countrycode === "IN")
      .map((x) => {
        const p = x.properties || {};
        const [lon, lat] = (x.geometry && x.geometry.coordinates) || [];
        return {
          title: p.name || [p.housenumber, p.street].filter(Boolean).join(" ") || p.city || "",
          sub: [p.street && p.name !== p.street ? p.street : "", p.district || p.locality, p.city, p.state, p.postcode].filter(Boolean).join(", "),
          house: p.housenumber || (p.type === "house" ? p.name || "" : ""),
          // a road result's own name is the road ("100 Feet Road") — keep it with the area
          street: [p.type === "street" ? p.name : p.street, p.district || p.locality].filter(Boolean).join(", ") || (p.type !== "city" ? p.name || "" : ""),
          city: p.city || p.county || "",
          state: p.state || "",
          pin: p.postcode || "",
          lat,
          lon,
        };
      });
  } catch {
    return [];
  }
}

/** database address → form / list shape */
const fromDb = (a) => ({
  id: a.address_id,
  flat: a.line1 || "",
  area: a.line2 || "",
  landmark: a.landmark || "",
  city: a.city || "",
  state: canonState(a.state) || a.state || "",
  pin: a.postal_code || "",
  name: a.recipient_name || "",
  phone: phone10(a.recipient_phone),
  notes: a.delivery_instructions || "",
  label: LABEL_UI(a.label),
  isDefault: !!a.is_default,
  lat: a.lat,
  lng: a.lng,
});

/** /creator/profile/address — brands kit kahan bhejein (saved list + naya address) — upsert_address / delete_address */
export default function Address() {
  const [s] = useSession();
  const c = useCreator();
  const list = (c.profile?.addresses || []).map(fromDb).sort((x, y) => (y.isDefault ? 1 : 0) - (x.isDefault ? 1 : 0));
  const [makeDefault, setMakeDefault] = useState(true);
  const [f, setF] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [search, setSearch] = useState("");
  const [notesOpen, setNotesOpen] = useState(true);
  const [tried, setTried] = useState(false);
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);
  const [pinInfo, setPinInfo] = useState(null);
  const [coords, setCoords] = useState(null);
  const filled = useRef(false);
  const [sugg, setSugg] = useState([]);
  const typed = useRef(false); // suggestions only for what the creator types (not when location fills the box)
  const [cityOther, setCityOther] = useState(false);
  useEffect(() => {
    const q = search.trim();
    if (!typed.current || q.length < 3) {
      setSugg([]);
      return;
    }
    let live = true; // a slower, older answer must not replace the newest one
    const t = setTimeout(async () => {
      let r = await searchInBrowser(q, f.state);
      if (!r.length && f.state) r = await searchInBrowser(q, ""); // nothing in that state → search all of India
      if (live) setSugg(r);
    }, 450);
    return () => {
      live = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);
  const pick = (x) => {
    typed.current = false;
    setSugg([]);
    setSearch([x.title, x.sub].filter(Boolean).join(", "));
    setF((o) => {
      const st = canonState(x.state) || o.state;
      return {
        ...o,
        flat: x.house || o.flat,
        area: x.street || o.area,
        state: st,
        city: fitCity(st, x.city) || o.city,
        pin: x.pin ? String(x.pin).replace(/\D/g, "").slice(0, 6) : o.pin,
      };
    });
    if (x.lat && x.lon) setCoords({ lat: x.lat, lon: x.lon });
    flash("Address filled — check the flat / house number");
  };
  const setState = (e) => {
    const st = e.target.value;
    setF((o) => ({ ...o, state: st, city: citiesOf(st).includes(o.city) ? o.city : "" }));
    setCityOther(false);
  };
  const cityList = citiesOf(f.state);

  // Receiver: apna naam + WhatsApp number pehle se
  useEffect(() => {
    if (filled.current || !c.ready || !c.profile) return;
    filled.current = true;
    // signup wali city bhi pehle se (PIN daalte hi India Post wali city/state aa jaati hai)
    // city comes from the PIN / location / the creator's pick — not prefilled (it was showing without a state)
    setF((x) => ({ ...x, name: x.name || s.name || "", phone: x.phone || phone10(s.phone) }));
    if ((c.profile.addresses || []).length) setMakeDefault(false);
  }, [c, s.name, s.phone, s.city]);

  // Bulk sheet ka address (hamare paas pehle se) — sirf jab koi saved address nahi; save "Save address" par hi
  const pf = usePrefill();
  const [fromPf, setFromPf] = useState({});
  const pfDone = useRef(false);
  useEffect(() => {
    if (pfDone.current || !pf || !filled.current) return;
    // creator ka data isi commit mein set ho raha ho sakta hai — agle tick par lagao (state ke upar)
    const t = setTimeout(() => {
      pfDone.current = true;
      const a = pf.address;
      if (!a || !a.line1 || (c.profile?.addresses || []).length) return;
      const parts = String(a.line1).split(",").map((x) => x.trim()).filter(Boolean);
      const cand = {
        flat: parts.length > 1 ? parts[0] : String(a.line1).trim(),
        area: parts.length > 1 ? parts.slice(1).join(", ") : "",
        state: canonState(a.state || pf.state) || "",
        city: fitCity(canonState(a.state || pf.state), a.city || pf.city || ""),
        pin: String(a.postal_code || "").replace(/\D/g, "").slice(0, 6),
        name: pfName(pf.name).full,
      };
      const got = {};
      setF((x) => {
        const nx = { ...x };
        Object.keys(cand).forEach((k) => {
          if (cand[k] && !String(x[k] || "").trim()) {
            nx[k] = cand[k];
            got[k] = true;
          }
        });
        setTimeout(() => setFromPf({ ...got }), 0);
        return nx;
      });
    }, 0);
    return () => clearTimeout(t);
  }, [pf, c, s.city]);

  const flash = (t) => {
    setToast(t);
    setTimeout(() => setToast(""), 2400);
  };
  const set = (k) => (e) => {
    setF({ ...f, [k]: e.target.value });
    if (fromPf[k]) setFromPf({ ...fromPf, [k]: false });
  };
  // PIN: 6 digit hote hi city/state (geo-lookup "pincode" — India Post)
  const setPin = async (e) => {
    const pin = e.target.value.replace(/\D/g, "").slice(0, 6);
    setF((x) => ({ ...x, pin }));
    setPinInfo(null);
    if (!/^[1-9]\d{5}$/.test(pin)) return;
    const r = await geo({ action: "pincode", pin });
    if (r && r.ok) {
      setPinInfo(r);
      setF((x) => {
        const st = canonState(r.state) || x.state;
        return { ...x, state: st, city: x.city && st === x.state ? x.city : fitCity(st, r.city || r.district || "") };
      });
    }
  };
  // 📍 current location → geo-lookup "reverse"
  const useLocation = () => {
    if (!navigator.geolocation) return flash("Location isn't available in this browser — type the address.");
    flash("📍 Locating…");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        let r = await geo({ action: "reverse", lat: pos.coords.latitude, lon: pos.coords.longitude }).catch(() => null);
        if (!r || !r.ok) r = await reverseInBrowser(pos.coords.latitude, pos.coords.longitude);
        if (!r || !r.ok) return flash("Couldn't look up your address — please type it.");
        setF((x) => {
          const st = canonState(r.state) || x.state;
          return {
            ...x,
            flat: r.house || x.flat,
            area: r.street || x.area,
            landmark: r.landmark ? "Near " + r.landmark : x.landmark,
            state: st,
            city: fitCity(st, r.city) || x.city,
            pin: r.pin ? String(r.pin).replace(/\D/g, "").slice(0, 6) : x.pin,
          };
        });
        setCoords({ lat: r.lat, lon: r.lon });
        setSearch([r.street, r.city].filter(Boolean).join(", "));
        flash("Location found — check the flat / house number");
      },
      () => flash("Location permission was denied — type the address."),
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };
  const req = ["pin", "city", "state", "flat", "area", "landmark", "name", "phone"];
  const bad = (k) => tried && (!f[k] || (k === "pin" && f.pin.length !== 6) || (k === "phone" && f.phone.length !== 10));
  const valid = req.every((k) => f[k]) && f.pin.length === 6 && f.phone.length === 10;

  const submit = async (e) => {
    e.preventDefault();
    setTried(true);
    if (!valid || busy) return;
    if (f.name.trim().split(/\s+/).length < 2) return flash("Add the receiver's full name (first and last).");
    if (!/^[6-9]\d{9}$/.test(f.phone)) return flash("Enter a valid 10-digit mobile number.");
    if (pinInfo && canonState(pinInfo.state) && canonState(pinInfo.state) !== f.state) return flash(`This PIN code is in ${pinInfo.state} — please pick that state.`);
    setBusy(true);
    try {
      // map par address check (geo-lookup "verify") — purane form jaisa
      const chk = await geo({ action: "verify", pin: f.pin, line1: f.flat.trim(), line2: f.area.trim(), landmark: f.landmark.trim(), city: f.city.trim(), state: f.state });
      if (chk && chk.ok && chk.pin_ok === false) throw new Error("This PIN code doesn't exist — please check it.");
      const at = chk && chk.found ? { lat: chk.lat, lon: chk.lon } : coords;
      const payload = {
        recipient_name: f.name.trim(),
        recipient_phone: "+91" + f.phone,
        line1: f.flat.trim(),
        line2: f.area.trim(),
        landmark: f.landmark.trim(),
        city: f.city.trim(),
        state: f.state,
        postal_code: f.pin,
        country: "India",
        delivery_instructions: f.notes.trim() || null,
        lat: at ? Math.round(at.lat * 1e6) / 1e6 : null,
        lng: at ? Math.round(at.lon * 1e6) / 1e6 : null,
        map_verified: !!(chk && chk.found && chk.near_pin !== false && chk.state_ok !== false),
        label: LABEL_DB[f.label] || "Other",
        is_default: editId ? undefined : makeDefault || list.length === 0,
      };
      if (editId) payload.address_id = editId;
      if (payload.is_default === undefined) delete payload.is_default;
      await saveAddress(payload);
      flash(editId ? "Address updated" : "Address saved");
      setF({ ...EMPTY, name: s.name || "", phone: phone10(s.phone) });
      setFromPf({});
      setEditId(null);
      setTried(false);
      setSearch("");
      setCoords(null);
    } catch (ex) {
      flash("Couldn't save: " + (ex.message || ex));
    }
    setBusy(false);
  };
  const makeDef = async (a) => {
    try {
      await setDefaultAddress(a.id);
      flash("Default address updated");
    } catch (ex) {
      flash("Couldn't save: " + (ex.message || ex));
    }
  };
  const remove = async (a) => {
    if (!window.confirm(`Delete your ${a.label} address?`)) return;
    try {
      await deleteAddress(a.id);
      flash("Address deleted");
    } catch (ex) {
      flash("Couldn't delete: " + (ex.message || ex));
    }
  };
  const edit = (a) => {
    setFromPf({});
    setF({ ...EMPTY, ...a });
    setEditId(a.id);
    document.getElementById("ga-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <BountyShell>
      <title>Delivery address — Bounty</title>
      <Link href="/creator/profile" className="pf-back">
        ← My profile
      </Link>

      <section className="pf-card ad">
        <div className="ga-head">
          <h1>Delivery addresses *</h1>
          <span>Every field required · checked on the map</span>
        </div>

        {list.length > 0 && (
          <ul className="ga-list">
            {list.map((a) => (
              <li key={a.id} className={a.isDefault ? "is-default" : ""}>
                <span className="ga-list__pin">
                  <Pin size={15} />
                </span>
                <div className="ga-list__txt">
                  <strong>
                    {a.label} {a.isDefault && <em className="ga-def">Default</em>}
                  </strong>
                  <p>
                    {a.name} · +91 {a.phone}
                    <br />
                    {a.flat}, {a.area}, {a.landmark}, {a.city}, {a.state} — {a.pin}
                  </p>
                </div>
                <div className="ga-list__act">
                  {!a.isDefault && (
                    <button type="button" onClick={() => makeDef(a)}>
                      Make default
                    </button>
                  )}
                  <button type="button" onClick={() => edit(a)} aria-label={`Edit ${a.label} address`}>
                    <Edit size={13} /> Edit
                  </button>
                  <button
                    type="button"
                    className="is-red"
                    onClick={() => remove(a)}
                    aria-label={`Delete ${a.label} address`}
                  >
                    <Trash size={13} /> Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <form id="ga-form" className="ga-form" onSubmit={submit} noValidate>
          <h2>{editId ? "Edit address" : "Add a new address"}</h2>

          <div className="ga-search">
            <label className="ga-label" htmlFor="ga-q">
              🔎 Search your address
            </label>
            <input
              id="ga-q"
              className="pf-input ga-in"
              placeholder="Type your building, society, street or area…"
              autoComplete="off"
              value={search}
              onChange={(e) => {
                typed.current = true;
                setSearch(e.target.value);
              }}
            />
            {sugg.length > 0 && (
              <ul className="ga-sugg" role="listbox">
                {sugg.map((x, i) => (
                  <li key={i}>
                    <button type="button" onClick={() => pick(x)}>
                      <b>{x.title}</b>
                      {x.sub && <small>{x.sub}</small>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" className="ga-loc" onClick={useLocation}>
              📍 Use my current location
            </button>
          </div>

          <div className="ga-grid">
            <div className="ga-pinbox">
              <label className="ga-label" htmlFor="ga-pin">
                PIN code <i>*</i> <PrefillTag show={!!fromPf.pin} />
              </label>
              <input id="ga-pin" className="pf-input ga-in ga-pin" inputMode="numeric" placeholder="6-digit PIN — fills city & state" value={f.pin} onChange={setPin} />
              {bad("pin") && <p className="bx-err">Enter a 6-digit PIN.</p>}
            </div>
            <div className="ga-blank" />
            <div>
              <label className="ga-label" htmlFor="ga-state">
                State <i>*</i> <PrefillTag show={!!fromPf.state} />
              </label>
              <select id="ga-state" className="pf-input ga-in" value={f.state} onChange={setState}>
                <option value="">Choose a state</option>
                {INDIA_STATES.map((st) => (
                  <option key={st}>{st}</option>
                ))}
              </select>
              {bad("state") && <p className="bx-err">Required.</p>}
            </div>
            <div>
              <label className="ga-label" htmlFor="ga-city">
                Town/City <i>*</i> <PrefillTag show={!!fromPf.city} />
              </label>
              {cityOther || (f.state && !cityList.length) ? (
                <>
                  <input id="ga-city" className="pf-input ga-in" value={f.city} onChange={set("city")} placeholder="Type your town or city" autoFocus={cityOther} />
                  {cityList.length > 0 && (
                    <button type="button" className="ga-link" onClick={() => (setCityOther(false), setF((o) => ({ ...o, city: "" })))}>
                      ← Pick from the list
                    </button>
                  )}
                </>
              ) : (
                <select
                  id="ga-city"
                  className="pf-input ga-in"
                  value={f.city}
                  disabled={!f.state}
                  onChange={(e) => (e.target.value === "__other" ? (setCityOther(true), setF((o) => ({ ...o, city: "" }))) : setF((o) => ({ ...o, city: e.target.value })))}
                >
                  <option value="">{f.state ? "Choose your city" : "Choose the state first"}</option>
                  {f.city && !cityList.includes(f.city) && <option value={f.city}>{f.city}</option>}
                  {cityList.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                  <option value="__other">Not in the list — type it</option>
                </select>
              )}
              {bad("city") && <p className="bx-err">Required.</p>}
            </div>
            <div className="ga-full">
              <label className="ga-label" htmlFor="ga-flat">
                Flat, House no., Building, Apartment <i>*</i> <PrefillTag show={!!fromPf.flat} />
              </label>
              <input id="ga-flat" className="pf-input ga-in" placeholder="E.g. B-204, Green Park Society" value={f.flat} onChange={set("flat")} />
              {bad("flat") && <p className="bx-err">Required.</p>}
            </div>
            <div className="ga-full">
              <label className="ga-label" htmlFor="ga-area">
                Area, Street, Sector, Village <i>*</i> <PrefillTag show={!!fromPf.area} />
              </label>
              <input id="ga-area" className="pf-input ga-in" placeholder="Start typing — pick from the list" value={f.area} onChange={set("area")} />
              {bad("area") && <p className="bx-err">Required.</p>}
            </div>
            <div className="ga-full">
              <label className="ga-label" htmlFor="ga-land">
                Landmark <i>*</i>
              </label>
              <input id="ga-land" className="pf-input ga-in" placeholder="Type a nearby place — e.g. Apollo" value={f.landmark} onChange={set("landmark")} />
              {bad("landmark") && <p className="bx-err">Required.</p>}
            </div>
            <div>
              <label className="ga-label" htmlFor="ga-name">
                Receiver's full name <i>*</i>
              </label>
              <input id="ga-name" className="pf-input ga-in" value={f.name} onChange={set("name")} />
              {bad("name") && <p className="bx-err">Required.</p>}
            </div>
            <div>
              <label className="ga-label" htmlFor="ga-phone">
                Mobile number <i>*</i>
              </label>
              <div className="ga-phone">
                <span>+91</span>
                <input id="ga-phone" className="pf-input ga-in" inputMode="numeric" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })} />
              </div>
              {bad("phone") && <p className="bx-err">Enter a 10-digit number.</p>}
            </div>
          </div>

          {/* Delivery instructions (optional) — Figma: link khulte hi textarea */}
          <button type="button" className="ga-notes-btn" onClick={() => setNotesOpen(!notesOpen)} aria-expanded={notesOpen}>
            Delivery instructions (optional)
          </button>
          {notesOpen && <textarea className="pf-input ga-notes" rows={2} placeholder="E.g. call before delivery, gate code, best time" value={f.notes} onChange={set("notes")} />}

          <label className="pf-label ga-saveas" htmlFor="ga-label">
            Save as
          </label>
          <select id="ga-label" className="pf-input ga-in ga-labelsel" value={f.label} onChange={set("label")}>
            <option>Home</option>
            <option>Work</option>
            <option>Other</option>
          </select>

          <label className="ga-default">
            <input type="checkbox" checked={makeDefault} onChange={(e) => setMakeDefault(e.target.checked)} />
            Make this my default address
          </label>

          {tried && !valid && <p className="bx-err">Please fill all required fields.</p>}
          <div className="ga-btns">
            {editId && (
              <button
                type="button"
                className="ga-cancel"
                onClick={() => {
                  setF(EMPTY);
                  setFromPf({});
                  setEditId(null);
                  setTried(false);
                }}
              >
                Cancel
              </button>
            )}
            <button type="submit" className="pf-btn ga-save" disabled={busy}>
              {busy ? "Saving…" : editId ? "Update address" : "Save address"}
            </button>
          </div>
          <PrefillTip
            show={Object.values(fromPf).some(Boolean)}
            text="We've filled in the address you shared with us earlier. If it's correct, tap Save address. If anything is wrong, just edit it first."
          />
          <p className="ga-foot">Your full address is private, used only for campaign logistics you approve — never shown in search or to brands.</p>
        </form>
      </section>

      {toast && (
        <div className="bx-toast" role="status">
          <Check size={14} /> {toast}
        </div>
      )}

      <style>{`
        /* Figma: DM Sans form card — header line, safed inputs, "Private" chip */
        .pf-back { display: inline-block; margin: 4px 0 26px; font-size: 14px; font-weight: 700; color: var(--bx-ink); }
        .pf-back:hover { color: var(--bx-red); }
        .pf-card { padding: 20px 20px 18px; border-radius: 16px; background: rgba(251,241,220,.82); border: 1px solid var(--bx-line); box-shadow: 0 10px 24px -20px rgba(60,40,10,.45); }
        .pf-h { margin: 0 0 12px; padding-bottom: 14px; font-family: var(--bx-sans); font-size: 15px; font-weight: 700; letter-spacing: -0.1px; border-bottom: 1px solid var(--bx-line); }
        .pf-label { display: flex; align-items: center; gap: 8px; margin: 0 0 7px; font-size: 12.5px; font-weight: 600; color: #6b5a3a; }
        .pf-label small { padding: 1px 6px; border-radius: 5px; background: #ebe2cd; font-size: 10px; font-weight: 600; color: #7a8290; }
        .pf-input { width: 100%; height: 38px; padding: 0 10px; border-radius: 10px; border: 1px solid #d9c9a3; background: #fffdf8; outline: none; font-size: 14px; font-weight: 500; color: var(--bx-ink); }
        .pf-input::placeholder { color: #757575; }
        .pf-input:focus { border-color: var(--bx-gold); box-shadow: 0 0 0 3px rgba(232,176,74,.2); }
        select.pf-input { appearance: none; }
        textarea.pf-input { height: auto; padding: 9px 10px; }
        .pf-hint { margin: 6px 0 0; font-size: 12px; color: #6b5a3a; }
        .pf-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 38px; padding: 0 16px; border: 0; border-radius: 999px; background: var(--bx-green); color: var(--bx-cream); font-family: var(--bx-jak); font-size: 14px; font-weight: 700; white-space: nowrap; }
        .pf-btn:disabled { opacity: .5; cursor: not-allowed; }
        @media (max-width: 767px) {
          .pf-back { margin-bottom: 20px; }
          .pf-card { padding: 16px; }
        }
        .ga-head { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; margin: 0 -20px; padding: 0 20px 12px; border-bottom: 1px solid var(--bx-line); }
        .ga-head h1 { font-family: var(--bx-sans); font-size: 15px; font-weight: 700; letter-spacing: -0.1px; }
        .ga-head span { font-size: 12px; color: #6b5a3a; text-align: right; }
        .ga-list { list-style: none; margin: 14px 0 0; padding: 0; display: grid; gap: 10px; max-width: 640px; }
        .ga-list li { display: flex; gap: 12px; align-items: flex-start; padding: 12px 14px; border-radius: 12px; border: 1px solid #d9c9a3; background: #fffdf8; }
        .ga-list li.is-default { border-color: var(--bx-teal); }
        .ga-list__pin { width: 30px; height: 30px; flex-shrink: 0; border-radius: 9px; background: #f6e3bd; color: var(--bx-red); display: grid; place-items: center; }
        .ga-list__txt { flex: 1; min-width: 0; }
        .ga-list__txt strong { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 700; }
        .ga-def { font-style: normal; padding: 1px 7px; border-radius: 5px; background: #d3eeec; color: #1f6f69; font-size: 10.5px; font-weight: 700; }
        .ga-list__txt p { margin: 4px 0 0; font-size: 12.5px; color: #6b5a3a; line-height: 1.5; overflow-wrap: anywhere; }
        .ga-list__act { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
        .ga-list__act button { display: inline-flex; align-items: center; gap: 4px; height: 30px; padding: 0 10px; border-radius: 999px; border: 1px solid #d9c9a3; background: #fffdf8; font-size: 12px; font-weight: 700; }
        .ga-list__act button.is-red { color: var(--bx-red); }
        .ga-form { margin-top: 18px; scroll-margin-top: 90px; max-width: 640px; }
        .ga-form h2 { font-family: var(--bx-sans); font-size: 16px; font-weight: 700; margin-bottom: 10px; }
        .ga-label { display: flex; align-items: center; gap: 4px; margin: 0 0 6px; font-size: 13.5px; font-weight: 700; color: var(--bx-ink); }
        .ga-label i { font-style: normal; color: #dc2626; }
        .ga-in { height: 40px; padding: 0 12px; border-radius: 12px; }
        .ga-sugg { list-style: none; margin: 6px 0 4px; padding: 6px; border-radius: 12px; background: #fff; border: 1px solid #cfd6bf; box-shadow: 0 10px 24px -14px rgba(0,0,0,.3); max-height: 280px; overflow-y: auto; }
        .ga-sugg button { width: 100%; display: flex; flex-direction: column; gap: 2px; text-align: left; padding: 9px 10px; border: 0; border-radius: 9px; background: transparent; cursor: pointer; }
        .ga-sugg button:hover { background: #f3f1e4; }
        .ga-sugg b { font-size: 14px; }
        .ga-sugg small { font-size: 12px; opacity: .7; }
        .ga-link { margin-top: 6px; border: 0; background: none; padding: 0; font-size: 12.5px; font-weight: 700; text-decoration: underline; cursor: pointer; color: inherit; }
        .ga-search { padding: 12px 12px 12px; border-radius: 12px; background: #e9e7d6; border: 1px solid #cfd6bf; }
        .ga-search .ga-label { margin-bottom: 8px; }
        .ga-search .ga-in { height: 44px; padding: 0 14px; }
        .ga-loc { display: inline-flex; align-items: center; gap: 4px; height: 40px; margin-top: 8px; padding: 0 14px; border-radius: 12px; border: 1px solid #c9b88f; background: #fffdf8; font-family: var(--bx-jak); font-size: 14px; font-weight: 700; color: var(--bx-ink); }
        .ga-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px 12px; margin-top: 18px; }
        .ga-pinbox { max-width: 220px; }
        .ga-full { grid-column: 1 / -1; }
        .ga-pin::placeholder { letter-spacing: 2px; }
        .ga-pin { letter-spacing: 2px; }
        .ga-phone { display: flex; }
        .ga-phone span { display: grid; place-items: center; padding: 0 10px; border: 1px solid #d9c9a3; border-right: 0; border-radius: 12px 0 0 12px; background: #efebe3; font-size: 14px; font-weight: 600; }
        .ga-phone .ga-in { border-radius: 0 12px 12px 0; min-width: 0; }
        .ga-notes-btn { display: block; margin: 14px 12px 0; padding: 0; border: 0; background: none; font-size: 13.5px; font-weight: 700; color: #007185; }
        .ga-notes { margin-top: 8px; }
        .ga-saveas { margin: 12px 0 6px; }
        .ga-labelsel { max-width: 532px; }
        .ga-default { display: flex; align-items: center; gap: 8px; margin: 12px 0 0; font-size: 13px; color: var(--bx-ink); cursor: pointer; }
        .ga-default input { width: 14px; height: 14px; margin: 0; accent-color: var(--bx-green); }
        .ga-btns { display: flex; gap: 10px; margin: 14px 0 0; }
        .ga-save { height: 40px; padding: 0 18px; }
        .ga-cancel { height: 40px; padding: 0 16px; border-radius: 999px; border: 1px solid #d9c9a3; background: #fffdf8; font-weight: 700; }
        .ga-foot { margin: 14px 0 0; font-size: 12px; line-height: 1.5; color: #6b5a3a; }
        @media (max-width: 767px) {
          .ga-head { margin: 0 -16px; padding: 0 16px 14px; }
          .ga-head h1 { max-width: 90px; }
          .ga-grid { grid-template-columns: 1fr; }
          .ga-blank { display: none; }
          .ga-pinbox { max-width: none; }
          .ga-list li { flex-wrap: wrap; }
          .ga-list__act { width: 100%; justify-content: flex-start; }
        }
      `}</style>
    </BountyShell>
  );
}
