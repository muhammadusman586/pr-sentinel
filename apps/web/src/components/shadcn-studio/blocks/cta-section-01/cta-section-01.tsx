import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";

import { GithubIcon } from "@/components/icons/github-icon";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { GITHUB_APP_INSTALL_URL } from "@/lib/config";

/** Adapted from shadcn studio `cta-section-01` (app-store buttons replaced with install actions). */
const CTA = () => {
  return (
    <section id="install" className="bg-muted scroll-mt-16 py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Card className="relative overflow-hidden rounded-[24px] py-10 shadow-lg ring-0 sm:py-16">
          <div aria-hidden="true" className="bg-primary/15 pointer-events-none absolute -top-24 -right-24 size-72 rounded-full blur-3xl" />
          <CardContent className="flex flex-wrap items-center justify-between gap-8 px-8 sm:flex-nowrap sm:px-12 lg:px-16">
            <div className="max-w-xl">
              <h2 className="mb-4 text-3xl font-bold tracking-tight">Get a second pair of eyes on every PR</h2>
              <p className="text-muted-foreground text-lg">
                Install the GitHub App, pick your repositories, and the next pull request gets a review in under a minute.
                Free while in beta. Bring your own Anthropic key.
              </p>
            </div>
            <div className="flex flex-col gap-3 max-sm:w-full sm:min-w-56">
              <Button size="lg" className="h-11 text-base" asChild>
                <a href={GITHUB_APP_INSTALL_URL} target="_blank" rel="noreferrer">
                  <GithubIcon className="size-4" /> Install GitHub App
                </a>
              </Button>
              <Button size="lg" variant="outline" className="h-11 text-base" asChild>
                <Link href="/dashboard">
                  Explore the dashboard <ArrowRightIcon />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
};

export default CTA;
