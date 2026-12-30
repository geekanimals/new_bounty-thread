"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { rpc } from "@/lib/supabasePublic";

/**
 * Link ke saath chipka kachra hatao — jaise WhatsApp mein “link” likhne par closing ” bhi URL mein aa jata hai
 * (/creator/explore/<uuid>” → "This campaign isn't open any more"). UUID ke aage-peeche jo bhi ho, use hata kar
 * saaf URL par replace kar dete hain. Purana campaign id (public.campaigns) ho to naye id par bhejte hain.
 */
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

export function cleanCampaignPath(pathname) {
  let path = pathname || "";
  try {
    path = decodeURIComponent(path);
  } catch {
    /* adhoora %-code — jaisa hai waisa */
  }
  const m = path.match(/^(.*?\/(?:discover|explore|my-campaigns|insights)\/)([^/]*)(.*)$/);
  if (!m) return null;
  const id = m[2].match(UUID);
  if (!id) return null;
  // baaki hissa (/agreement”) — sirf a-z 0-9 / - _ rakho
  const rest = m[3].replace(/[^a-z0-9/_-]+/gi, "").replace(/\/+$/, "");
  const clean = m[1] + id[0].toLowerCase() + rest;
  return clean === pathname ? null : clean;
}

export default function CleanIdRedirect() {
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    const clean = cleanCampaignPath(pathname);
    if (clean) return void router.replace(clean + (window.location.search || "") + (window.location.hash || ""));
    // purane WhatsApp / email links mein campaign ka purana id (public.campaigns) hota hai → naya id
    // (warna khula campaign bhi "This campaign isn't open any more" dikhata tha)
    const m = (pathname || "").match(/^(\/creator\/(?:discover|explore)\/)([0-9a-f-]{36})(.*)$/i);
    if (!m) return;
    const id = m[2].toLowerCase();
    const key = "geek_cid_" + id;
    let known = null;
    try {
      known = window.sessionStorage.getItem(key);
    } catch {
      /* ignore */
    }
    const go = (to) => {
      if (to && to !== id) router.replace(m[1] + to + m[3] + (window.location.search || "") + (window.location.hash || ""));
    };
    if (known) return void go(known);
    let off = false;
    rpc("campaign_id_for", { p_id: id })
      .then((to) => {
        const v = typeof to === "string" ? to.toLowerCase() : "";
        try {
          window.sessionStorage.setItem(key, v || id);
        } catch {
          /* ignore */
        }
        if (!off) go(v);
      })
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [pathname, router]);
  return null;
}
