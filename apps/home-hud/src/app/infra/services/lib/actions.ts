'use server';

import { fetchService, type ServiceDetail } from './homelab-api';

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
