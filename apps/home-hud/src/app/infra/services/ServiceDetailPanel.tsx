import type { ReactNode } from 'react';
import { Badge, type BadgeColor, Typography } from '@abbottland/fui-components';
import { DetailPanel, Field } from '../../components/DetailPanel';
import { formatDuration, formatResponseTime } from './lib/display';
import type { ServiceDetail, ServiceSummary } from './lib/homelab-api';

const STATUS_BADGE_COLOR: Record<ServiceSummary['status'], BadgeColor> = {
  healthy: 'success',
  warning: 'warning',
  error: 'error',
  unknown: 'dark',
};

const HISTORY_COLOR = {
  up: 'bg-success-500',
  down: 'bg-error-500',
  unknown: 'bg-neutral-600',
};

const formatTime = (seconds: number) =>
  new Date(seconds * 1000).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

function History({ history }: { history: ServiceDetail['history'] }) {
  if (!history) return 'History unavailable';

  return (
    <>
      <div
        className="flex h-6"
        role="img"
        aria-label="Up and down over the last 24 hours"
      >
        {history.buckets.map((bucket) => (
          <span
            key={bucket.start}
            className={`flex-1 ${HISTORY_COLOR[bucket.state]}`}
            title={`${formatTime(bucket.start)}: ${bucket.state}`}
          />
        ))}
      </div>
      <div className="flex justify-between text-neutral-400">
        <span>24h ago</span>
        <span>now</span>
      </div>
    </>
  );
}

function LastOutage({ detail }: { detail: ServiceDetail }) {
  const { history, lastOutage } = detail;

  if (!history) return 'History unavailable';
  if (history.buckets.every((b) => b.state === 'unknown')) return 'No data';
  if (!lastOutage) return 'None recorded in the last 24h';

  return (
    <div>
      <div>
        Start: {lastOutage.startedBeforeHistory && 'before '}
        {formatTime(lastOutage.start)}
      </div>
      <div>
        End:{' '}
        {lastOutage.end === null ? 'not recovered' : formatTime(lastOutage.end)}
      </div>
      <div>Duration: {formatDuration(lastOutage.durationSeconds)}</div>
    </div>
  );
}

export function ServiceDetailPanel({
  service,
  detail,
  onClose,
  children,
}: {
  /** From the page's list, so status is shown before the detail loads. */
  service: ServiceSummary;
  /** undefined = loading, null = could not be loaded. */
  detail: ServiceDetail | null | undefined;
  onClose: () => void;
  /** Move, edit and remove controls. */
  children?: ReactNode;
}) {
  return (
    <DetailPanel title={service.name} onClose={onClose}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge color={STATUS_BADGE_COLOR[service.status]}>
          {service.status}
        </Badge>
        <Typography variant="caption" className="text-neutral-400">
          {service.statusReason}
        </Typography>
      </div>

      {service.check && (
        <Field
          label="Checked"
          value={
            <div className="flex flex-col gap-1">
              <span>{service.check.description}</span>
              <span className="break-all text-neutral-400">
                {service.check.target}
              </span>
              {service.check.portOnly && (
                <span className="text-warning-400">
                  A TCP check only proves the port is open.
                </span>
              )}
            </div>
          }
        />
      )}
      <Field
        label="Response time"
        value={formatResponseTime(service.responseTimeMs)}
      />

      {detail === undefined && (
        <Typography variant="body2">Loading...</Typography>
      )}
      {detail === null && (
        <Typography variant="body2" className="text-error-400">
          Could not load history from homelab-api.
        </Typography>
      )}
      {detail && (
        <>
          <Field
            label="Last 24h"
            value={<History history={detail.history} />}
          />
          <Field label="Last outage" value={<LastOutage detail={detail} />} />
          {detail.components && (
            <Field
              label="Components"
              value={detail.components.map((component) => (
                <div key={component.name}>
                  {component.name}: {component.status}
                </div>
              ))}
            />
          )}
        </>
      )}

      {service.usedBy.length > 0 && (
        <Field
          label="Used by"
          value={service.usedBy.map((user) => (
            <div key={user}>{user}</div>
          ))}
        />
      )}

      {children}
    </DetailPanel>
  );
}
