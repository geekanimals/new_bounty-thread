"use client";

/** Chhota tag: yeh value hamare paas pehle se thi (bulk sheet) */
export function PrefillTag({ show }) {
  if (!show) return null;
  return (
    <span className="pfx-tag" title="We already had this from you. You can change it.">
      From your details
      <style>{`.pfx-tag{display:inline-block;margin-left:8px;padding:1px 7px;border-radius:999px;background:#e3f3ea;color:#1f7a4a;font-size:10.5px;font-weight:700;letter-spacing:0;text-transform:none;vertical-align:middle;line-height:16px}`}</style>
    </span>
  );
}

/** Form ke neeche tip — data sahi hai to aage badho, warna edit karo. onConfirm diya ho to "This is correct" button bhi */
export function PrefillTip({ show, onConfirm, busy, done, text }) {
  if (!show) return null;
  return (
    <div className="pfx-tip" role="note">
      <span aria-hidden="true">💡</span>
      <p>
        {text ||
          "We've filled in the details you shared with us earlier. If everything looks right, just continue. If anything is wrong, you can edit it here."}
      </p>
      {onConfirm && (
        <button type="button" onClick={onConfirm} disabled={busy || done}>
          {done ? "✓ Saved" : busy ? "Saving…" : "✓ This is correct"}
        </button>
      )}
      <style>{`
        .pfx-tip{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:14px 0 0;padding:10px 14px;border-radius:12px;background:#f2f8f4;border:1px solid #d5eadc;text-align:left}
        .pfx-tip>span{font-size:15px;line-height:1}
        .pfx-tip p{flex:1 1 220px;margin:0;font-size:12.5px;font-weight:500;line-height:17px;color:#33523f}
        .pfx-tip button{flex:0 0 auto;border:0;border-radius:10px;padding:7px 12px;background:#1f7a4a;color:#fff;font-size:12.5px;font-weight:700;cursor:pointer}
        .pfx-tip button:disabled{opacity:.75;cursor:default}
      `}</style>
    </div>
  );
}
