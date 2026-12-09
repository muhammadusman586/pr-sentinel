"use client";

import type { Feedback, RepoDTO, ReviewDetailDTO } from "@pr-sentinel/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api, type RepoPatch, type ReviewFilters } from "@/lib/api";

export const queryKeys = {
  health: ["health"] as const,
  stats: ["stats"] as const,
  repos: ["repos"] as const,
  reviews: (filters: ReviewFilters) => ["reviews", "list", filters] as const,
  review: (id: string) => ["reviews", "detail", id] as const,
  benchRuns: ["bench", "runs"] as const,
};

export function useHealth() {
  return useQuery({ queryKey: queryKeys.health, queryFn: ({ signal }) => api.health(signal), retry: false });
}

export function useStats() {
  return useQuery({ queryKey: queryKeys.stats, queryFn: ({ signal }) => api.stats(signal) });
}

export function useRepos() {
  return useQuery({ queryKey: queryKeys.repos, queryFn: ({ signal }) => api.repos(signal) });
}

export function useReviews(filters: ReviewFilters) {
  return useQuery({
    queryKey: queryKeys.reviews(filters),
    queryFn: ({ signal }) => api.reviews(filters, signal),
    placeholderData: keepPreviousData,
  });
}

export function useReview(id: string) {
  return useQuery({ queryKey: queryKeys.review(id), queryFn: ({ signal }) => api.review(id, signal) });
}

export function useBenchRuns() {
  return useQuery({ queryKey: queryKeys.benchRuns, queryFn: ({ signal }) => api.benchRuns(signal) });
}

/** PATCH /api/repos/:id with an optimistic update of the repo list. */
export function useUpdateRepo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: RepoPatch }) => api.updateRepo(id, patch),
    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.repos });
      const previous = queryClient.getQueryData<RepoDTO[]>(queryKeys.repos);
      queryClient.setQueryData<RepoDTO[]>(queryKeys.repos, (repos) =>
        repos?.map((repo) =>
          repo.id === id
            ? { ...repo, ...(patch.enabled !== undefined && { enabled: patch.enabled }), settings: { ...repo.settings, ...patch.settings } }
            : repo,
        ),
      );
      return { previous };
    },
    onError: (error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.repos, context.previous);
      toast.error("Could not update repository", { description: error.message });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.repos }),
  });
}

/** POST /api/findings/:id/feedback with an optimistic update of the review detail. */
export function useFindingFeedback(reviewId: string) {
  const queryClient = useQueryClient();
  const key = queryKeys.review(reviewId);

  return useMutation({
    mutationFn: ({ findingId, feedback }: { findingId: string; feedback: Exclude<Feedback, "none"> }) =>
      api.sendFeedback(findingId, feedback),
    onMutate: async ({ findingId, feedback }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<ReviewDetailDTO>(key);
      queryClient.setQueryData<ReviewDetailDTO>(key, (review) =>
        review && {
          ...review,
          findings: review.findings.map((finding) => (finding.id === findingId ? { ...finding, feedback } : finding)),
        },
      );
      return { previous };
    },
    onError: (error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
      toast.error("Feedback not saved", { description: error.message });
    },
    onSuccess: (_data, { feedback }) => {
      toast.success(feedback === "useful" ? "Marked as useful" : "Marked as false positive", {
        description: "Thanks! Feedback tunes future confidence thresholds.",
      });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: key });
      queryClient.invalidateQueries({ queryKey: queryKeys.stats });
    },
  });
}
