"use client";

import type { RepoDTO } from "@pr-sentinel/shared";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";

type RepoSettingsSheetProps = {
  repo: RepoDTO | null;
  onOpenChange: (open: boolean) => void;
  onSave: (settings: RepoDTO["settings"]) => void;
};

function parseIgnorePaths(value: string): string[] {
  return [...new Set(value.split("\n").map((line) => line.trim()).filter(Boolean))];
}

function SettingsForm({ repo, onSave }: { repo: RepoDTO; onSave: RepoSettingsSheetProps["onSave"] }) {
  const [threshold, setThreshold] = useState(repo.settings.confidenceThreshold);
  const [ignoreText, setIgnoreText] = useState(repo.settings.ignorePaths.join("\n"));
  const ignorePaths = parseIgnorePaths(ignoreText);

  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        onSave({ confidenceThreshold: threshold, ignorePaths });
      }}
    >
      <div className="flex-1 space-y-8 overflow-y-auto px-4 py-2">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="threshold">Confidence threshold</Label>
            <Badge variant="secondary" className="font-mono tabular-nums">
              {threshold.toFixed(2)}
            </Badge>
          </div>
          <Slider
            id="threshold"
            min={0.5}
            max={0.95}
            step={0.05}
            value={[threshold]}
            onValueChange={([value]) => setThreshold(value)}
            aria-label="Confidence threshold"
          />
          <div className="text-muted-foreground flex justify-between text-xs">
            <span>More findings</span>
            <span>Fewer false positives</span>
          </div>
          <p className="text-muted-foreground text-sm">
            Findings below this confidence are dropped before posting. The benchmark suggests{" "}
            <span className="text-foreground font-medium">0.70</span> as a good balance.
          </p>
        </div>

        <div className="space-y-3">
          <Label htmlFor="ignore-paths">Ignore paths</Label>
          <Textarea
            id="ignore-paths"
            value={ignoreText}
            onChange={(event) => setIgnoreText(event.target.value)}
            placeholder={"dist/**\n**/*.snap\nmigrations/**"}
            rows={6}
            className="font-mono text-sm"
            aria-describedby="ignore-paths-help"
          />
          <p id="ignore-paths-help" className="text-muted-foreground text-sm">
            One glob per line. Lockfiles, binaries, and generated files are always skipped.
          </p>
          {ignorePaths.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {ignorePaths.map((path) => (
                <Badge key={path} variant="outline" className="font-mono">
                  {path}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </div>
      <SheetFooter className="border-t sm:flex-row sm:justify-end">
        <SheetClose asChild>
          <Button type="button" variant="outline">
            Cancel
          </Button>
        </SheetClose>
        <Button type="submit">Save settings</Button>
      </SheetFooter>
    </form>
  );
}

export function RepoSettingsSheet({ repo, onOpenChange, onSave }: RepoSettingsSheetProps) {
  return (
    <Sheet open={repo !== null} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle>Repository settings</SheetTitle>
          <SheetDescription className="font-mono">{repo?.fullName}</SheetDescription>
        </SheetHeader>
        {/* Keyed so the form resets whenever a different repo is opened. */}
        {repo && <SettingsForm key={repo.id} repo={repo} onSave={onSave} />}
      </SheetContent>
    </Sheet>
  );
}
