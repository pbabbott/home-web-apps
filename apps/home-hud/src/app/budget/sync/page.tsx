import { AuditClient } from './AuditClient';
import {
  getAllFilterAudit,
  getFilterSelections,
  getJobs,
} from '../lib/budget-api';

export default async function AuditPage() {
  let entries = null;
  let truncated = false;

  try {
    ({ entries, truncated } = await getAllFilterAudit());
  } catch (err) {
    console.error('Failed to load audit log from budget-api:', err);
  }

  // Used only to decide which audit rows can link to a rule that still exists.
  let ruleIds: string[] | null = null;

  try {
    ruleIds = (await getFilterSelections()).map((rule) => rule.id);
  } catch (err) {
    console.error('Failed to load filter rules from budget-api:', err);
  }

  let jobs = null;

  try {
    jobs = await getJobs();
  } catch (err) {
    console.error('Failed to load jobs from budget-api:', err);
  }

  return (
    <AuditClient
      entries={entries}
      truncated={truncated}
      ruleIds={ruleIds}
      jobs={jobs}
    />
  );
}
