"use client";

import type { RepoDTO } from "@pr-sentinel/shared";
import Link from "next/link";
import { useState } from "react";
import { FolderGit2Icon, PlusIcon, Settings2Icon } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/common/page-header";
import { EmptyState, ErrorState } from "@/components/common/states";
import { RepoSettingsSheet } from "@/components/repos/repo-settings-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { GITHUB_APP_INSTALL_URL } from "@/lib/config";
import { useRepos, useUpdateRepo } from "@/lib/queries";

export function ReposView() {
  const repos = useRepos();
  const updateRepo = useUpdateRepo();
  const [editing, setEditing] = useState<RepoDTO | null>(null);

  const installButton = (
    <Button asChild>
      <a href={GITHUB_APP_INSTALL_URL} target="_blank" rel="noreferrer">
        <PlusIcon /> Add repository
      </a>
    </Button>
  );

  const toggle = (repo: RepoDTO, enabled: boolean) =>
    updateRepo.mutate(
      { id: repo.id, patch: { enabled } },
      { onSuccess: () => toast.success(`${enabled ? "Enabled" : "Paused"} reviews for ${repo.fullName}`) },
    );

  const saveSettings = (settings: RepoDTO["settings"]) => {
    if (!editing) return;
    const repo = editing;
    updateRepo.mutate(
      { id: repo.id, patch: { settings } },
      { onSuccess: () => toast.success("Settings saved", { description: repo.fullName }) },
    );
    setEditing(null);
  };

  return (
    <>
      <PageHeader
        title="Repositories"
        description="Choose which repositories PR Sentinel reviews and tune how strict it is."
        actions={installButton}
      />

      <Card className="gap-0 overflow-hidden py-0">
        {repos.isError ? (
          <ErrorState error={repos.error} onRetry={() => repos.refetch()} title="Could not load repositories" />
        ) : repos.data?.length === 0 ? (
          <EmptyState
            icon={<FolderGit2Icon />}
            title="No repositories yet"
            description="Install the PR Sentinel GitHub App on an account or organization to get started."
            action={installButton}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="text-muted-foreground h-11 pl-4">Repository</TableHead>
                <TableHead className="text-muted-foreground">Reviews</TableHead>
                <TableHead className="text-muted-foreground max-md:hidden">Threshold</TableHead>
                <TableHead className="text-muted-foreground max-lg:hidden">Ignored paths</TableHead>
                <TableHead className="text-muted-foreground">Enabled</TableHead>
                <TableHead className="pr-4">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {repos.isPending
                ? Array.from({ length: 5 }, (_, index) => (
                    <TableRow key={index}>
                      <TableCell className="pl-4"><Skeleton className="h-4 w-44" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-8" /></TableCell>
                      <TableCell className="max-md:hidden"><Skeleton className="h-4 w-10" /></TableCell>
                      <TableCell className="max-lg:hidden"><Skeleton className="h-5 w-32" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-9 rounded-full" /></TableCell>
                      <TableCell className="pr-4"><Skeleton className="ml-auto size-8" /></TableCell>
                    </TableRow>
                  ))
                : repos.data.map((repo) => {
                    const [owner, name] = repo.fullName.split("/");
                    return (
                      <TableRow key={repo.id}>
                        <TableCell className="pl-4">
                          <div className="flex items-center gap-3">
                            <div className="bg-primary/10 text-primary flex size-8 items-center justify-center rounded-md">
                              <FolderGit2Icon className="size-4" aria-hidden="true" />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-medium">{name}</p>
                              <p className="text-muted-foreground truncate text-xs">{owner}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {repo.reviewsCount > 0 ? (
                            <Link
                              href={`/reviews?repo=${encodeURIComponent(repo.fullName)}`}
                              className="hover:text-primary underline-offset-4 hover:underline"
                            >
                              {repo.reviewsCount}
                            </Link>
                          ) : (
                            <span className="text-muted-foreground">0</span>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-sm tabular-nums max-md:hidden">
                          {repo.settings.confidenceThreshold.toFixed(2)}
                        </TableCell>
                        <TableCell className="max-lg:hidden">
                          <div className="flex max-w-72 flex-wrap gap-1">
                            {repo.settings.ignorePaths.length === 0 ? (
                              <span className="text-muted-foreground text-sm">None</span>
                            ) : (
                              <>
                                {repo.settings.ignorePaths.slice(0, 2).map((path) => (
                                  <Badge key={path} variant="outline" className="font-mono">
                                    {path}
                                  </Badge>
                                ))}
                                {repo.settings.ignorePaths.length > 2 && (
                                  <Badge variant="secondary">+{repo.settings.ignorePaths.length - 2}</Badge>
                                )}
                              </>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Switch
                            checked={repo.enabled}
                            onCheckedChange={(checked) => toggle(repo, checked)}
                            aria-label={`${repo.enabled ? "Disable" : "Enable"} reviews for ${repo.fullName}`}
                          />
                        </TableCell>
                        <TableCell className="pr-4 text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setEditing(repo)}
                            aria-label={`Settings for ${repo.fullName}`}
                          >
                            <Settings2Icon />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
            </TableBody>
          </Table>
        )}
      </Card>

      <RepoSettingsSheet repo={editing} onOpenChange={(open) => !open && setEditing(null)} onSave={saveSettings} />
    </>
  );
}
