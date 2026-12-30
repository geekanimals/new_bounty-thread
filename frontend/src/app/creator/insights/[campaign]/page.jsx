"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import BountyShell from "@/components/creator/BountyShell";
import InsightsUpload from "@/components/creator/InsightsUpload";
import { getMyCampaigns } from "@/services/creator/campaigns";
import { claimInvites } from "@/services/creator/auth";

/**
 * /creator/insights/[campaign] — the WhatsApp insights link (same link for creators on Bounty and for
 * creators we invited from a sheet). Login → straight here (no onboarding / Instagram first).
 * Our team already added the reel / story links, so this page only asks for the insights screenshots.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function InsightsLinkPage() {
  const { campaign } = useParams();
  const [st, setSt] = useState({ loading: true, row: null });

  useEffect(() => {
    if (!UUID.test(String(campaign || ""))) return void setSt({ loading: false, row: null });
    let stop = false;
    (async () => {
      // the invite joins the creator's account right after login (claim_my_invites) — wait a moment for it
      for (let i = 0; i < 6 && !stop; i++) {
        const r = await getMyCampaigns().catch(() => ({ data: null }));
        const rows = Array.isArray(r && r.data) ? r.data : [];
        const row = rows.find((x) => String(x.campaign_id) === String(campaign));
        if (row) return void (!stop && setSt({ loading: false, row }));
        if (i === 1) await claimInvites().catch(() => null);
        await new Promise((res) => setTimeout(res, 1500));
      }
      if (!stop) setSt({ loading: false, row: null });
    })();
    return () => {
      stop = true;
    };
  }, [campaign]);

  const row = st.row;
  return (
    <BountyShell>
      <title>Upload your insights — Bounty</title>
      <div className="ilp">
        {st.loading ? (
          <p className="ilp-wait">Opening your campaign…</p>
        ) : !row ? (
          <div className="ilp-miss">
            <h2>We couldn&apos;t find this campaign on your account</h2>
            <p>Please sign in with the same WhatsApp number on which you got our message. If it still doesn&apos;t open, reply to our WhatsApp message and we&apos;ll help you.</p>
            <Link href="/creator/my-campaigns" className="ilp-btn">Go to my campaigns</Link>
          </div>
        ) : (
          <>
            <p className="ilp-camp">{row.campaign}{row.brand ? ` · ${row.brand}` : ""}</p>
            <h1>Upload your insights</h1>
            <p className="ilp-sub">Your post links are already added by our team. Just upload the insights screenshot of each post below.</p>
            <InsightsUpload participationId={row.participation_id} title="Your posts" always />
            <Link href={`/creator/my-campaigns/${row.participation_id}`} className="ilp-back">
              Open the full campaign →
            </Link>
          </>
        )}
      </div>
      <style>{`
        .ilp { max-width: 640px; margin: 0 auto; padding: 24px 16px 56px; }
        .ilp h1 { font-size: 24px; margin: 4px 0 6px; }
        .ilp-camp { font-size: 13px; font-weight: 700; color: #6b4ef6; margin: 0; }
        .ilp-sub { color: #5b5b6b; font-size: 14px; line-height: 1.55; margin: 0 0 4px; }
        .ilp-wait { color: #6b6b7b; font-size: 14px; padding: 40px 0; text-align: center; }
        .ilp-miss { text-align: center; padding: 32px 8px; }
        .ilp-miss h2 { font-size: 19px; margin: 0 0 8px; }
        .ilp-miss p { color: #5b5b6b; font-size: 14px; line-height: 1.55; margin: 0 0 18px; }
        .ilp-btn { display: inline-block; padding: 12px 20px; border-radius: 12px; background: #6b4ef6; color: #fff; font-weight: 700; text-decoration: none; }
        .ilp-back { display: inline-block; margin-top: 18px; font-size: 14px; font-weight: 600; color: #6b4ef6; text-decoration: none; }
      `}</style>
    </BountyShell>
  );
}
