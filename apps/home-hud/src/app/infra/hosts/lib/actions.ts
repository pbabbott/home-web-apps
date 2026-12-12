'use server';

import type { ExporterType, Host, HostType } from './homelab-api';

const HOMELAB_API_URL = process.env.HOMELAB_API_URL ?? 'http://localhost:4003';

export interface CreateHostInput {
  name: string;
  ipAddress: string;
  hostType: HostType;
  exporterType?: ExporterType;
  instance?: string;
  model3d?: string;
}

export async function createHost(input: CreateHostInput): Promise<Host> {
  const res = await fetch(`${HOMELAB_API_URL}/hosts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`homelab-api POST /hosts returned ${res.status}: ${body}`);
  }

  return (await res.json()) as Host;
}

/**
 * Returns a user-facing message when the host is still referenced by another
 * record (409), `null` on success. Returned rather than thrown because Next
 * redacts the messages of errors thrown from server actions in production.
 */
export async function deleteHost(id: string): Promise<string | null> {
  const res = await fetch(`${HOMELAB_API_URL}/hosts/${id}`, {
    method: 'DELETE',
  });

  if (res.status === 409) {
    return 'This host is still used by a source (e.g. an Exodus migration source). Unlink or remove that source first, then try again.';
  }

  if (!res.ok) {
    const body = await res.text();
    throw new Error(
      `homelab-api DELETE /hosts/${id} returned ${res.status}: ${body}`,
    );
  }

  return null;
}

export interface UpdateHostInput {
  name?: string;
  ipAddress?: string;
  hostType?: HostType;
  exporterType?: ExporterType;
  instance?: string | null;
  model3d?: string | null;
}

export async function updateHost(
  id: string,
  input: UpdateHostInput,
): Promise<Host> {
  const res = await fetch(`${HOMELAB_API_URL}/hosts/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(
      `homelab-api PATCH /hosts/${id} returned ${res.status}: ${body}`,
    );
  }

  return (await res.json()) as Host;
}
