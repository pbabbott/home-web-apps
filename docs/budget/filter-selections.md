# Filter rules (FilterSelections)

A **FilterSelection** is a saved rule that selects YNAB transactions and says what to do with the unapproved ones: **categorize** and/or **auto approve**. The `apply_filter_selections` job runs the enabled rules after the ETL and writes an audit entry for everything it does. Managed in home-hud at `/budget/filters`; the audit log is on `/budget/sync`.

## Model (`packages/budget-db`)

- `budget_filter_selections` — the rule: `account_id?`, `payee_id?` (or instead `payee_match_type?` + `payee_pattern?`: a case-insensitive text match on the payee name — equals / starts with / contains / ends with — so one rule can cover payee variants such as "Royal Bank" / "Royal Bank Mortgage"; a rule uses either the id or the pattern), `amount_min_milliunits?`, `amount_max_milliunits?` (at least one filter), `category_id?`, `auto_approve` (at least one action), `enabled`. Filters match by YNAB **id**, so renaming an account or payee in YNAB does not break a rule. Amounts are signed milliunits: outflows are negative.
- `budget_filter_selection_audit` — append-only. One row per action (`categorize` / `approve`) with `status` `applied`, `skipped_conflict`, `unchanged` (a `categorize` row logged when the transaction was already categorized in YNAB, so `from_value` = `to_value`) or `failed`, the transaction snapshot, `from_value` / `to_value`, and `rule_description` + `rule_snapshot`: the rule's text and fields **as they were at apply time**. There is no foreign key to the rule, so editing or deleting a rule never rewrites history.

## One matcher for preview and job

`filterConditions` in `src/queries/filter-selections.ts` builds the SQL over the `ynab_transactions_enriched` view. `GET /filter-selections` also returns `auditEntryCount` and `auditAppliedCount` per rule (a `group by filter_selection_id` over the audit table; shown on the rules page). It also returns `lastAppliedAt` and `weeklyApplied` (52 zero-filled UTC-week counts of transactions applied, oldest first) from `getFilterActivityByRule`, which feed the sparklines and the "stale" flag (enabled, but not applied for 8 weeks) on `/budget/filters`; the axis is `applied_at`, so history only goes back to when the audit log started. The editor preview (`POST /filter-selections/preview`) and the job both use it, so the preview is what the job matches. The preview shows all matching history; "would act on" counts only the actionable subset below.

## What the job touches

Only transactions that are **unapproved, not a transfer, not split and not deleted**. A category is set only on **uncategorized** transactions (an already-categorized one can still be approved, and its existing category is logged as an `unchanged` entry). If two enabled rules want different categories for one transaction, nothing is applied to it and a `skipped_conflict` entry is logged per rule (it is logged again on each run until the rules are fixed). Approve flags from several rules merge.

## The job (`apply_filter_selections`)

1. Load enabled rules, find actionable matches, resolve conflicts (`resolveMatches`).
2. Drop actions already audited as `applied` (so a run while the typed tables are stale never re-sends a change).
3. `PATCH /plans/{plan}/transactions` in batches of 100 (one YNAB request each) via `ynabPatch`, then write the audit rows. A rejected batch writes `failed` rows and fails the job; a 429 stops cleanly with no rows for that batch.
4. If anything was written, queue `ynab_sync` for the `transactions` endpoint so the change flows back raw -> typed.

Chain: `ynab_sync` -> `ynab_transform` (enqueues apply when it applied new raw responses) -> `apply_filter_selections` -> `ynab_sync {transactions}` -> `ynab_transform` -> apply again, which finds nothing and ends the chain. "Apply filter rules" under "More actions" on `/budget/sync` runs it manually. It **writes to YNAB**, which is why the integration setup keeps the token unset (see [YNAB ingestion](./ynab-ingestion.md)); tests mock `ynabPatch`.

## Adding a filter type (for example date ranges)

Add the column to `budget_filter_selections` (+ migration), a condition in `filterConditions`, the clause in `describeRule` (`src/filter-selection-rules.ts`), the field in budget-api's `filterSelectionBodySchema` / `previewBodySchema`, and the control in home-hud's `FilterEditor`.

## Rule candidates (`/budget/candidates`)

A discovery page that proposes rules from your own categorization history. `GET /candidates?planId=&unapprovedOnly=&includeCovered=&sinceMonths=` in `budget-api` calls `listCandidates` (`packages/budget-db/src/queries/candidates.ts`), which reads `sinceMonths` (default 12) of `ynab_transactions_enriched` (transfers and splits excluded) and scores them with the pure functions in `packages/budget-db/src/candidate-scoring.ts` (unit tested).

- **Grouping**: `normalizePayee` strips `PPD ID: …`, `CK-WTH`/`SAV-WTH`, `#123` and long digit runs so spelling variants share one payee group.
- **One proposal per payee and category**: evidence is the payee's approved, categorized transactions. Each category with at least 3 of them becomes a proposal (key `payee::categoryId`), so Xcel gives `Xcel → Electric` while its single one-off filed as `Home contracts` produces none. A payee never categorized gets one recurrence-only proposal (`categoryId: null`) and can't score above 67.5 (those signals count 1.5x).
- **Outliers and the amount band**: within a proposal, amounts further than 2.5x from the median (needs 4+ rows) are dropped. The rest define a band (padded 20%). Other-category rows outside the band are not counted against consistency. When outliers or out-of-band categorized rows exist, the proposal carries a suggested amount range for the rule (`suggestedAmountMin/Max`); otherwise payee + category is enough.
- **Itemised score** (`breakdown: ScoreLine[]`, lines sum to `score`, max in `SCORE_MAX`): category consistency 55 (share of in-band categorized history in this category, full credit at 3+ transactions), volume 15 (full at 5), recurring 10 (distinct months / span, one per month), stable amount 10 (`exp(-3 × CV)` of the trimmed band), regular day 10 (share within 3 days of the best-fit day). Penalty: -10 when the latest in-band categorized transaction was filed elsewhere (`drift`).
- **Confidence**: high ≥ 75, medium ≥ 50, else low. `reasons` are the three biggest breakdown details.
- Also returned: `evidenceCount`, `outlierCount`, `wouldFixCount` (un-approved in-band rows the rule would act on), `monthly` buckets for the pattern bars, `categoryMix` (rows outside the band flagged `excluded`) and `transactions` (every transaction in the payee group, newest first, each tagged `included`, `outlier`, `other_category`, `would_fix` or `unmatched`).
- `unapprovedOnly` (default on) only filters which proposals are listed. Payees an enabled rule already matches (by payee id or payee text pattern) are hidden unless `includeCovered`.
- "Create rule" opens `/budget/filters/new?payeeId=…` (single payee) or `?matchType=starts_with&pattern=…` (merged spellings), plus `categoryId` and `amountMin`/`amountMax` when suggested; the editor treats those as manual choices and does not overwrite them with its payee-based suggestions.
- The page uses `RadialGauge` from `fui-components` for the score ring and an expandable "Why this score" panel for the breakdown (lines drawn with `ProgressBar`). The panel's "Inspect transactions" button opens a modal listing the `transactions` with their status. The summary strip shows candidate counts and a high/medium/low confidence split bar; confidence and category filters apply in the browser, while the two switches and the time range reload via the URL.
- UI text on this page must stay ASCII: the HUD pixel font lacks glyphs such as en/em dashes, `<` and `>=`, so thresholds are shown with icons and plain numbers.
