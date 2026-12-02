"use client";

import CampaignFrame from "@/components/brands/CampaignFrame";
import { MonthlyBoard } from "@/components/shared/Monthly";

/**
 * /brands/campaigns/[id]/monthly — 📅 Monthly programme: har creator ka mahina.
 * "Brand direct" campaign mein brand yahin drafts approve / changes karta hai; "Geek manages" mein sirf dekhta hai.
 */
export default function CampaignMonthly() {
  return <CampaignFrame tab="Monthly plan">{(d, c) => <MonthlyBoard campaignId={c.id} door="brand" />}</CampaignFrame>;
}
