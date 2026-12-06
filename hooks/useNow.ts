"use client";

import { useSyncExternalStore } from "react";

interface ClockBucket {
  now: number;
  listeners: Set<() => void>;
  timer: ReturnType<typeof setInterval> | null;
}

const buckets = new Map<number, ClockBucket>();

function getBucket(intervalMs: number): ClockBucket {
  let bucket = buckets.get(intervalMs);
  if (!bucket) {
    bucket = {
      now: Date.now(),
      listeners: new Set(),
      timer: null,
    };
    buckets.set(intervalMs, bucket);
  }
  return bucket;
}

const serverSnapshot = () => null;

/**
 * Hydration-safe current timestamp hook.
 * Returns null on SSR/hydration, then returns a cached timestamp refreshed every intervalMs.
 */
export function useNow(intervalMs = 30_000): number | null {
  return useSyncExternalStore(
    (onStoreChange) => {
      const bucket = getBucket(intervalMs);
      if (bucket.listeners.size === 0) {
        bucket.now = Date.now();
        bucket.timer = setInterval(() => {
          bucket.now = Date.now();
          bucket.listeners.forEach((listener) => listener());
        }, intervalMs);
      }
      bucket.listeners.add(onStoreChange);

      return () => {
        bucket.listeners.delete(onStoreChange);
        if (bucket.listeners.size === 0 && bucket.timer) {
          clearInterval(bucket.timer);
          bucket.timer = null;
        }
      };
    },
    () => getBucket(intervalMs).now,
    serverSnapshot
  );
}
