"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import BountyShell from "@/components/creator/BountyShell";
import InsightsUpload from "@/components/creator/InsightsUpload";

/**
 * /creator/my-campaigns/[id]/insights — the page the WhatsApp insights reminder opens.
 * Same boxes as on the post link page: one per reel / story the creator posted.
 */
export default function InsightsPage() {
  const { id } = useParams();
  return (
    <BountyShell>
      <title>Share your insights — Bounty</title>
      <div style={{ maxWidth: 640, margin: "0 auto", padding: "20px 16px 48px" }}>
        <Link href={`/creator/my-campaigns/${id}`} style={{ fontSize: 13, color: "#6b4ef6", textDecoration: "none" }}>
          ← Back to campaign
        </Link>
        <InsightsUpload participationId={id} />
        <p style={{ color: "#6b6b7b", fontSize: 13, marginTop: 18 }}>
          No post here yet? Add your reel / story link first from the campaign page, then upload its insights. You can also send the screenshots to us on WhatsApp.
        </p>
      </div>
    </BountyShell>
  );
}
