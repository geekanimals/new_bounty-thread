import { Suspense } from "react";
import CleanIdRedirect from "@/components/creator/CleanIdRedirect";
// Campaign id asli (UUID) hai — sirf ek sample pehle se banta hai, baaki pehli baar khulne par (page client hai, useParams).
export function generateStaticParams() {
  return [{ campaign: "sample" }];
}

export default function InsightsLinkLayout({ children }) {
  return (
    <Suspense fallback={null}>
      <CleanIdRedirect />
      {children}
    </Suspense>
  );
}
