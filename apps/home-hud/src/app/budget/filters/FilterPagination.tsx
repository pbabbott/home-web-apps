import { OutlinedButton, Typography } from '@abbottland/fui-components';
import type { Page } from './filter-list';

export function FilterPagination({
  page,
  onPage,
}: {
  page: Page<unknown>;
  onPage: (next: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Typography variant="body2" className="text-neutral-400">
        {page.total === 0
          ? 'No rules'
          : `Showing ${page.from}–${page.to} of ${page.total} rules`}
      </Typography>
      {page.totalPages > 1 && (
        <div className="flex items-center gap-3">
          <OutlinedButton
            size="small"
            disabled={page.page <= 1}
            onClick={() => onPage(page.page - 1)}
          >
            Previous
          </OutlinedButton>
          <Typography variant="body2">
            Page {page.page} of {page.totalPages}
          </Typography>
          <OutlinedButton
            size="small"
            disabled={page.page >= page.totalPages}
            onClick={() => onPage(page.page + 1)}
          >
            Next
          </OutlinedButton>
        </div>
      )}
    </div>
  );
}
