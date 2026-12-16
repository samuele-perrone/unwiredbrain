"use client";

import type { ReactState } from "@/app/actions";

/**
 * The reader's latest taps (like / dislike / star) for this visit, shared by every card. Pages stay in the browser for
 * a minute (next.config staleTimes), so a page opened earlier may carry older button states: cards read this first.
 */
const latest = new Map<string, ReactState>();

export const rememberedReaction = (id: string) => latest.get(id);
export const rememberReaction = (id: string, state: ReactState) => void latest.set(id, state);
