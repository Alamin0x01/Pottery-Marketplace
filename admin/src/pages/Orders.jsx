import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { DataTable } from '../components/ui/DataTable.jsx';
import { FilterSelect, TextField } from '../components/ui/Fields.jsx';
import { DetailList, PageHeader } from '../components/ui/Layout.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { Pagination } from '../components/ui/Pagination.jsx';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States.jsx';
import { StatusBadge } from '../components/ui/StatusBadge.jsx';
import { TableSkeleton } from '../components/ui/TableSkeleton.jsx';
import { useAsync } from '../hooks/useAsync.js';
import { usePagedList } from '../hooks/usePagedList.js';
import { adminApi } from '../services/adminApi.js';
import { ORDER_STATUS_META } from '../utils/constants.js';
import { formatBdt, formatDateTime } from '../utils/format.js';

const actions = {
  contacted: 'Mark contacted', price_negotiation: 'Start negotiation',
  confirmed: 'Confirm order', processing: 'Start processing', shipped: 'Mark shipped',
  delivered: 'Mark delivered', cancelled: 'Cancel order',
};
const options = Object.entries(ORDER_STATUS_META).map(([value, { label }]) => ({ value, label }));
const unit = (order) => order.negotiatedPrice ?? order.listedPrice;
const total = (order) => formatBdt(unit(order) * order.quantity);
const badge = (value) => <StatusBadge value={value} meta={ORDER_STATUS_META} />;
const columns = [
  { key: 'id', header: 'Order', render: (o) => <Link to={'/orders/' + o.id} className="font-mono text-xs font-semibold text-terracotta-700 underline">{o.id}</Link> },
  { key: 'product', header: 'Product', hideBelow: 'sm', render: (o) => <span>{o.quantity} × {o.productName}</span> },
  { key: 'buyer', header: 'Customer', hideBelow: 'lg', render: (o) => o.buyerName },
  { key: 'total', header: 'Total', hideBelow: 'md', render: total },
  { key: 'status', header: 'Status', render: (o) => badge(o.status) },
  { key: 'date', header: 'Placed', hideBelow: 'xl', render: (o) => formatDateTime(o.createdAt) },
  { key: 'view', header: '', hideBelow: 'sm', render: (o) => <Link className="font-medium text-terracotta-700" to={'/orders/' + o.id}>Manage →</Link> },
];

export function OrdersPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const list = usePagedList((filters, signal) => adminApi.orders(filters, signal), { status, limit: 15 });
  return (
    <div className="space-y-5">
      <PageHeader title="Orders" subtitle="Open an order to confirm the price, track delivery or cancel a request."
        actions={<Button loading={list.loading} onClick={() => list.reload()}>Refresh</Button>} />
      <Card title="Order requests" action={<FilterSelect label="Order status" placeholder="All statuses" options={options}
        value={status} onChange={(e) => setParams(e.target.value ? { status: e.target.value } : {})} />}>
        {list.loading ? <TableSkeleton /> : list.error ? <ErrorState error={list.error} onRetry={list.reload} compact />
          : !list.data.items.length ? <EmptyState icon="orders" title="No matching orders" /> : <>
            <DataTable columns={columns} rows={list.data.items} caption="Orders by date" />
            <Pagination page={list.page} hasPrev={list.hasPrev} hasNext={list.hasNext} onNext={list.next} onPrev={list.prev} loading={list.loading} />
          </>}
      </Card>
    </div>
  );
}

