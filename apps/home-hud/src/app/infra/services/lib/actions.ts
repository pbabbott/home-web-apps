'use server';

import {
  fetchService,
  sendService,
  type ServiceDetail,
  type ServiceInput,
} from './homelab-api';

/** `null` when homelab-api cannot be reached. */
export async function getServiceDetail(
  id: string,
): Promise<ServiceDetail | null> {
  try {
    return await fetchService(id);
  } catch (err) {
    console.error(`Failed to load service ${id} from homelab-api:`, err);
    return null;
  }
}

// The write actions return a message to show instead of throwing: Next redacts
// errors thrown from server actions in production.

export async function addService(input: ServiceInput): Promise<string | null> {
  return sendService('POST', '/services', input);
}

export async function updateService(
  id: string,
  input: Partial<ServiceInput>,
): Promise<string | null> {
  return sendService('PATCH', `/services/${encodeURIComponent(id)}`, input);
}

export async function removeService(id: string): Promise<string | null> {
  return sendService('DELETE', `/services/${encodeURIComponent(id)}`);
}
