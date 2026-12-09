"use client";

import type { Feedback, FindingDTO } from "@pr-sentinel/shared";
import { Fragment, useState } from "react";
import { CheckIcon, CopyIcon, FileCode2Icon, ThumbsDownIcon, ThumbsUpIcon } from "lucide-react";

import { CategoryBadge, SeverityBadge } from "@/components/reviews/badges";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** Renders `inline code` spans in LLM explanations without pulling in a markdown parser. */
function InlineCode({ text }: { text: string }) {
  return (
    <>
      {text.split(/(`[^`]+`)/g).map((part, index) =>
        part.startsWith("`") && part.endsWith("`") ? (
          <code key={index} className="bg-muted rounded px-1 py-0.5 text-[0.85em]">
            {part.slice(1, -1)}
          </code>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </>
  );
}

function SuggestionBlock({ code, file }: { code: string; file: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="overflow-hidden rounded-lg border">
      <div className="bg-muted/60 flex items-center justify-between border-b px-3 py-1.5">
        <span className="text-muted-foreground text-xs font-medium">Suggested change</span>
        <Button variant="ghost" size="icon-xs" onClick={copy} aria-label={`Copy suggestion for ${file}`}>
          {copied ? <CheckIcon className="text-emerald-600" /> : <CopyIcon />}
        </Button>
      </div>
      <pre className="overflow-x-auto bg-emerald-500/5 p-0 text-[0.8rem] leading-6">
        <code className="block min-w-fit py-2">
          {code.split("\n").map((line, index) => (
            <span key={index} className="flex">
              <span className="w-8 shrink-0 text-center text-emerald-600 select-none dark:text-emerald-400" aria-hidden="true">
                +
              </span>
              <span className="pr-4 whitespace-pre">{line || " "}</span>
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}

type FindingCardProps = {
  finding: FindingDTO;
  onFeedback: (feedback: Exclude<Feedback, "none">) => void;
  pending?: boolean;
};

export function FindingCard({ finding, onFeedback, pending }: FindingCardProps) {
  const confidence = Math.round(finding.confidence * 100);
  const lines = finding.startLine === finding.endLine ? `L${finding.startLine}` : `L${finding.startLine}–${finding.endLine}`;

  return (
    <Card className="gap-4" aria-labelledby={`${finding.id}-title`}>
      <CardHeader className="gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <SeverityBadge severity={finding.severity} />
          <CategoryBadge category={finding.category} />
          <span className="text-muted-foreground inline-flex min-w-0 items-center gap-1.5 font-mono text-xs">
            <FileCode2Icon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{finding.file}</span>
            <span className="text-foreground/70">{lines}</span>
          </span>
        </div>
        <h3 id={`${finding.id}-title`} className="text-base leading-snug font-semibold">
          {finding.title}
        </h3>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-muted-foreground text-sm leading-relaxed">
          <InlineCode text={finding.explanation} />
        </p>
        {finding.suggestion && <SuggestionBlock code={finding.suggestion} file={finding.file} />}
      </CardContent>
      <CardFooter className="flex flex-wrap items-center justify-between gap-4 border-t pt-4">
        <div className="flex min-w-48 items-center gap-3">
          <span className="text-muted-foreground text-xs">Confidence</span>
          <Progress value={confidence} className="h-1.5 w-24" aria-label={`Confidence ${confidence}%`} />
          <span className="text-xs font-medium tabular-nums">{confidence}%</span>
        </div>
        <div className="flex items-center gap-2" role="group" aria-label="Was this finding useful?">
          <span className="text-muted-foreground mr-1 text-xs max-sm:hidden">Was this useful?</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                aria-pressed={finding.feedback === "useful"}
                disabled={pending}
                onClick={() => onFeedback("useful")}
                className={cn(
                  finding.feedback === "useful" &&
                    "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-400",
                )}
              >
                <ThumbsUpIcon /> Useful
              </Button>
            </TooltipTrigger>
            <TooltipContent>This is a real issue</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                aria-pressed={finding.feedback === "false_positive"}
                disabled={pending}
                onClick={() => onFeedback("false_positive")}
                className={cn(
                  finding.feedback === "false_positive" &&
                    "border-rose-500/40 bg-rose-500/10 text-rose-700 hover:bg-rose-500/15 dark:text-rose-400",
                )}
              >
                <ThumbsDownIcon /> False positive
              </Button>
            </TooltipTrigger>
            <TooltipContent>Not a real issue</TooltipContent>
          </Tooltip>
        </div>
      </CardFooter>
    </Card>
  );
}
