'use client';

import { Alert } from '@speedy/ui/alert';
import { Button } from '@speedy/ui/button';
import { Input } from '@speedy/ui/input';

import { MAX_ADDRESS_LENGTH } from '@/features/route/parse-stops';
import { NOT_FOUND_MESSAGE } from '@/features/route/messages';

import { ImportPanel } from './import-panel';
import { PlanResult } from './plan-result';
import { StopList } from './stop-list';
import { TradeQuestion } from './trade-question';
import { usePlanner } from './use-planner';

/** The tool itself: stops in, fastest order out. Sits right under the landing headline. */
export function Planner() {
  const p = usePlanner();
  const loading = p.state.status === 'loading';

  return (
    <div className="space-y-6">
      <form
        className="space-y-5"
        aria-label="Plan a route"
        onSubmit={(e) => {
          e.preventDefault();
          void p.plan();
        }}
      >
        <Input
          label="Starting from"
          hint="Leave blank to start at stop 1."
          placeholder="Your shop or first job"
          autoComplete="off"
          maxLength={MAX_ADDRESS_LENGTH}
          value={p.start}
          error={p.startNotFound ? NOT_FOUND_MESSAGE : undefined}
          onChange={(e) => p.editStart(e.target.value)}
        />
        <Input
          type="time"
          label="Leaving at"
          hint="We use this to work out when you get to each stop."
          value={p.leavingAt}
          onChange={(e) => p.setLeavingAt(e.target.value)}
        />
        <StopList
          rows={p.rows}
          onEdit={p.editRow}
          onMinutes={p.setRowMinutes}
          onRemove={p.removeRow}
          onAdd={p.addRow}
          onLeave={p.typedOnce}
        />
        <ImportPanel
          onPaste={p.pasteStops}
          onCsv={p.uploadCsv}
          onTemplate={() => p.capture('template_downloaded')}
        />
        {p.notice && <Alert tone="info">{p.notice}</Alert>}
        <label className="flex min-h-tap cursor-pointer items-center gap-3 text-base text-ink">
          <input
            type="checkbox"
            className="size-5 accent-primary"
            checked={p.returnToStart}
            onChange={(e) => p.setReturnToStart(e.target.checked)}
          />
          Come back to start
        </label>
        <Button type="submit" size="lg" fullWidth loading={loading}>
          {loading ? 'Finding the fastest order…' : 'Find the fastest order'}
        </Button>
        {loading && (
          <p role="status" className="text-sm text-muted">
            Looking up each address can take up to 15 seconds.
          </p>
        )}
        {p.state.status === 'error' && <Alert tone="error">{p.state.message}</Alert>}
      </form>

      {p.state.status === 'success' && (
        <>
          <PlanResult plan={p.state.plan} capture={p.capture} />
          <TradeQuestion onSelect={(trade) => p.capture('trade_selected', { trade })} />
        </>
      )}
    </div>
  );
}
