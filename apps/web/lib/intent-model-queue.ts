import { randomUUID } from "node:crypto";
import type { IntentCandidate, IntentRanker } from "./intent-search";

type Job = { id: string; query: string; candidates: IntentCandidate[] };
type Pending = { job: Job; claimed: boolean; finish: (prediction: unknown) => void };
type RelayState = {
  pending?: Pending;
  wake?: () => void;
  lastSeen: number;
  nextRequest: number;
  usedNonces: Map<string, number>;
};

const slot = globalThis as typeof globalThis & { pennywootIntentRelay?: RelayState };
const relay: RelayState = slot.pennywootIntentRelay ??= { lastSeen: 0, nextRequest: 0, usedNonces: new Map() };

export function acceptRelayRequest(issuedAt: number, nonce: string, now = Date.now()): boolean {
  if (issuedAt < now - 30_000 || issuedAt > now + 5_000 || relay.usedNonces.has(nonce)) return false;
  for (const [seen, expires] of relay.usedNonces) {
    if (expires < now) relay.usedNonces.delete(seen);
  }
  relay.usedNonces.set(nonce, issuedAt + 30_000);
  return true;
}

export const rankWithRelay: IntentRanker = (query, candidates) => {
  const now = Date.now();
  if (now - relay.lastSeen > 30_000 || now < relay.nextRequest || relay.pending) return Promise.resolve(null);
  relay.nextRequest = now + 4_000;
  return new Promise((resolve) => {
    const job = { id: randomUUID(), query, candidates };
    const timer = setTimeout(() => finish(null), 10_000);
    function finish(prediction: unknown) {
      clearTimeout(timer);
      if (relay.pending?.job.id === job.id) relay.pending = undefined;
      resolve(prediction);
    }
    relay.pending = { job, claimed: false, finish };
    relay.wake?.();
  });
};

export async function claimIntentJob(signal: AbortSignal): Promise<Job | null> {
  relay.lastSeen = Date.now();
  if (signal.aborted || relay.wake) return null;
  const take = () => {
    if (!relay.pending || relay.pending.claimed) return null;
    relay.pending.claimed = true;
    return relay.pending.job;
  };
  const ready = take();
  if (ready) return ready;

  return new Promise((resolve) => {
    const timer = setTimeout(release, 18_000);
    function release() {
      clearTimeout(timer);
      signal.removeEventListener("abort", release);
      relay.wake = undefined;
      resolve(signal.aborted ? null : take());
    }
    signal.addEventListener("abort", release, { once: true });
    relay.wake = release;
  });
}

export function finishIntentJob(id: string, prediction: unknown): boolean {
  if (relay.pending?.job.id !== id || !relay.pending.claimed) return false;
  relay.lastSeen = Date.now();
  relay.pending.finish(prediction);
  return true;
}
