import { Suspense } from "react";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";

// Bounty ke fonts (creator side jaise) — form bhi wahi look
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], weight: ["400", "600", "700"] });
const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], weight: ["500", "700", "800"] });

export const metadata = {
  title: "Form — Bounty",
  description: "Fill this form from Bounty by Geek Creative Agency.",
  robots: { index: false, follow: false },
};

// Har form ka code alag (database se) — sirf ek sample pehle se banta hai, baaki pehli baar khulne par.
export function generateStaticParams() {
  return [{ code: "sample" }];
}

export default function Layout({ children }) {
  return (
    <div className={`${fraunces.variable} ${jakarta.variable}`} style={{ "--bx-serif": 'var(--font-fraunces), "Fraunces", Georgia, serif', "--bx-jak": 'var(--font-jakarta), "Plus Jakarta Sans", system-ui, sans-serif' }}>
      <Suspense fallback={null}>{children}</Suspense>
    </div>
  );
}
