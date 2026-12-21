"use client";

import { useState } from "react";
import Wizard, { Field, useDraft, useBrands, uploadCampaignFile, newProduct } from "@/components/admin/campaign/Wizard";

const TYPES = ["Barter", "Paid", "Barter + Paid", "Physical visit", "Monthly programme"];
// Physical visit — "Creator decides the visit": team ticks what the creator chooses / proves
const SELF = [
  ["place", "Creator picks the place", "Any branch / outlet — the creator writes where they will go (the places above are suggestions)"],
  ["slot", "Creator picks their own date & slot", "Inside the visit window — they can change it until they go"],
  ["proof_link", "After the visit: place link", "Google Maps or Instagram location link of where they went"],
  ["proof_place", "After the visit: location / address", "Branch name, area or full address"],
  ["proof_photo", "After the visit: photo at the place", "One photo taken at the place"],
  ["auto_visited", "Mark Visited automatically", "Their proof opens the video brief at once. Off = the team checks the proof and marks Visited"],
];
const COVERS = [["food", "Food / meal"], ["stay", "Stay (hotel / room)"], ["entry", "Entry / experience"], ["travel", "Travel"], ["service", "Service / treatment"]];

/* Figma: New campaign — 1 Basics */
export default function NewCampaignBasics() {
  const { d, set } = useDraft();
  const BRANDS = useBrands(); // Brand CRM (api.brand_list)
  const [err, setErr] = useState("");
  const [up, setUp] = useState("");
  const visit = d.type === "Physical visit";
  const monthly = d.type === "Monthly programme";
  const paid = d.type === "Paid" || visit || monthly;
  const barter = d.type === "Barter";
  const vPaid = visit && d.vMode !== "experience";
  const venues = Array.isArray(d.vVenues) && d.vVenues.length ? d.vVenues : [{ name: "", address: "", map: "", city: "" }];
  const setVenue = (i, k, v) => set("vVenues", venues.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const covers = Array.isArray(d.vCovers) ? d.vCovers : [];
  const vSelf = (d.vSelf && typeof d.vSelf === "object" && d.vSelf) || {};
  const prods = Array.isArray(d.products) ? d.products : [];
  const setProd = (i, k, v) => set("products", prods.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const files = Array.isArray(d.files) ? d.files : [];
  const addFiles = async (list, kind) => {
    setErr("");
    let acc = files.slice();
    for (const f of list) {
      setUp(`Uploading ${f.name}…`);
      try {
        const r = await uploadCampaignFile(f, kind);
        if (kind === "cover") set("cover", r.url);
        else if (kind === "wa") set("waImage", r.url);
        else {
          acc = [...acc, r];
          set("files", acc);
        }
      } catch (e) {
        setErr(e.message || String(e));
      }
    }
    setUp("");
  };
  const next = () => {
    if (!d.name.trim() || !d.brand.trim()) {
      setErr("Add a campaign name and brand to continue.");
      return false;
    }
    setErr("");
  };
  return (
    <Wizard step={0} draft={{ d, set }} onNext={next} error={err}>
      <p className="nc-sec">Campaign type</p>
      <div className="ga-tabs nb-types" role="radiogroup" aria-label="Campaign type">
        {TYPES.map((t) => (
          <button key={t} type="button" role="radio" aria-checked={d.type === t} className={`ga-tab ${d.type === t ? "is-on" : ""}`} onClick={() => set("type", t)}>
            {t}
          </button>
        ))}
      </div>
      <p className="nb-hint">The creator journey, product and payout fields adapt to campaign type.</p>
      <div className="nc-grid">
        <Field label="Campaign name *" k="name" d={d} set={set} placeholder="e.g. Winter Essentials Launch" />
        <div className="nc-field">
          <label className="nc-label" htmlFor="nc-brand">
            Brand *
          </label>
          <input
            id="nc-brand"
            className="ga-input nc-input nb-brand"
            list="nb-brands"
            value={d.brand}
            onChange={(e) => {
              const v = e.target.value;
              const hit = BRANDS.find((b) => String(b.name).toLowerCase() === v.trim().toLowerCase());
              set("brand", v);
              set("brandId", hit ? hit.brand_id : ""); // CRM ka brand mila to uska id, warna naya brand
            }}
          />
          <datalist id="nb-brands">
            {BRANDS.map((b) => (
              <option key={b.brand_id} value={b.name} />
            ))}
          </datalist>
        </div>
        <Field label="Objective" k="objective" d={d} set={set} options={["Awareness", "Engagement", "Sales / Conversions", "UGC content", "Product launch", "App installs", "Store visits"]} />
        <Field label="Target creator count" k="target" d={d} set={set} type="number" />
        <Field label="Status" k="status" d={d} set={set} options={["Draft", "Live", "Shortlist"]} />
        {!paid && (
          <Field
            label="Barter kind"
            k="subtype"
            d={d}
            set={(k, v) => {
              set(k, v);
              // PR package = gift; content is optional — a new campaign starts with no deliverables (add some on the next step if wanted)
              if (v === "pr_package" && !d.editId) {
                set("reels", "0");
                set("stories", "0");
              }
            }}
            options={[
              ["normal_barter", "Normal — product for content"],
              ["celebrity_story", "Story — celebrity / story shout-out"],
              ["pr_package", "PR package — gift, no fixed content"],
            ]}
          />
        )}
        <Field label="Start date" k="startDate" d={d} set={set} type="date" />
        <Field label="End date" k="endDate" d={d} set={set} type="date" />
        {!barter && (!visit || vPaid) && <Field label="Budget (₹)" k="budget" d={d} set={set} type="number" placeholder="e.g. 100000" />}
        {!barter && !monthly && (!visit || vPaid) && <Field label="Pay creators within (days after the post)" k="payDue" d={d} set={set} type="number" placeholder="7" />}
      </div>

      {(d.type === "Paid" || d.type === "Barter + Paid") && (
        <div className="nv" id="nc-fee">
          <p className="nc-sec">💰 Creator fee — one price for all the deliverables</p>
          <div className="ga-tabs nb-types" role="radiogroup" aria-label="How the creator fee is decided">
            {[
              ["fixed", "🔒 Fixed fee for every creator"],
              ["quote", "💬 Creator quotes their fee"],
            ].map(([k, l]) => (
              <button key={k} type="button" role="radio" aria-checked={(d.feeMode || "fixed") === k} className={`ga-tab ${(d.feeMode || "fixed") === k ? "is-on" : ""}`} onClick={() => set("feeMode", k)}>
                {l}
              </button>
            ))}
          </div>
          {d.feeMode === "manual" && (
            <p className="nb-hint">This campaign was made before this setting — each creator&apos;s fee is set by hand in 💰 Payments. Pick one above to change it.</p>
          )}
          {(d.feeMode || "fixed") === "fixed" && (
            <>
              <div className="nc-grid">
                <Field label="Fee per creator (₹) *" k="feeFixed" d={d} set={set} type="number" placeholder="e.g. 5000" />
                <Field label="Advance before the video (%)" k="feeAdvance" d={d} set={set} type="number" placeholder="0" />
              </div>
              <p className="nb-hint">Creators see this fee before they apply. It is set for each creator as soon as they are approved, and the agreement goes out. You can still change one creator&apos;s fee in 💰 Payments.</p>
            </>
          )}
          {d.feeMode === "quote" && (
            <>
              <div className="nc-grid">
                <Field label="Lowest fee a creator can ask (₹, optional)" k="feeMin" d={d} set={set} type="number" placeholder="e.g. 2000" />
                <Field label="Highest fee a creator can ask (₹, optional)" k="feeMax" d={d} set={set} type="number" placeholder="e.g. 8000" />
              </div>
              <p className="nb-hint">Each creator types the fee they want when they apply. In 💰 Payments you can accept it or send a counter-offer; the creator accepts or counters. The fee becomes final only when the creator has agreed and you press Finalise — then the agreement goes out.</p>
            </>
          )}
        </div>
      )}

      {monthly && (
        <div className="nv">
          <p className="nc-sec">📅 Monthly programme — the creator works for a few months, with a set of deliverables every month</p>
          <div className="nc-grid">
            <Field
              label="Who runs it day to day"
              k="mManaged"
              d={d}
              set={set}
              options={[
                ["agency", "Geek manages — our team reviews drafts, approves and follows up (the brand watches)"],
                ["brand", "Brand direct — the brand works with the creator itself: approves drafts, asks for changes, signs off each month"],
              ]}
            />
            <Field label="How many months" k="mMonths" d={d} set={set} type="number" placeholder="3" />
            <Field label="Auto-renew for (months, if the brand approves — 0 = no renewal)" k="mRenew" d={d} set={set} type="number" placeholder="3" />
            <Field label="Fee per month (₹) *" k="mFee" d={d} set={set} type="number" placeholder="e.g. 20000" />
            <Field label="Pay within (days after each month ends)" k="mPayDays" d={d} set={set} type="number" placeholder="15" />
            <Field label="Products every month (0 = none)" k="mProducts" d={d} set={set} type="number" placeholder="12" />
            {Number(d.mProducts) > 0 && <Field label="Products' total value per month (₹)" k="mProductValue" d={d} set={set} type="number" placeholder="5000" />}
            <Field label="Video length" k="mLength" d={d} set={set} placeholder="e.g. 15–20 seconds" />
            <Field label="Video format" k="mFormat" d={d} set={set} placeholder="e.g. Vertical 9:16, at least 1080p" />
            <Field label="Rounds of changes included per video" k="mRevisions" d={d} set={set} type="number" placeholder="2" />
            <Field label="Days to approve or reject a draft" k="mReviewDays" d={d} set={set} type="number" placeholder="5" />
            <Field label="Days after a reminder before a draft counts as approved (0 = never)" k="mDeemedDays" d={d} set={set} type="number" placeholder="3" />
            <Field label="Notice period to stop (days)" k="mNotice" d={d} set={set} type="number" placeholder="15" />
          </div>
          <label className="nb-tick">
            <input type="checkbox" checked={d.mProfile !== false} onChange={(e) => set("mProfile", e.target.checked)} />
            <span>
              <b>Dedicated brand profile</b> — the brand makes a separate account and the creator runs it and posts there
            </span>
          </label>
          {d.mProfile !== false && <div className="nc-grid"><Field label="Platform of the dedicated profile" k="mPlatform" d={d} set={set} options={["Instagram", "YouTube", "Facebook", "Moj / Josh", "Other"]} /></div>}
          <p className="nb-hint">The deliverables on the next step are <b>per month</b> (e.g. 12 reels = 12 every month). Pay for a month = fee × videos completed ÷ videos due. Each creator&apos;s own fee can differ when they are approved.</p>
        </div>
      )}

      {visit && (
        <div className="nv">
          <p className="nc-sec">Physical visit — the creator goes to the place (no product is sent)</p>
          <div className="nc-grid">
            <Field
              label="What the creator gets"
              k="vMode"
              d={d}
              set={set}
              options={[
                ["paid", "Visit + payment — visit, shoot, post and get paid"],
                ["experience", "Experience only — free stay / food / entry, no payment"],
              ]}
            />
            <Field
              label="Who can apply"
              k="vReach"
              d={d}
              set={set}
              options={[
                ["local", "Only creators near the place (same city)"],
                ["travel_covered", "Anyone — travel + stay paid by us (e.g. bigger creators from far)"],
                ["travel_own", "Anyone who can come at their own cost"],
              ]}
            />
          </div>

          <p className="nc-label nv-l">Places to visit</p>
          {venues.map((v, i) => (
            <div key={i} className="nv-venue">
              <input className="ga-input" value={v.name} placeholder="Place name (e.g. Olio Pizza, Mysore)" aria-label="Place name" onChange={(e) => setVenue(i, "name", e.target.value)} />
              <input className="ga-input" value={v.city} placeholder="City" aria-label="City" onChange={(e) => setVenue(i, "city", e.target.value)} />
              <input className="ga-input nv-wide" value={v.address} placeholder="Full address" aria-label="Address" onChange={(e) => setVenue(i, "address", e.target.value)} />
              <input className="ga-input nv-wide" type="url" value={v.map} placeholder="Google Maps link (https://maps.app.goo.gl/…)" aria-label="Google Maps link" onChange={(e) => setVenue(i, "map", e.target.value)} />
              {venues.length > 1 && (
                <button type="button" className="ga-btn ga-btn--ghost nb-b" onClick={() => set("vVenues", venues.filter((_, j) => j !== i))}>
                  Remove place
                </button>
              )}
            </div>
          ))}
          <button type="button" className="ga-btn ga-btn--ghost nb-b" onClick={() => set("vVenues", [...venues, { name: "", address: "", map: "", city: "" }])}>
            + Add another place / branch
          </button>

          <p className="nc-label nv-l">What is covered for the creator</p>
          <div className="nv-chips">
            {COVERS.map(([k, l]) => (
              <label key={k} className={`nv-chip ${covers.includes(k) ? "is-on" : ""}`}>
                <input type="checkbox" checked={covers.includes(k)} onChange={() => set("vCovers", covers.includes(k) ? covers.filter((x) => x !== k) : [...covers, k])} />
                {l}
              </label>
            ))}
            <label className={`nv-chip ${d.vPlusOne ? "is-on" : ""}`}>
              <input type="checkbox" checked={!!d.vPlusOne} onChange={(e) => set("vPlusOne", e.target.checked)} />
              Plus one allowed
            </label>
          </div>

          <p className="nc-label nv-l">Creator decides the visit — tick what applies (nothing ticked = the team books each visit)</p>
          <div className="nv-self">
            {SELF.map(([k, l, h]) => (
              <label key={k} className={`nv-tick ${vSelf[k] ? "is-on" : ""}`}>
                <input type="checkbox" checked={!!vSelf[k]} onChange={(e) => set("vSelf", { ...vSelf, [k]: e.target.checked })} />
                <span>
                  <b>{l}</b>
                  <small>{h}</small>
                </span>
              </label>
            ))}
          </div>

          <div className="nc-grid">
            <Field label="Visit window — first day" k="vFrom" d={d} set={set} type="date" />
            <Field label="Visit window — last day" k="vTo" d={d} set={set} type="date" />
            <Field label="Slots / timings (and how many creators per slot — any number)" k="vSlots" d={d} set={set} placeholder="e.g. Lunch 12:30 PM (6 creators), Dinner 7:30 PM (10 creators) — any number" full />
            <Field label="Notes for the creator (who to meet, parking, dress code…)" k="vNotes" d={d} set={set} area full />
          </div>

          {vPaid && (
            <div className="nc-grid">
              <Field
                label="How creators are paid"
                k="vPayMode"
                d={d}
                set={set}
                options={[
                  ["advance", "Advance + balance — part before the visit, the rest after posting"],
                  ["full_after", "Full payment after the campaign (our standard)"],
                ]}
              />
              {d.vPayMode !== "full_after" && <Field label="Advance (% of each creator's fee)" k="vAdvPct" d={d} set={set} type="number" placeholder="50" />}
            </div>
          )}
          <p className="nb-hint">Each creator&apos;s own amount is set when they are approved — it can differ per creator.</p>
        </div>
      )}
      {!paid && (
        <label className="nb-tick" id="nc-multiProducts">
          <input
            type="checkbox"
            checked={!!d.multiProducts}
            onChange={(e) => {
              set("multiProducts", e.target.checked);
              if (e.target.checked && !prods.length) set("products", [newProduct()]);
            }}
          />
          <span>
            <b>🎁 Creators pick from multiple products</b> — add products with stock; after signing, each creator chooses. Unticked → the same product goes to everyone.
          </span>
        </label>
      )}
      {!paid && d.multiProducts && (
        <div className="nv" id="nc-products">
          <p className="nc-sec">🎁 Products creators pick from</p>
          <div className="nc-grid">
            <Field label="Products each creator can pick" k="perCreator" d={d} set={set} type="number" placeholder="1" />
          </div>
          <p className="nb-hint">
            Add every product with its link and how many you have. After signing, each creator picks up to <b>{Math.max(1, parseInt(d.perCreator) || 1)}</b> — stock goes down as they pick, and a
            product with 0 left can&apos;t be picked. Even one product shows the pick step. Leave empty to send the same product to everyone (old way).
          </p>
          {prods.map((x, i) => (
            <div key={x.key} className="np-row">
              <input className="ga-input" value={x.name} placeholder="Product name (e.g. Detan Express Kit)" aria-label="Product name" onChange={(e) => setProd(i, "name", e.target.value)} />
              <input className="ga-input np-qty" type="number" min={0} value={x.qty} placeholder="Stock" aria-label="Stock" onChange={(e) => setProd(i, "qty", e.target.value)} />
              <input className="ga-input np-qty" type="number" min={0} value={x.value} placeholder="Value ₹" aria-label="Value" onChange={(e) => setProd(i, "value", e.target.value)} />
              <input className="ga-input np-link" type="url" value={x.link} placeholder="Product link (https://…)" aria-label="Product link" onChange={(e) => setProd(i, "link", e.target.value)} />
              <button type="button" className="ga-btn ga-btn--ghost nb-b" aria-label="Remove product" onClick={() => set("products", prods.filter((_, j) => j !== i))}>
                ✕
              </button>
            </div>
          ))}
          <button type="button" className="ga-btn ga-btn--ghost nb-b" onClick={() => set("products", [...prods, newProduct()])}>
            + Add product
          </button>
          {prods.length > 0 && (
            <p className="nb-hint np-sum">
              {prods.filter((x) => x.name.trim()).length} product(s) · {prods.reduce((a, x) => a + (parseInt(x.qty) || 0), 0)} in stock in total
            </p>
          )}
        </div>
      )}
      <p className="nc-sec">Campaign photo &amp; files</p>
      <div className="nb-media">
        <div className="nb-cover">
          {d.cover ? <img src={d.cover} alt="" referrerPolicy="no-referrer" /> : <span>No photo — creators see a matching stock photo</span>}
        </div>
        <div className="nb-mediact">
          <label className="ga-btn ga-btn--ghost nb-b">
            ⬆ Upload photo
            <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => e.target.files[0] && addFiles([e.target.files[0]], "cover")} />
          </label>
          {d.cover && (
            <button type="button" className="ga-btn ga-btn--ghost nb-b" onClick={() => set("cover", "")}>
              Remove photo
            </button>
          )}
          <input id="nc-cover" className="ga-input nb-link" type="url" value={d.cover} onChange={(e) => set("cover", e.target.value)} placeholder="…or paste an image link (https://…)" aria-label="Campaign photo link" />
        </div>
      </div>
      <p className="nc-sec">WhatsApp invite photo (optional)</p>
      <label className="nb-tick">
        <input type="checkbox" checked={!!d.waPhotoOn} onChange={(e) => set("waPhotoOn", e.target.checked)} />
        <span>
          <b>Send the WhatsApp invite with this photo</b> — uses the photo template (campaign_invite_pic). Unticked → the normal text invite.
        </span>
      </label>
      <p className="nb-hint">Upload the photo here (JPG / PNG — WebP is turned into JPG on upload). This photo is shown at the top of the invite and in &quot;One template for everyone&quot; photo templates.</p>
      <div className="nb-media">
        <div className="nb-cover">
          {d.waImage ? <img src={d.waImage} alt="" referrerPolicy="no-referrer" /> : <span>{d.waPhotoOn ? "Upload the WhatsApp photo" : "No WhatsApp photo — text invite"}</span>}
        </div>
        <div className="nb-mediact">
          <label className="ga-btn ga-btn--ghost nb-b">
            ⬆ Upload WhatsApp photo
            <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => e.target.files[0] && addFiles([e.target.files[0]], "wa")} />
          </label>
          {d.waImage && (
            <button type="button" className="ga-btn ga-btn--ghost nb-b" onClick={() => set("waImage", "")}>
              Remove
            </button>
          )}
          <input className="ga-input nb-link" type="url" value={d.waImage || ""} onChange={(e) => set("waImage", e.target.value)} placeholder="…or paste a JPG / PNG link (https://…)" aria-label="WhatsApp invite photo link" />
        </div>
      </div>
      <div className="nb-files" id="nc-files">
        <label className="ga-btn ga-btn--ghost nb-b">
          📎 Attach files
          <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.heic,.mp4,.mov,.csv,.txt,.zip,.doc,.docx,.ppt,.pptx,.xls,.xlsx" hidden onChange={(e) => addFiles([...e.target.files], "file")} />
        </label>
        <span className="nb-fhint">Brief PDF, mood board, product images — max 10 MB each</span>
        {up && <span className="nb-fhint">{up}</span>}
        {files.map((f, i) => (
          <span key={(f.url || "") + i} className="nb-file">
            <a href={f.url} target="_blank" rel="noopener noreferrer">
              📎 {f.name || "file"}
            </a>
            <button type="button" aria-label={`Remove ${f.name}`} onClick={() => set("files", files.filter((_, j) => j !== i))}>
              ✕
            </button>
          </span>
        ))}
      </div>
      <p className="nc-note nc-note--warn">
        <span>💡</span> Save as draft first. Going live should require a complete brief, rights/terms, budget and creator eligibility validation.
      </p>
      <style>{`
        .nb-types { margin-bottom: 9px; flex-wrap: wrap; }
        .np-row { display: grid; grid-template-columns: minmax(0, 1fr) 96px 104px minmax(0, 1fr) auto; gap: 8px; margin-bottom: 8px; }
        .np-row .ga-input { height: 40px; }
        .np-sum { margin: 8px 0 0; }
        @media (max-width: 760px) { .np-row { grid-template-columns: 1fr 1fr; } .np-row .ga-input:first-child, .np-link { grid-column: 1 / -1; } }
        .nv { margin: 6px 0 16px; padding: 16px; border-radius: 14px; border: 1px solid #dcd7fb; background: #faf9ff; }
        .nv .nc-sec { margin-top: 0; }
        .nv-l { display: block; margin: 14px 0 6px; }
        .nv-venue { display: grid; grid-template-columns: 1fr 200px; gap: 8px; margin-bottom: 10px; padding: 10px; border-radius: 12px; background: #fff; border: 1px solid var(--ad-line); }
        .nv-venue .ga-input { height: 40px; }
        .nv-wide { grid-column: 1 / -1; }
        .nv-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
        .nv-chip { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--ad-line-2); background: #fff; font-size: 13px; font-weight: 600; cursor: pointer; }
        .nv-chip.is-on { border-color: var(--ad-primary); background: #f1efff; color: var(--ad-primary); }
        .nv-chip input { margin: 0; }
        .nv-self { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 10px; margin-bottom: 16px; }
        .nv-tick { display: flex; align-items: flex-start; gap: 10px; padding: 12px 14px; border-radius: 12px; border: 1px solid var(--ad-line-2); background: #fff; cursor: pointer; }
        .nv-tick.is-on { border-color: var(--ad-primary); background: #f1efff; }
        .nv-tick input { margin: 3px 0 0; flex: none; }
        .nv-tick span { display: flex; flex-direction: column; gap: 3px; }
        .nv-tick b { font-size: 13.5px; color: var(--ad-ink); }
        .nv-tick small { font-size: 12px; line-height: 1.45; color: var(--ad-muted, #7a8099); }
        @media (max-width: 640px) { .nv-venue { grid-template-columns: 1fr; } }
        .nb-types .ga-tab { height: 38px; font-weight: 800; color: #65718a; }
        .nb-types .ga-tab.is-on { color: #fff; }
        .nb-hint { margin: 0 0 14px; font-size: 12px; color: var(--ad-muted); }
        .nb-tick { display: flex; gap: 8px; align-items: flex-start; margin: 0 0 8px; font-size: 13px; color: var(--ad-ink); cursor: pointer; }
        .nb-tick input { margin-top: 3px; }
        .nb-brand { height: 43px; }
        .nb-media { display: flex; gap: 14px; align-items: center; flex-wrap: wrap; margin-bottom: 12px; }
        .nb-cover { width: 150px; height: 94px; border-radius: 12px; border: 1px dashed #c9cde0; display: grid; place-items: center; overflow: hidden; font-size: 11px; color: var(--ad-muted); text-align: center; padding: 6px; }
        .nb-cover img { width: 100%; height: 100%; object-fit: cover; }
        .nb-mediact { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; flex: 1; min-width: 260px; }
        .nb-b { height: 38px; padding: 0 13px; font-size: 13px; cursor: pointer; }
        .nb-link { flex: 1; min-width: 220px; height: 38px; }
        .nb-files { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 14px; }
        .nb-fhint { font-size: 12px; color: var(--ad-muted); }
        .nb-file { display: inline-flex; align-items: center; gap: 6px; padding: 5px 9px; border-radius: 9px; border: 1px solid var(--ad-line); font-size: 12.5px; }
        .nb-file a { color: var(--ad-primary); font-weight: 700; text-decoration: none; }
        .nb-file button { border: 0; background: none; color: var(--ad-muted); cursor: pointer; }
      `}</style>
    </Wizard>
  );
}
