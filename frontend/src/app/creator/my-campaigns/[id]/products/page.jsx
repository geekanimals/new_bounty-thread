"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import BountyShell from "@/components/creator/BountyShell";
import TrackerFrame, { useTracker, TrackerWait } from "@/components/creator/TrackerSteps";
import { getMyProducts, pickProducts, errText } from "@/services/creator";
import ProductPicker from "@/components/creator/ProductPicker";

/**
 * /creator/my-campaigns/[id]/products — "Select your products" (Barter / Barter + Paid with a product list).
 * Sign ke baad yahi pehla step: products stock ke saath (api.my_products) → chuno (api.pick_products) → Address.
 * 0 left = chun nahi sakte. Parcel nikalne se pehle tak badal sakte hain; uske baad sirf dikhta hai.
 */
export default function ProductsStep() {
  const t = useTracker();
  const router = useRouter();
  const pid = t.m ? t.m.participation_id : null;
  const [st, setSt] = useState(null);
  const [sel, setSel] = useState([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!pid) return undefined;
    let alive = true;
    getMyProducts(pid).then((r) => {
      if (!alive) return;
      if (r.error) return setErr(errText(r.error));
      setSt(r.data || { on: false });
      setSel(((r.data && r.data.products) || []).filter((x) => x.picked).map((x) => x.id));
    });
    return () => {
      alive = false;
    };
  }, [pid]);

  if (!t.m)
    return (
      <BountyShell>
        <TrackerWait t={t} />
      </BountyShell>
    );

  const { c, m } = t;
  const list = (st && st.products) || [];
  const per = Math.max(1, Number(st && st.per_creator) || 1);
  const locked = !!(st && st.locked);
  const had = list.filter((x) => x.picked).map((x) => x.id);
  const same = had.length === sel.length && had.every((x) => sel.includes(x));
  const allOut = list.length > 0 && list.every((x) => !x.picked && x.left <= 0);
  const onStep = t.step === "products" || (["contract_signed", "address_confirmed"].includes(m.stage) && !locked);

  const toggle = (x) => {
    if (locked || (!x.picked && x.left <= 0)) return;
    setErr("");
    if (sel.includes(x.id)) return setSel(sel.filter((y) => y !== x.id));
    if (per === 1) return setSel([x.id]);
    if (sel.length >= per) return setErr(`You can pick up to ${per} products — untick one first.`);
    setSel([...sel, x.id]);
  };

  const save = async () => {
    if (!sel.length) return setErr("Pick a product first.");
    setBusy(true);
    setErr("");
    const r = await pickProducts(pid, sel);
    setBusy(false);
    if (r.error) {
      setErr(errText(r.error));
      // stock may have changed — show the fresh numbers
      const f = await getMyProducts(pid);
      if (!f.error && f.data) setSt(f.data);
      return;
    }
    setSt(r.data);
    await t.reload();
    if (m.stage === "contract_signed") router.push(`${t.base}/address`);
  };

  const body = () => {
    if (!st) return <p>{err || "Loading products…"}</p>;
    if (!st.on)
      return (
        <>
          <span className="ts-ic">🎁</span>
          <h2>No products to pick</h2>
          <p>This campaign sends the same product to everyone.</p>
          <Link href={t.base} className="bx-btn bx-btn--dark">
            Back to the campaign
          </Link>
        </>
      );
    return (
      <>
        <span className="ts-ic">🎁</span>
        <h2>{locked ? "Your products" : had.length ? "Your pick" : "Select your products"}</h2>
        <p>
          {locked
            ? "These are packed for you — they can't be changed now."
            : allOut
            ? "Every product has been picked already. Our team will add more stock or message you soon."
            : `Pick ${per === 1 ? "the one product" : `up to ${per} products`} you'd like. Stock is limited — once a product hits 0 it can't be picked.${had.length ? " You can change your pick until your parcel ships." : ""}`}
        </p>
        <ProductPicker list={list} sel={sel} per={per} locked={locked} allOut={allOut} onToggle={toggle} />
        {!locked && !allOut && (
          <div className="pp-foot">
            <span className="pp-count">
              {sel.length} of {per} picked
            </span>
            {had.length > 0 && same ? (
              m.stage === "contract_signed" ? (
                <Link href={`${t.base}/address`} className="bx-btn bx-btn--dark">
                  Continue: Address →
                </Link>
              ) : (
                <span className="pp-ok">✓ Saved</span>
              )
            ) : (
              <button type="button" className="bx-btn bx-btn--dark" disabled={busy || !sel.length} onClick={save}>
                {busy ? "Saving…" : had.length ? "Save my new pick" : "Confirm my pick"}
              </button>
            )}
          </div>
        )}
        {err && <p className="ts-err">{err}</p>}
      </>
    );
  };

  return (
    <BountyShell>
      <title>{`Select your products — ${c.title} — Bounty`}</title>
      <TrackerFrame t={t} step={onStep && t.step === "products" ? "products" : undefined}>
        {body()}
      </TrackerFrame>
      <style>{`
        .pp-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
        .pp-count { font-size: 13px; font-weight: 700; color: var(--bx-text); }
        .pp-ok { font-size: 13px; font-weight: 800; color: var(--bx-ok); }
      `}</style>
    </BountyShell>
  );
}
