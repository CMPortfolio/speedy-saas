'use client';

import { useCallback, useRef, useState } from 'react';

import type { Capture } from '@/components/analytics';
import { MAX_STOPS, parseCsv, parsePaste, type ParseResult } from '@/features/route/parse-stops';

import { importNotice, mergeImported, newRow, roomLeft, type StopRow } from './rows';

const NOTHING_FOUND = 'No addresses found there. Put one address on each line.';

/** The planner's inputs: start, stop rows, round trip, and paste or CSV imports. */
export function useStops(capture: Capture) {
  const [rows, setRows] = useState<StopRow[]>(() => [newRow(), newRow(), newRow()]);
  const [start, setStart] = useState('');
  const [startNotFound, setStartNotFound] = useState(false);
  const [returnToStart, setReturnToStart] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // A stop counts once: typed rows the first time their field is left with an address in it;
  // imported rows are counted as paste or csv.
  const counted = useRef(new Set<string>());

  const editRow = useCallback((id: string, address: string) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, address, notFound: false } : r)));
  }, []);
  const setRowMinutes = useCallback((id: string, minutes: number | null) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, minutes } : r)));
  }, []);
  const removeRow = useCallback((id: string) => {
    setRows((prev) => {
      const next = prev.filter((r) => r.id !== id);
      return next.length ? next : [newRow()];
    });
  }, []);
  const addRow = useCallback(() => {
    setRows((prev) => (prev.length >= MAX_STOPS ? prev : [...prev, newRow()]));
  }, []);
  const editStart = useCallback((value: string) => {
    setStart(value);
    setStartNotFound(false);
  }, []);

  const importStops = (result: ParseResult, method: 'paste' | 'csv') => {
    const merged = mergeImported(rows, result.stops);
    merged.forEach((r) => counted.current.add(r.id));
    setRows(merged);
    const empty = result.stops.length === 0 && result.dropped === 0;
    setNotice(empty ? NOTHING_FOUND : importNotice(result));
    if (result.stops.length) capture('stops_added', { count: result.stops.length, method });
  };

  const typedOnce = useCallback(
    (id: string, address: string) => {
      if (!address.trim() || counted.current.has(id)) return;
      counted.current.add(id);
      capture('stops_added', { count: 1, method: 'typed' });
    },
    [capture],
  );

  /** After a not-found reply: keep only filled rows and flag the ones that weren't found. */
  const flagNotFound = (filled: StopRow[], bad: ReadonlySet<number>, badStart: boolean) => {
    setRows(filled.map((r, i) => ({ ...r, notFound: bad.has(i) })));
    setStartNotFound(badStart);
  };

  return {
    rows,
    setRows,
    start,
    startNotFound,
    returnToStart,
    notice,
    editRow,
    setRowMinutes,
    removeRow,
    addRow,
    editStart,
    setReturnToStart,
    pasteStops: (text: string) => importStops(parsePaste(text, roomLeft(rows)), 'paste'),
    uploadCsv: (text: string) => importStops(parseCsv(text, roomLeft(rows)), 'csv'),
    typedOnce,
    flagNotFound,
  };
}
