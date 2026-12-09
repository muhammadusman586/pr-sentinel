import type { ReactNode } from "react";

import Footer from "@/components/shadcn-studio/blocks/footer-component-01/footer-component-01";
import Header, { type NavigationSection } from "@/components/shadcn-studio/blocks/hero-section-01/header";

const NAVIGATION: NavigationSection[] = [
  { title: "Benchmark", href: "/#benchmark" },
  { title: "Features", href: "/#features" },
  { title: "FAQ", href: "/#faq" },
  { title: "Docs", href: "/#install" },
];

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="bg-primary text-primary-foreground sr-only z-[60] rounded-md px-3 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <Header navigationData={NAVIGATION} />
      <main id="main" className="flex flex-1 flex-col">
        {children}
      </main>
      <Footer />
    </div>
  );
}
