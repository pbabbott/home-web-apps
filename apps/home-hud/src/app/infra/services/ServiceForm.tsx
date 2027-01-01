'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import {
  Button,
  Input,
  OutlinedButton,
  Typography,
} from '@abbottland/fui-components';
import type { CheckType, ServiceInput } from './lib/homelab-api';

export type ServiceValues = Omit<ServiceInput, 'slot'>;

const CHECK_TYPES: { value: CheckType; label: string; example: string }[] = [
  { value: 'http', label: 'HTTP 200', example: 'http://host:8080/health' },
  { value: 'tcp', label: 'TCP port open', example: 'host:5432' },
  { value: 'redis', label: 'Redis PING', example: 'host:6379' },
];

export const selectClassName =
  'border border-neutral-300 bg-neutral-600 px-2 py-1.5 text-neutral-50 focus:outline-none focus:ring-0';

function Label({ text, children }: { text: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <Typography variant="small" className="text-neutral-400">
        {text}
      </Typography>
      {children}
    </label>
  );
}

export function ServiceForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: ServiceValues;
  submitLabel: string;
  /** Resolves to an error message, or null once saved. */
  onSubmit: (values: ServiceValues) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [checkType, setCheckType] = useState(initial?.checkType ?? 'http');
  const [target, setTarget] = useState(initial?.target ?? '');
  const [usedBy, setUsedBy] = useState(initial?.usedBy.join(', ') ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const message = await onSubmit({
      name,
      checkType,
      target,
      usedBy: usedBy
        .split(',')
        .map((user) => user.trim())
        .filter(Boolean),
    });

    setError(message);
    setSubmitting(false);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <Label text="Name">
        <Input
          required
          maxLength={20}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Grafana"
        />
      </Label>
      <Label text="Check">
        <select
          value={checkType}
          onChange={(e) => setCheckType(e.target.value as CheckType)}
          className={selectClassName}
        >
          {CHECK_TYPES.map((type) => (
            <option key={type.value} value={type.value}>
              {type.label}
            </option>
          ))}
        </select>
      </Label>
      <Label text={checkType === 'http' ? 'Health endpoint' : 'Host and port'}>
        <Input
          required
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          placeholder={
            CHECK_TYPES.find((type) => type.value === checkType)?.example
          }
        />
      </Label>
      <Label text="Used by (optional, comma separated)">
        <Input value={usedBy} onChange={(e) => setUsedBy(e.target.value)} />
      </Label>

      {error && (
        <Typography variant="body2" className="text-error-400">
          {error}
        </Typography>
      )}

      <div className="flex justify-end gap-3">
        <OutlinedButton
          type="button"
          size="small"
          disabled={submitting}
          onClick={onCancel}
        >
          Cancel
        </OutlinedButton>
        <Button type="submit" size="small" disabled={submitting}>
          {submitting ? 'Saving...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
