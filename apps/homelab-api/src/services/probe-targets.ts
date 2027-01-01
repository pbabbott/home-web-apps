import type { ServiceCheckType } from '@abbottland/homelab-db';
import { loadWall } from './wall-registry';

/** Module names configured on the blackbox exporter in home-kubernetes. */
const MODULES: Record<ServiceCheckType, string> = {
  http: 'http_200',
  tcp: 'tcp_open',
  redis: 'redis_ping',
};

/**
 * Prometheus HTTP service discovery list for the services added in the UI.
 * `null` when they are not known: Prometheus then keeps its previous list,
 * where an empty one would make it drop every target.
 */
export async function listProbeTargets() {
  const wall = await loadWall();
  if (!wall.known) return null;

  return wall.services
    .filter((service) => !service.builtIn)
    .map((service) => ({
      targets: [service.check.target],
      labels: {
        service: service.id,
        __param_module: MODULES[service.checkType!],
      },
    }));
}
