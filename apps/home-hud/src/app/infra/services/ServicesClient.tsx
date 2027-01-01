'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { HexagonCluster, Typography } from '@abbottland/fui-components';
import { DetailPanel } from '../../components/DetailPanel';
import { ServiceControls } from './ServiceControls';
import { ServiceDetailPanel } from './ServiceDetailPanel';
import { ServiceForm } from './ServiceForm';
import { addService, getServiceDetail, updateService } from './lib/actions';
import { formatResponseTime } from './lib/display';
import type { ServiceDetail, ServiceSummary } from './lib/homelab-api';
import { SLOTS } from './lib/wall';

const REFRESH_MS = 30_000;

/** A registered service is followed by id, so it stays selected when moved. */
type Selection = { id: string } | { slot: number } | null;

export function ServicesClient({
  services,
  problem,
}: {
  services: ServiceSummary[];
  problem: string | null;
}) {
  const router = useRouter();
  const [selection, setSelection] = useState<Selection>(null);
  const [editing, setEditing] = useState(false);
  // Keyed by service id, so a late response for a deselected service is unused.
  const [details, setDetails] = useState<Record<string, ServiceDetail | null>>(
    {},
  );

  const selected = services.find(
    (service) =>
      selection &&
      ('id' in selection
        ? service.id === selection.id
        : service.slot === selection.slot),
  );
  const emptySlot =
    !selected && selection && 'slot' in selection ? selection.slot : null;
  const selectedId = selected?.id ?? null;

  const select = (next: Selection) => {
    setSelection(next);
    setEditing(false);
  };
  const close = () => select(null);

  // Keeps status current while waiting for the NAS to come back.
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [router]);

  // `services` is a new array on every refresh, which refetches the detail too.
  useEffect(() => {
    if (selectedId === null) return;

    getServiceDetail(selectedId)
      .catch(() => null)
      .then((detail) => {
        setDetails((prev) => ({ ...prev, [selectedId]: detail }));
      });
  }, [selectedId, services]);

  const tiles = SLOTS.map(({ slot, column, row }) => {
    const service = services.find((other) => other.slot === slot);
    const active = service ? service === selected : slot === emptySlot;

    return {
      column,
      row,
      label: service?.name ?? '+',
      lowerLabel: service && formatResponseTime(service.responseTimeMs),
      status: service?.status,
      dimmed: !service,
      ariaLabel: service
        ? `${service.name}, ${service.status}`
        : `Empty hexagon ${slot}`,
      active,
      onClick: () =>
        select(active ? null : service ? { id: service.id } : { slot }),
    };
  });

  const panel = () => {
    if (emptySlot !== null) {
      return (
        <DetailPanel title={`Hexagon ${emptySlot}`} onClose={close}>
          <ServiceForm
            key={emptySlot}
            submitLabel="Register"
            onCancel={close}
            onSubmit={async (values) => {
              const error = await addService({ ...values, slot: emptySlot });
              if (!error) router.refresh();
              return error;
            }}
          />
        </DetailPanel>
      );
    }

    if (!selected) {
      return (
        <Typography variant="body1" className="text-neutral-400">
          Select a hexagon to see a service or register one.
        </Typography>
      );
    }

    if (editing && selected.checkType && selected.check) {
      return (
        <DetailPanel title={`Edit ${selected.name}`} onClose={close}>
          <ServiceForm
            key={selected.id}
            initial={{
              name: selected.name,
              checkType: selected.checkType,
              target: selected.check.target,
              usedBy: selected.usedBy,
            }}
            submitLabel="Save"
            onCancel={() => setEditing(false)}
            onSubmit={async (values) => {
              const error = await updateService(selected.id, values);
              if (!error) {
                setEditing(false);
                router.refresh();
              }
              return error;
            }}
          />
        </DetailPanel>
      );
    }

    return (
      <ServiceDetailPanel
        key={selected.id}
        service={selected}
        detail={details[selected.id]}
        onClose={close}
      >
        <ServiceControls
          service={selected}
          services={services}
          onEdit={() => setEditing(true)}
          onMoved={() => {
            select({ id: selected.id });
            router.refresh();
          }}
          onRemoved={() => {
            close();
            router.refresh();
          }}
        />
      </ServiceDetailPanel>
    );
  };

  return (
    <main className="flex flex-col gap-6 bg-neutral-800 p-8">
      {/* Wall first in the DOM: on top when narrow, on the right when wide. */}
      <div className="flex flex-col gap-6 lg:flex-row-reverse lg:items-start">
        <div className="flex w-full justify-end lg:w-1/2 lg:shrink-0 xl:w-[37rem]">
          <HexagonCluster tiles={tiles} />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <Typography variant="h1" component="h1">
            Services
          </Typography>

          {problem && (
            <Typography variant="body1" className="text-error-400">
              {problem}
            </Typography>
          )}

          <div className="h-[36rem] w-full max-w-xl self-center">{panel()}</div>
        </div>
      </div>
    </main>
  );
}