function ChangeDialog({ order, status, close, saved }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const cancel = status === 'cancelled';
  async function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (status === 'confirmed') data.negotiatedPrice = Number(data.negotiatedPrice);
    setBusy(true);
    try {
      await adminApi.changeOrderStatus(order.id, { ...data, status, expectedStatus: order.status });
      saved();
    } catch (err) {
      setBusy(false);
      setError(err.message);
    }
  }
  return (
    <Modal title={actions[status]} description={order.id + ' · ' + order.quantity + ' × ' + order.productName} locked={busy} onClose={close}
      footer={<>
        <Button onClick={close} disabled={busy}>Go back</Button>
        <Button variant={cancel ? 'danger' : 'primary'} loading={busy} form="order-action" type="submit">{actions[status]}</Button>
      </>}>
      <form id="order-action" onSubmit={submit} className="space-y-4 text-sm text-charcoal">
        <div className="flex items-center gap-3">{badge(order.status)} → {badge(status)}</div>
        {status === 'contacted' && <p>Record this step after the potter and customer have been in contact.</p>}
        {status === 'confirmed' && <TextField type="number" min="1" max="10000000" step="1" name="negotiatedPrice"
          label="Agreed price per piece (৳)" defaultValue={unit(order)} required hint="Stock was already reserved at checkout." />}
        {status === 'shipped' && <>
          <TextField label="Courier" name="courierName" required minLength={2} maxLength={80} />
          <TextField label="Tracking number" name="trackingNumber" required minLength={2} maxLength={100} />
        </>}
        {status === 'delivered' && <p>Delivery is final. Confirm only after the customer receives the order.</p>}
        {cancel && <>
          <p>This returns {order.quantity} unit(s) to stock. Cancellation is final.</p>
          <TextField label="Reason for cancellation (admin only)" name="note" required multiline minLength={3} maxLength={200} />
        </>}
        {error && <p role="alert" className="text-red-700">{error}</p>}
      </form>
    </Modal>
  );
}

export function OrderDetailPage() {
  const { id } = useParams();
  const [action, setAction] = useState(null);
  const { data, error, loading, reload } = useAsync((signal) => adminApi.order(id, signal), [id]);
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading || data?.order.id !== id) return <Skeleton className="h-48" />;
  const { order, history, actions: allowed } = data;
  return (
    <div className="space-y-5">
      <PageHeader title={id} back={{ to: '/orders', label: 'All orders' }} badge={badge(order.status)}
        subtitle={'Placed ' + formatDateTime(order.createdAt)} actions={<Button onClick={() => reload()}>Refresh</Button>} />
      <Card title={order.productName} subtitle={order.quantity + ' × ' + formatBdt(unit(order)) + ' · Total ' + total(order)}>
        <div className="flex flex-wrap gap-3 p-5">
          {allowed.length === 0 && <span className="text-sm text-charcoal-soft">This order is closed.</span>}
          {allowed.map((next, i) => <Button key={next} variant={next === 'cancelled' ? 'dangerOutline' : i === 0 ? 'primary' : 'secondary'}
            onClick={() => setAction(next)}>{actions[next]}</Button>)}
        </div>
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Customer & delivery">
          <DetailList items={[
            { label: 'Customer', value: order.buyerName }, { label: 'Phone', value: order.buyerPhone },
            { label: 'Address', value: order.deliveryAddress }, { label: 'District', value: order.deliveryDistrict },
            { label: 'Courier', value: order.courierName }, { label: 'Tracking number', value: order.trackingNumber },
            { label: 'Listed price', value: formatBdt(order.listedPrice) },
            { label: 'Agreed unit price', value: order.negotiatedPrice != null ? formatBdt(order.negotiatedPrice) : 'Not agreed yet' },
            { label: 'Potter', value: <Link className="underline" to={'/potters/' + order.potterId}>{order.potterId}</Link> },
          ]} />
        </Card>
        <Card title="Status history" subtitle="Most recent update first">
          <ol className="divide-y divide-line px-5">
            {history.map((h) => <li key={h.id} className="space-y-1 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">{badge(h.newStatus)}
                <span className="text-xs text-charcoal-soft">{formatDateTime(h.timestamp)}</span></div>
              {h.note && <p className="break-words text-sm text-charcoal-soft">{h.note}</p>}
            </li>)}
          </ol>
        </Card>
      </div>
      {action && <ChangeDialog status={action} order={order} close={() => setAction(null)}
        saved={() => { setAction(null); reload(); }} />}
    </div>
  );
}
