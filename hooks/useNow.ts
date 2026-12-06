"use client";

import { useSyncExternalStore } from "react";

interface ClockBucket {
  now: number;
  listeners: Set<() => void>;
  timer: ReturnType<typeof setInterval> | null;
  subscribe: (onStoreChange: () => void) => () => void;
  getSnapshot: () => number;
}

const buckets = new Map<number, ClockBucket>();

function getBucket(intervalMs: number): ClockBucket {
  let bucket = buckets.get(intervalMs);
  if (!bucket) {
    const newBucket: ClockBucket = {
      now: Date.now(),
      listeners: new Set(),
      timer: null,
      subscribe(onStoreChange: () => void) {
        if (newBucket.listeners.size === 0) {
          if (Date.now() - newBucket.now >= intervalMs) {
            newBucket.now = Date.now();
          }
          newBucket.timer = setInterval(() => {
            newBucket.now = Date.now();
            newBucket.listeners.forEach((listener) => listener());
          }, intervalMs);
        }
        newBucket.listeners.add(onStoreChange);

        return () => {
          newBucket.listeners.delete(onStoreChange);
          if (newBucket.listeners.size === 0 && newBucket.timer) {
            clearInterval(newBucket.timer);
            newBucket.timer = null;
          }
        };
      },
      getSnapshot() {
        return newBucket.now;
      },
    };
    buckets.set(intervalMs, newBucket);
    bucket = newBucket;
  }
  return bucket;
}

const serverSnapshot = () => null;

/**
 * Hydration-safe current timestamp hook.
 * Returns null on SSR/hydration, then returns a cached timestamp refreshed every intervalMs.
 */
export function useNow(intervalMs = 30_000): number | null {
  const bucket = getBucket(intervalMs);
  return useSyncExternalStore(bucket.subscribe, bucket.getSnapshot, serverSnapshot);
}
