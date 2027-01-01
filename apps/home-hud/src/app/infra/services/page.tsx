import { ServicesClient } from './ServicesClient';
import { loadServices } from './lib/display';
import { fetchServices } from './lib/homelab-api';

// Live status: never prerender.
export const dynamic = 'force-dynamic';

export default async function ServicesPage() {
  const { services, problem } = await loadServices(fetchServices);

  return <ServicesClient services={services} problem={problem} />;
}
