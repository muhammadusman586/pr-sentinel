"use client";

import { ErrorState } from "@/components/common/states";
import { Card } from "@/components/ui/card";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Card>
      <ErrorState error={error} onRetry={reset} title="This page crashed" />
    </Card>
  );
}
