"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { CheckCircle2Icon, CircleAlertIcon, ExternalLinkIcon, KeyRoundIcon, LoaderCircleIcon, ServerIcon } from "lucide-react";
import { toast } from "sonner";

import { GithubIcon } from "@/components/icons/github-icon";
import { PageHeader } from "@/components/common/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { API_URL, dataSourceStore } from "@/lib/api";
import { GITHUB_APP_INSTALL_URL } from "@/lib/config";
import { useHealth } from "@/lib/queries";

const REVIEW_MODELS = [
  { value: "claude-sonnet-5-5", label: "Claude Sonnet 5.5", hint: "Best recall · ~$0.05 / review" },
  { value: "claude-haiku-5-5", label: "Claude Haiku 5.5", hint: "Fastest and cheapest · ~$0.015 / review" },
] as const;

type ModelPreferences = { reviewModel: string; selfCheck: boolean };
const STORAGE_KEY = "pr-sentinel:model-preferences";
const DEFAULT_PREFERENCES: ModelPreferences = { reviewModel: "claude-sonnet-5-5", selfCheck: true };

function StatusRow({ icon, label, status, detail }: { icon: React.ReactNode; label: string; status: "ok" | "warn" | "loading"; detail: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <div className="bg-muted text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-md [&>svg]:size-4">{icon}</div>
        <div className="min-w-0">
          <p className="text-sm font-medium">{label}</p>
          <p className="text-muted-foreground truncate text-xs">{detail}</p>
        </div>
      </div>
      {status === "loading" ? (
        <LoaderCircleIcon className="text-muted-foreground size-4 animate-spin" aria-label="Checking" />
      ) : status === "ok" ? (
        <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
          <CheckCircle2Icon /> Connected
        </Badge>
      ) : (
        <Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-400">
          <CircleAlertIcon /> Not configured
        </Badge>
      )}
    </div>
  );
}

export function SettingsView() {
  const health = useHealth();
  const source = useSyncExternalStore(dataSourceStore.subscribe, dataSourceStore.getSnapshot, dataSourceStore.getServerSnapshot);
  const [prefs, setPrefs] = useState<ModelPreferences>(DEFAULT_PREFERENCES);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) setPrefs({ ...DEFAULT_PREFERENCES, ...(JSON.parse(stored) as Partial<ModelPreferences>) });
    } catch {
      /* ignore malformed storage */
    }
  }, []);

  const save = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    toast.success("Model preferences saved", { description: "Stored locally until the settings API ships." });
  };

  const live = source.source === "api";
  const checking = health.isPending;
  const apiDetail = live ? API_URL : source.reason === "forced" ? "Mock mode (NEXT_PUBLIC_USE_MOCKS=true)" : `${API_URL} is unreachable`;
  const anthropic = health.data?.anthropicConfigured;
  const githubApp = health.data?.githubAppConfigured;

  return (
    <>
      <PageHeader title="Settings" description="Model choice, integrations, and connection status." />

      {!live && !checking && (
        <Alert>
          <CircleAlertIcon />
          <AlertTitle>You are looking at demo data</AlertTitle>
          <AlertDescription>
            Start the API with <code className="bg-muted rounded px-1">pnpm --filter api dev</code> and set{" "}
            <code className="bg-muted rounded px-1">NEXT_PUBLIC_USE_MOCKS=false</code> to see live reviews.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Review model</CardTitle>
            <CardDescription>Which Claude model reviews pull requests, and whether a cheaper second pass filters false positives.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="review-model">Model</Label>
              <Select value={prefs.reviewModel} onValueChange={(reviewModel) => setPrefs((current) => ({ ...current, reviewModel }))}>
                <SelectTrigger id="review-model" className="w-full sm:w-80">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REVIEW_MODELS.map((model) => (
                    <SelectItem key={model.value} value={model.value}>
                      {model.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-muted-foreground text-sm">{REVIEW_MODELS.find((model) => model.value === prefs.reviewModel)?.hint}</p>
            </div>
            <Separator />
            <div className="flex items-start justify-between gap-6">
              <div className="space-y-1">
                <Label htmlFor="self-check">Self-check pass</Label>
                <p className="text-muted-foreground text-sm">
                  Haiku re-reads each finding and must quote the offending line. In the benchmark this lifts precision by ~20 points for
                  about 10% extra cost.
                </p>
              </div>
              <Switch
                id="self-check"
                checked={prefs.selfCheck}
                onCheckedChange={(selfCheck) => setPrefs((current) => ({ ...current, selfCheck }))}
              />
            </div>
          </CardContent>
          <CardFooter className="justify-end border-t">
            <Button onClick={save}>Save preferences</Button>
          </CardFooter>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Connections</CardTitle>
              <CardDescription>Health reported by the API</CardDescription>
            </CardHeader>
            <CardContent className="divide-y">
              <StatusRow icon={<ServerIcon />} label="API server" status={checking ? "loading" : live ? "ok" : "warn"} detail={apiDetail} />
              <StatusRow
                icon={<KeyRoundIcon />}
                label="Anthropic API key"
                status={checking ? "loading" : anthropic ? "ok" : "warn"}
                detail={anthropic ? "ANTHROPIC_API_KEY is set on the server" : "Set ANTHROPIC_API_KEY in apps/api/.env"}
              />
              <StatusRow
                icon={<GithubIcon />}
                label="GitHub App"
                status={checking ? "loading" : githubApp ? "ok" : "warn"}
                detail={githubApp ? "App credentials loaded" : "Register the app (week 2)"}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>GitHub App</CardTitle>
              <CardDescription>Install PR Sentinel on the repositories you want reviewed.</CardDescription>
            </CardHeader>
            <CardFooter>
              <Button asChild className="w-full">
                <a href={GITHUB_APP_INSTALL_URL} target="_blank" rel="noreferrer">
                  <GithubIcon className="size-4" /> Install on GitHub <ExternalLinkIcon />
                </a>
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </>
  );
}
