"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import BountyShell from "@/components/creator/BountyShell";
import CampaignTasks from "@/components/creator/CampaignTasks";
import { getCampaignTasks } from "@/services/creator/campaigns";
import { claimInvites } from "@/services/creator/auth";

/**
 * /creator/insights/[campaign] — WhatsApp insights link + "kaam baaki" page (Bounty wale aur sheet se invite kiye, dono).
 * Login → seedha yahan (onboarding / Instagram pehle nahi). Reel / story links + insights + Google / District review —
 * sab ek jagah (components/creator/CampaignTasks).
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function InsightsLinkPage() {
  const { campaign } = useParams();
  const [st, setSt] = useState({ loading: true, d: null, err: "" });

  const reload = useCallback(async () => {
    const r = await getCampaignTasks(campaign);
    if (!r.error && r.data) setSt({ loading: false, d: r.data, err: "" });
  }, [campaign]);

  useEffect(() => {
    if (!UUID.test(String(campaign || ""))) return void setSt({ loading: false, d: null, err: "" });
    let stop = false;
    (async () => {
      // sheet se invite → login ke baad account se judta hai (claim_my_invites) — thoda ruk ke dobara dekho
      for (let i = 0; i < 6 && !stop; i++) {
        const r = await getCampaignTasks(campaign).catch((e) => ({ error: e }));
        if (r && !r.error && r.data) return void (!stop && setSt({ loading: false, d: r.data, err: "" }));
        if (i === 1) await claimInvites().catch(() => null);
        await new Promise((res) => setTimeout(res, 1500));
      }
      if (!stop) setSt({ loading: false, d: null, err: "" });
    })();
    return () => {
      stop = true;
    };
  }, [campaign]);

  const d = st.d;
  return (
    <BountyShell>
      <title>Your campaign tasks — Bounty</title>
      <div className="ilp">
        {st.loading ? (
          <p className="ilp-wait">Opening your campaign…</p>
        ) : !d ? (
          <div className="ilp-miss">
            <h2>We couldn&apos;t find this campaign on your account</h2>
            <p>Please sign in with the same WhatsApp number on which you got our message. If it still doesn&apos;t open, reply to our WhatsApp message and we&apos;ll help you.</p>
            <Link href="/creator/my-campaigns" className="ilp-btn">
              Go to my campaigns
            </Link>
          </div>
        ) : (
          <>
            <p className="ilp-camp">
              <Link href={`/creator/my-campaigns/${d.participation_id}`}>{d.campaign}</Link>
              {d.brand ? (
                <>
                  <span>·</span>
                  <Link href={`/creator/my-campaigns/${d.participation_id}#brief`}>{d.brand}</Link>
                </>
              ) : null}
            </p>
            <h1>Finish your campaign</h1>
            <p className="ilp-sub">Your post links are below. Add the insights for each post and your reviews — that&apos;s all we need.</p>
            <CampaignTasks d={d} reload={reload} />
            <Link href={`/creator/my-campaigns/${d.participation_id}`} className="ilp-back">
              Open the full campaign →
            </Link>
          </>
        )}
      </div>
      <style>{`
        .ilp { max-width: 680px; margin: 0 auto; padding: 28px 18px 64px; }
        .ilp h1 { font-size: 26px; margin: 6px 0 8px; }
        .ilp-camp { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 13px; font-weight: 700; margin: 0; }
        .ilp-camp a { color: #6b4ef6; text-decoration: none; }
        .ilp-camp a:hover { text-decoration: underline; }
        .ilp-camp span { color: #b5ad98; }
        .ilp-sub { color: #5b5b6b; font-size: 14.5px; line-height: 1.6; margin: 0; }
        .ilp-wait { color: #6b6b7b; font-size: 14px; padding: 40px 0; text-align: center; }
        .ilp-miss { text-align: center; padding: 32px 8px; }
        .ilp-miss h2 { font-size: 19px; margin: 0 0 8px; }
        .ilp-miss p { color: #5b5b6b; font-size: 14px; line-height: 1.55; margin: 0 0 18px; }
        .ilp-btn { display: inline-block; padding: 12px 20px; border-radius: 12px; background: #6b4ef6; color: #fff; font-weight: 700; text-decoration: none; }
        .ilp-back { display: inline-block; margin-top: 22px; font-size: 14px; font-weight: 600; color: #6b4ef6; text-decoration: none; }
      `}</style>
    </BountyShell>
  );
}
