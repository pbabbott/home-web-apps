'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { TiledHexagons, Typography } from '@abbottland/fui-components';
import { ServiceDetailPanel } from './ServiceDetailPanel';
import { getServiceDetail } from './lib/actions';
import { formatResponseTime, GROUPS } from './lib/display';
import type { ServiceDetail, ServiceSummary } from './lib/homelab-api';

const REFRESH_MS = 30_000;

export function ServicesClient({
  services,
  problem,
}: {
  services: ServiceSummary[];
  problem: string | null;
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Keyed by service id, so a late response for a deselected service is unused.
  const [details, setDetails] = useState<Record<string, ServiceDetail | null>>(
    {},
  );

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

  const selected = services.find((service) => service.id === selectedId);

  return (
    <main className="flex flex-col gap-6 bg-neutral-800 p-8">
      <Typography variant="h1" component="h1">
        Services
      </Typography>

      {problem && (
        <Typography variant="body1" className="text-error-400">
          {problem}
        </Typography>
      )}

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="flex flex-1 flex-wrap items-start gap-12">
          {GROUPS.map((group) => (
            <section key={group.id} className="flex flex-col gap-3">
              <Typography variant="h5" component="h2">
                {group.label}
              </Typography>
              <TiledHexagons
                maxHorizontal={3}
                tiles={services
                  .filter((service) => service.group === group.id)
                  .map((service) => ({
                    label: service.name,
                    lowerLabel: formatResponseTime(service.responseTimeMs),
                    status: service.status,
                    active: service.id === selectedId,
                    onClick: () =>
                      setSelectedId((current) =>
                        current === service.id ? null : service.id,
                      ),
                  }))}
              />
            </section>
          ))}
        </div>

        {selected && (
          <div className="w-full shrink-0 lg:h-[36rem] lg:w-96">
            <ServiceDetailPanel
              key={selected.id}
              service={selected}
              detail={details[selected.id]}
              onClose={() => setSelectedId(null)}
            />
          </div>
        )}
      </div>
    </main>
  );
}
