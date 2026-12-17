'use client';

import { useCallback, useRef, useState } from 'react';

import { useAnalytics } from '@/components/analytics';
import { parseCsv, parsePaste, type ParseResult } from '@/features/route/parse-stops';
import type { PlanData, PlanError } from '@/features/route/plan';
import { computeSavings } from '@/features/route/savings';

import { filledRows, importNotice, mergeImported, newRow, roomLeft, type StopRow } from './rows';

/** A finished plan plus what the page needs to label it, taken when the plan was made. */
export interface PlanView {
  data: PlanData;
  /** Per resolved point: what the owner typed (and the CSV name, if any). */
  labels: { address: string; name?: string }[];
  returnToStart: boolean;
  stopCount: number;
}

export type PlanState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; plan: PlanView };

type ApiReply = { ok: true; data: PlanData } | { ok: false; error: PlanError & { code: string } };

const NETWORK_MESSAGE = "We couldn't reach Route Planner. Check your signal and try again.";

function missingMessage(count: number): string {
  return count === 1
    ? "One address wasn't found. Fix it or remove it, then try again."
    : `${count} addresses weren't found. Fix or remove them, then try again.`;
}

async function requestPlan(body: unknown): Promise<ApiReply> {
  const res = await fetch('/api/plan', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return (await res.json()) as ApiReply;
}

function labelsFor(data: PlanData, start: string, rows: StopRow[]): PlanView['labels'] {
  return data.resolved.map((p) => {
    if (p.stopIndex === null) return { address: start };
    const row = rows[p.stopIndex];
    if (!row) return { address: '' };
    return row.name ? { address: row.address, name: row.name } : { address: row.address };
  });
}

// eslint-disable-next-line max-lines-per-function -- one hook owns the planner's state
export function usePlanner() {
  const { capture } = useAnalytics();
  const [rows, setRows] = useState<StopRow[]>(() => [newRow(), newRow(), newRow()]);
  const [start, setStart] = useState('');
  const [startNotFound, setStartNotFound] = useState(false);
  const [returnToStart, setReturnToStart] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [state, setState] = useState<PlanState>({ status: 'idle' });
  // A typed stop counts once, the first time its field is left with an address in it.
  const counted = useRef(new Set<string>());

  const editRow = useCallback((id: string, address: string) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, address, notFound: false } : r)));
  }, []);
  const removeRow = useCallback((id: string) => {
    setRows((prev) => {
      const next = prev.filter((r) => r.id !== id);
      return next.length ? next : [newRow()];
    });
  }, []);
  const addRow = useCallback(() => {
    setRows((prev) => (prev.length >= 10 ? prev : [...prev, newRow()]));
  }, []);
  const editStart = useCallback((value: string) => {
    setStart(value);
    setStartNotFound(false);
  }, []);

  const importStops = useCallback(
    (result: ParseResult, method: 'paste' | 'csv') => {
      setRows((prev) => {
        const merged = mergeImported(prev, result.stops);
        // Imported rows were counted as paste or csv, not typed.
        merged.forEach((r) => counted.current.add(r.id));
        return merged;
      });
      setNotice(
        result.stops.length === 0 && result.dropped === 0
          ? 'No addresses found there. Put one address on each line.'
          : importNotice(result),
      );
      if (result.stops.length) capture('stops_added', { count: result.stops.length, method });
    },
    [capture],
  );
  const pasteStops = (text: string) => importStops(parsePaste(text, roomLeft(rows)), 'paste');
  const uploadCsv = (text: string) => importStops(parseCsv(text, roomLeft(rows)), 'csv');

  const plan = async () => {
    const filled = filledRows(rows);
    if (filled.length === 0) {
      setState({ status: 'error', message: 'Add at least one stop.' });
      return;
    }
    setRows(filled);
    setState({ status: 'loading' });
    capture('plan_requested', { count: filled.length });
    let reply: ApiReply;
    try {
      reply = await requestPlan({
        start: start.trim() || undefined,
        stops: filled.map((r) => r.address.trim()),
        returnToStart,
      });
    } catch {
      capture('plan_failed', { reason: 'network' });
      setState({ status: 'error', message: NETWORK_MESSAGE });
      return;
    }
    if (!reply.ok) {
      capture('plan_failed', { reason: reply.error.code });
      if (reply.error.code === 'not_found') {
        const bad = new Set(reply.error.badIndexes ?? []);
        setRows(filled.map((r, i) => ({ ...r, notFound: bad.has(i) })));
        setStartNotFound(Boolean(reply.error.badStart));
        const count = bad.size + (reply.error.badStart ? 1 : 0);
        setState({ status: 'error', message: missingMessage(count) });
      } else {
        setState({ status: 'error', message: reply.error.message });
      }
      return;
    }
    const data = reply.data;
    const s = computeSavings(data.totals, data.typedTotals);
    capture('plan_succeeded', {
      count: filled.length,
      minutes_saved: s.minutesSaved,
      miles_saved: s.milesSaved,
      gas_saved_usd: s.gasSavedUsd,
      estimated: data.estimated,
    });
    setState({
      status: 'success',
      plan: {
        data,
        labels: labelsFor(data, start.trim(), filled),
        returnToStart,
        stopCount: filled.length,
      },
    });
  };

  const typedOnce = useCallback(
    (id: string, address: string) => {
      if (!address.trim() || counted.current.has(id)) return;
      counted.current.add(id);
      capture('stops_added', { count: 1, method: 'typed' });
    },
    [capture],
  );

  return {
    rows,
    start,
    startNotFound,
    returnToStart,
    notice,
    state,
    editRow,
    removeRow,
    addRow,
    editStart,
    setReturnToStart,
    pasteStops,
    uploadCsv,
    plan,
    typedOnce,
    capture,
  };
}
