"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PageHead } from "@/components/admin/ui";
import { useCampaign, typeShort, campStatusPick } from "@/components/admin/campaign/live";
import ShareCampaign from "@/components/admin/campaign2/ShareCampaign";
import { CampaignAlertBanner } from "@/components/admin/DeliveryAlerts";
import { CampaignIssuesStrip } from "@/components/admin/OpsIssues";

/* Campaign workspace ke tabs (Figma) — har tab apna route */
export const WS_TABS = [
  { k: "overview", label: "Overview", also: ["contract", "find"] },
  { k: "creators", label: "Creators", also: ["upload"] },
  { k: "content", label: "Content", also: ["reviews"] },
  { k: "fulfilment", label: "Fulfilment", also: ["payments"] },
  { k: "messages", label: "Messages", also: ["outreach", "delivery"] },
  { k: "forms", label: "📝 Forms" },
  { k: "attribution", label: "Attribution" },
  { k: "report", label: "Report", also: ["list", "traits"] },
];

/**
 * Campaign workspace ka upar wala hissa: title + "← All campaigns" + "Edit brief" + tabs.
 * id = campaign id (URL se) — public.campaigns.id YA intel campaign_id, dono chalte hain (useCampaign resolve karta hai). Campaign Supabase se aata hai (purane app jaisa).
 * title/sub override kar sakte ho. `campaign` prop do to dobara load nahi hota.
 */
export default function WorkspaceHead({ id, title, sub, actions, campaign }) {
  const pathname = usePathname() || "";
  const live = useCampaign(campaign ? null : id);
  const row = campaign || live.c;
  const type = row ? typeShort(row.campaign_type, row.barter_subtype) || row.type || "" : "";
  const c = row
    ? { id, name: row.name || "Campaign", brand: row.brand || "", type, status: campStatusPick(row.status) }
    : { id, name: live.loading ? "Loading campaign…" : "Campaign not found", brand: "", type: "", status: "" };
  const seg = pathname.split("/")[4] || "overview";
  const active = seg === "payments" && row && ["paid", "barter_paid", "visit", "monthly"].includes(row.campaign_type) ? "payments" : WS_TABS.find((t) => t.k === seg || (t.also || []).includes(seg))?.k;
  return (
    <>
      <PageHead
        eyebrow={
          <Link href="/vault/campaigns" className="wh-back">
            ← All campaigns
          </Link>
        }
        title={title || `${c.name}${c.name.includes("·") || !c.type ? "" : ` · ${c.type}`}`}
        sub={sub || [c.brand, c.type, c.status].filter(Boolean).join(" · ") || "\u00a0"}
      >
        {id && id !== "sample" && <ShareCampaign id={id} />}
        {actions || (
          <>
            {(!row || row.id) && (
              <Link href={`/vault/campaigns/new/basics?edit=${row?.id || id}`} className="ga-btn ga-btn--primary">
                Edit brief
              </Link>
            )}
          </>
        )}
      </PageHead>
      <nav className="wh-tabs" aria-label="Campaign workspace" data-scroll>
        {(row && ["paid", "barter_paid", "visit", "monthly"].includes(row.campaign_type)
          ? [...WS_TABS.slice(0, 4), { k: "payments", label: "💰 Payments" }, ...WS_TABS.slice(4)]
          : WS_TABS
        ).map((t) => (
          <Link key={t.k} href={`/vault/campaigns/${c.id}/${t.k}`} className={`ga-tab ${active === t.k ? "is-on" : ""}`}>
            {t.label}
          </Link>
        ))}
      </nav>
      {/* WhatsApp jo creators tak nahi pahuncha — laal patti + pop-up */}
      {id && id !== "sample" && <CampaignAlertBanner id={id} />}
      {/* Google Sheet ke changes jo Bounty save nahi kar paaya (aur sheet sync ki dikkat) — Issues page par poori detail */}
      {id && id !== "sample" && <CampaignIssuesStrip id={id} />}
      <style>{`
        .wh-back { display: inline-flex; align-items: center; gap: 4px; color: #5b5fe8; font-weight: 700; letter-spacing: .02em; text-decoration: none; }
        .wh-back:hover { text-decoration: underline; }
        .wh-tabs { display: flex; gap: 8px; margin: -4px 0 26px; overflow-x: auto; scrollbar-width: none; }
        .wh-tabs::-webkit-scrollbar { display: none; }
        .wh-tabs .ga-tab { height: 37px; flex-shrink: 0; }
        .wh-tabs .ga-tab:not(.is-on) { color: #67718a; }
        @media (max-width: 640px) { .wh-tabs { margin: 0 -16px 20px; padding: 0 16px; } }
      `}</style>
    </>
  );
}
