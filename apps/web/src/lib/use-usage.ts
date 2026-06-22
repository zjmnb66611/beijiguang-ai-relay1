"use client";

import { useEffect, useState } from "react";
import { apiRequest, demoUsage, isDemoSession } from "@/lib/api-client";

export type UsageSummary = {
  rangeDays: number;
  metrics: { requests: number; tokens: number; successRate: number; latencyMs: number; costUsd: number };
  timeseries: Array<{ date: string; requests: number; tokens: number; latencyMs: number; successRate: number }>;
  models: Array<{ model: string; requests: number }>;
  recent: Array<{ requestId: string; model: string; provider: string; success: boolean; statusCode: number; latencyMs: number; inputTokens: number; outputTokens: number; tokens: number; createdAt: string }>;
};

export function useUsage(days = 7) {
  const [data, setData] = useState<UsageSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isDemoSession()) {
      setData(demoUsage);
      return;
    }
    apiRequest<UsageSummary>(`/api/usage/summary?days=${days}`)
      .then(setData)
      .catch((requestError: Error) => setError(requestError.message));
  }, [days]);

  return { data, error, loading: !data && !error };
}
