import {
  formatDuration,
  formatResponseTime,
  loadServices,
  unreachableServices,
} from '../../src/app/infra/services/lib/display';
import { SLOTS } from '../../src/app/infra/services/lib/wall';
import type { ServiceSummary } from '../../src/app/infra/services/lib/homelab-api';

const failing: ServiceSummary = {
  ...unreachableServices()[0],
  status: 'error',
  statusReason: 'Check is failing',
};

describe('loadServices', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('passes a failing service through', async () => {
    await expect(
      loadServices(async () => ({
        prometheusReachable: true,
        registryAvailable: true,
        services: [failing],
      })),
    ).resolves.toEqual({ services: [failing], problem: null });
  });

  it('says so when Prometheus is unreachable', async () => {
    const { problem } = await loadServices(async () => ({
      prometheusReachable: false,
      registryAvailable: true,
      services: unreachableServices(),
    }));

    expect(problem).toContain('Prometheus is unreachable');
  });

  it('says so when added services may be missing', async () => {
    const { problem } = await loadServices(async () => ({
      prometheusReachable: true,
      registryAvailable: false,
      services: unreachableServices(),
    }));

    expect(problem).toContain('database is unreachable');
  });

  it('shows all six as unknown when homelab-api is unreachable', async () => {
    const { services, problem } = await loadServices(() =>
      Promise.reject(new Error('ECONNREFUSED')),
    );

    expect(services).toHaveLength(6);
    expect(services.every((s) => s.status === 'unknown')).toBe(true);
    expect(problem).toContain('homelab-api is unreachable');
  });
});

describe('wall', () => {
  it('has 20 distinct hexagons that tile', () => {
    expect(SLOTS).toHaveLength(20);
    expect(new Set(SLOTS.map((s) => `${s.column},${s.row}`)).size).toBe(20);
    // Flat-top hexagons in half-rows: column and row parity always match.
    expect(SLOTS.every((s) => Math.abs(s.column + s.row) % 2 === 0)).toBe(true);
  });
});

describe('formatting', () => {
  it('formats response times and durations', () => {
    expect(formatResponseTime(null)).toBe('n/a');
    expect(formatResponseTime(12)).toBe('12ms');
    expect(formatDuration(45)).toBe('45s');
    expect(formatDuration(600)).toBe('10m');
    expect(formatDuration(7500)).toBe('2h 5m');
  });
});
