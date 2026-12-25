import { Link } from 'react-router-dom';
import { StatusBadge } from '../components/ui/StatusBadge.jsx';
import { EmptyState, ErrorState } from '../components/ui/States.jsx';
import { TableSkeleton } from '../components/ui/TableSkeleton.jsx';
import { ProductThumb } from '../components/ui/ProductThumb.jsx';
import { Pagination } from '../components/ui/Pagination.jsx';
import { FilterSelect } from '../components/ui/Fields.jsx';
import { Button } from '../components/ui/Button.jsx';
import { PageHeader } from '../components/ui/Layout.jsx';
import { usePagedList } from '../hooks/usePagedList.js';
import { useUrlFilters } from '../hooks/useUrlFilters.js';
import { adminApi } from '../services/adminApi.js';
import { PRODUCT_STATUS_META } from '../utils/constants.js';
import { formatBdt } from '../utils/format.js';

const statuses = Object.entries(PRODUCT_STATUS_META).map(([value, meta]) => ({ value, label: meta.label }));

export function ProductsPage() {
  const [filters, setFilter] = useUrlFilters(['status']);
  const list = usePagedList((params) => adminApi.products(params), { ...filters, limit: 12 });
  return (
    <div className="space-y-5">
      <PageHeader title="Products" subtitle="Check prices and stock. Open a potter’s photos to review new listings." />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterSelect label="Product status" placeholder="All statuses" value={filters.status}
          onChange={(e) => setFilter('status', e.target.value)} options={statuses} />
        <Button onClick={() => list.reload()} disabled={list.loading}>Refresh</Button>
      </div>
      {list.error && <ErrorState error={list.error} onRetry={list.reload} />}
      {!list.data && list.loading && <TableSkeleton />}
      {list.data && (
        <>
          {!list.data.items.length && <EmptyState icon="products" title="No products found" description="Try another status or review photos in Potters." />}
          <div aria-busy={list.loading} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {list.data.items.map((p) => (
              <article key={p.id} className="rounded-2xl border border-line bg-white p-4 shadow-sm">
                <ProductThumb product={p} className="aspect-[5/4] w-full" />
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <StatusBadge value={p.status} meta={PRODUCT_STATUS_META} />
                  <span className={p.stock === 0 ? 'text-sm text-red-700' : 'text-sm text-charcoal-soft'}>
                    {p.stock == null ? 'Stock unset' : p.stock === 0 ? 'Out of stock' : p.stock + ' in stock'}
                  </span>
                </div>
                <h2 className="mt-3 break-words text-lg font-semibold">{p.name || 'Untitled draft'}</h2>
                <p className="mb-3">{p.price == null ? 'Price unset' : formatBdt(p.price)}</p>
                <Link className="text-sm font-medium text-terracotta-700 hover:underline" to={'/potters/' + p.potterId + '?tab=photos'}>
                  {p.potterName || p.potterId} · Review photos →
                </Link>
              </article>
            ))}
          </div>
          <Pagination page={list.page} hasPrev={list.hasPrev} hasNext={list.hasNext} onPrev={list.prev} onNext={list.next} loading={list.loading} count={list.data.items.length} />
        </>
      )}
    </div>
  );
}
