import {
  Combobox,
  HorizontalRule,
  Input,
  OutlinedButton,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  TransparentPanel,
  Typography,
} from '@abbottland/fui-components';
import type {
  CategoryOption,
  RuleFilters,
  SortKey,
  StatusFilter,
} from './filter-list';

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'updated', label: 'Last updated' },
  { value: 'applied-recent', label: 'Most recently applied' },
  { value: 'applied-oldest', label: 'Least recently applied' },
  { value: 'name', label: 'Name' },
];

/** Search, category and sort fields on top; status chips (with counts) below. */
export function FilterToolbar({
  filters,
  sort,
  counts,
  categories,
  onFilters,
  onSort,
}: {
  filters: RuleFilters;
  sort: SortKey;
  counts: Record<StatusFilter, number>;
  categories: CategoryOption[];
  onFilters: (next: RuleFilters) => void;
  onSort: (next: SortKey) => void;
}) {
  const status = filters.status;
  const chips: { value: StatusFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'active', label: 'Active' },
    { value: 'disabled', label: 'Disabled' },
    { value: 'stale', label: 'Stale' },
  ];

  return (
    <TransparentPanel color="dark" className="flex flex-col gap-1 p-4">
      <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1.5fr)]">
        <Field label="Search">
          <Input
            type="search"
            color="primary"
            aria-label="Search rules"
            placeholder="Name, payee, amount, category…"
            value={filters.query}
            onChange={(e) => onFilters({ ...filters, query: e.target.value })}
            className="h-10 w-full"
          />
        </Field>
        <Field label="Category">
          <Combobox
            options={categories}
            value={filters.categoryId}
            onValueChange={(categoryId) =>
              onFilters({ ...filters, categoryId })
            }
            clearLabel="Any category"
            placeholder="Any category"
            label="Category"
            searchPlaceholder="Search categories…"
            emptyText="No categories found"
          />
        </Field>
        <Field label="Sort by">
          <Select value={sort} onValueChange={(v) => onSort(v as SortKey)}>
            <SelectTrigger aria-label="Sort rules" className="w-full" />
            <SelectContent label="Sort rules">
              {SORTS.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <HorizontalRule color="neutral" />
      <div className="flex flex-wrap items-center gap-3">
        <Typography
          variant="caption"
          component="span"
          className="uppercase tracking-widest text-primary-400"
        >
          Status
        </Typography>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Status">
          {chips.map((c) => (
            <OutlinedButton
              key={c.value}
              size="small"
              aria-pressed={status === c.value}
              selected={status === c.value}
              onClick={() => onFilters({ ...filters, status: c.value })}
            >
              {c.label} {counts[c.value]}
            </OutlinedButton>
          ))}
        </div>
      </div>
    </TransparentPanel>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Typography
        variant="caption"
        component="span"
        className="uppercase tracking-widest text-primary-400"
      >
        {label}
      </Typography>
      {children}
    </div>
  );
}
