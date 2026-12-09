"use client";

import { useSyncExternalStore } from "react";
import { DatabaseIcon, FlaskRoundIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { API_URL, dataSourceStore } from "@/lib/api";

/** Shows whether the UI is rendering live API data or mock fixtures. */
export function DataSourceBadge() {
  const { source, reason } = useSyncExternalStore(
    dataSourceStore.subscribe,
    dataSourceStore.getSnapshot,
    dataSourceStore.getServerSnapshot,
  );

  const live = source === "api";
  const hint = live
    ? `Connected to ${API_URL}`
    : reason === "forced"
      ? "NEXT_PUBLIC_USE_MOCKS=true: showing fixture data"
      : `API at ${API_URL} is unreachable: showing fixture data`;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge
          variant="outline"
          tabIndex={0}
          className={
            live
              ? "border-pass/30 bg-pass/10 text-pass"
              : "border-warn/30 bg-warn/10 text-warn"
          }
        >
          {live ? <DatabaseIcon aria-hidden="true" /> : <FlaskRoundIcon aria-hidden="true" />}
          {live ? "Live API" : "Demo data"}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{hint}</TooltipContent>
    </Tooltip>
  );
}
