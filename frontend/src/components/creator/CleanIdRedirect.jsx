"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

/**
 * Link ke saath chipka kachra hatao — jaise WhatsApp mein “link” likhne par closing ” bhi URL mein aa jata hai
 * (/creator/explore/<uuid>” → "This campaign isn't open any more"). UUID ke aage-peeche jo bhi ho, use hata kar
 * saaf URL par replace kar dete hain. Saaf link par kuch nahi karta.
 */
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

export function cleanCampaignPath(pathname) {
  let path = pathname || "";
  try {
    path = decodeURIComponent(path);
  } catch {
    /* adhoora %-code — jaisa hai waisa */
  }
  const m = path.match(/^(.*?\/(?:discover|explore|my-campaigns)\/)([^/]*)(.*)$/);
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
    if (clean) router.replace(clean + (window.location.search || "") + (window.location.hash || ""));
  }, [pathname, router]);
  return null;
}
