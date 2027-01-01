'use client';

import { useState } from 'react';
import { Button, OutlinedButton, Typography } from '@abbottland/fui-components';
import { Field } from '../../components/DetailPanel';
import { removeService, updateService } from './lib/actions';
import type { ServiceSummary } from './lib/homelab-api';
import { SLOTS } from './lib/wall';
import { selectClassName } from './ServiceForm';

/** Move, and for services added here, edit and remove. */
export function ServiceControls({
  service,
  services,
  onEdit,
  onMoved,
  onRemoved,
}: {
  service: ServiceSummary;
  services: ServiceSummary[];
  onEdit: () => void;
  onMoved: () => void;
  onRemoved: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<string | null>, done: () => void) {
    setBusy(true);
    const message = await action();
    setError(message);
    setBusy(false);
    setConfirming(false);
    if (!message) done();
  }

  const taken = new Set(services.map((other) => other.slot));

  return (
    <>
      <Field
        label="Hexagon"
        value={
          <select
            aria-label="Move to hexagon"
            value={service.slot}
            disabled={busy}
            onChange={(e) => {
              const slot = Number(e.target.value);
              void run(() => updateService(service.id, { slot }), onMoved);
            }}
            className={selectClassName}
          >
            {SLOTS.filter(
              ({ slot }) => slot === service.slot || !taken.has(slot),
            ).map(({ slot }) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
          </select>
        }
      />

      {!service.builtIn && (
        <div className="flex gap-3">
          <OutlinedButton size="small" disabled={busy} onClick={onEdit}>
            Edit
          </OutlinedButton>
          <Button
            size="small"
            color="error"
            disabled={busy}
            onClick={() => {
              if (!confirming) {
                setConfirming(true);
                return;
              }
              void run(() => removeService(service.id), onRemoved);
            }}
          >
            {confirming ? 'Confirm remove' : 'Remove'}
          </Button>
        </div>
      )}

      {error && (
        <Typography variant="body2" className="text-error-400">
          {error}
        </Typography>
      )}
    </>
  );
}
