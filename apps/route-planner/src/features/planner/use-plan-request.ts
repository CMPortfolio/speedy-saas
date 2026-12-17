'use client';

import { useState } from 'react';

import type { Capture } from '@/components/analytics';
import { BUSY_MESSAGE } from '@/features/route/messages';
import type { PlanData } from '@/features/route/plan';
import { computeSavings } from '@/features/route/savings';
import { buildSchedule } from '@/features/route/schedule';

import { requestPlan, type ApiReply } from './request-plan';
import type { StopRow } from './rows';

/** A finished plan plus what the page needs to label it, taken when the plan was made. */
export interface PlanView {
  data: PlanData;
  /** Per resolved point: what the owner typed, the CSV name if any, and time on site. */
  labels: PointLabel[];
  returnToStart: boolean;
  stopCount: number;
  /** "Leaving at" when the plan was made, in minutes after midnight. */
  leaveAt: number;
}

export interface PointLabel {
  address: string;
  name?: string;
  /** Time on site in minutes, null when not set. The typed start has none. */
  minutes: number | null;
}

export type PlanState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; plan: PlanView };

export interface PlanRequest {
  start: string;
  /** Filled rows only, in typed order. */
  rows: StopRow[];
  returnToStart: boolean;
  leaveAt: number;
}

type NotFound = (bad: ReadonlySet<number>, badStart: boolean) => void;

const NETWORK_MESSAGE = "We couldn't reach Route Planner. Check your signal and try again.";

function missingMessage(count: number): string {
  return count === 1
    ? "One address wasn't found. Fix it or remove it, then try again."
    : `${count} addresses weren't found. Fix or remove them, then try again.`;
}

function labelsFor(data: PlanData, req: PlanRequest): PointLabel[] {
  return data.resolved.map((p) => {
    if (p.stopIndex === null) return { address: req.start, minutes: null };
    const row = req.rows[p.stopIndex];
    if (!row) return { address: '', minutes: null };
    const label: PointLabel = { address: row.address, minutes: row.minutes };
    if (row.name) label.name = row.name;
    return label;
  });
}

/** The schedule for a plan, from its legs and the time on site of each point in order. */
export function scheduleFor(view: Pick<PlanView, 'data' | 'labels' | 'returnToStart' | 'leaveAt'>) {
  return buildSchedule({
    leaveAt: view.leaveAt,
    legSeconds: view.data.legs.map((l) => l.seconds),
    jobMinutes: view.data.order.map((p) => view.labels[p]?.minutes ?? null),
    returnToStart: view.returnToStart,
  });
}

/** Sends a plan request and turns the reply into page state and analytics events. */
export function usePlanRequest(capture: Capture) {
  const [state, setState] = useState<PlanState>({ status: 'idle' });

  const fail = (reason: string, message: string) => {
    capture('plan_failed', { reason });
    setState({ status: 'error', message });
  };

  const handleError = (reply: Extract<ApiReply, { ok: false }>, onNotFound: NotFound) => {
    if (reply.error.code !== 'not_found') return fail(reply.error.code, reply.error.message);
    const bad = new Set(reply.error.badIndexes ?? []);
    const badStart = Boolean(reply.error.badStart);
    onNotFound(bad, badStart);
    fail('not_found', missingMessage(bad.size + (badStart ? 1 : 0)));
  };

  const succeed = (data: PlanData, req: PlanRequest) => {
    const plan: PlanView = {
      data,
      labels: labelsFor(data, req),
      returnToStart: req.returnToStart,
      stopCount: req.rows.length,
      leaveAt: req.leaveAt,
    };
    const s = computeSavings(data.totals, data.typedTotals);
    const day = scheduleFor(plan);
    capture('plan_succeeded', {
      count: req.rows.length,
      minutes_saved: s.minutesSaved,
      miles_saved: s.milesSaved,
      gas_saved_usd: s.gasSavedUsd,
      estimated: data.estimated,
      durations_set: req.rows.filter((r) => r.minutes !== null && r.minutes > 0).length,
      day_minutes: day.doneBy - req.leaveAt,
    });
    setState({ status: 'success', plan });
  };

  const run = async (req: PlanRequest, onNotFound: NotFound) => {
    if (req.rows.length === 0) {
      setState({ status: 'error', message: 'Add at least one stop.' });
      return;
    }
    setState({ status: 'loading' });
    capture('plan_requested', { count: req.rows.length });
    const out = await requestPlan({
      start: req.start || undefined,
      stops: req.rows.map((r) => r.address.trim()),
      returnToStart: req.returnToStart,
    });
    if (out.kind === 'timeout') return fail('timeout', BUSY_MESSAGE);
    if (out.kind === 'network') return fail('network', NETWORK_MESSAGE);
    if (!out.reply.ok) return handleError(out.reply, onNotFound);
    succeed(out.reply.data, req);
  };

  return { state, run };
}
