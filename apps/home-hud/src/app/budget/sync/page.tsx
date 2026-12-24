import { AuditClient } from './AuditClient';
import {
  getAllFilterAudit,
  getFilterSelections,
  getRunsPage,
  type RunsPage,
} from '../lib/budget-api';

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ runsPage?: string }>;
}) {
  const requested = Number.parseInt((await searchParams).runsPage ?? '', 10);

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

  let runsPage: RunsPage | null = null;

  try {
    runsPage = await getRunsPage(Number.isFinite(requested) ? requested : 1);
  } catch (err) {
    console.error('Failed to load sync runs from budget-api:', err);
  }

  return (
    <AuditClient
      entries={entries}
      truncated={truncated}
      ruleIds={ruleIds}
      runsPage={runsPage}
    />
  );
}
