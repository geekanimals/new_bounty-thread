"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Page badalte hi mobile keyboard band — pichhle page ka input focus mein reh jaata tha,
 * to naya page keyboard ke saath aadhi screen mein khulta tha. (Naya page khud focus kare to wo chalega.)
 */
export default function CloseKeyboard() {
  const pathname = usePathname();
  useEffect(() => {
    const el = document.activeElement;
    if (el instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) el.blur();
  }, [pathname]);
  return null;
}
