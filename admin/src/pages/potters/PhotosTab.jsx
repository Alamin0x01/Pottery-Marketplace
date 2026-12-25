import { ListingDraft } from './ListingDraft.jsx';
import { useState } from 'react';
import { Button } from '../../components/ui/Button.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { Pagination } from '../../components/ui/Pagination.jsx';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States.jsx';
import { usePagedList } from '../../hooks/usePagedList.js';
import { adminApi } from '../../services/adminApi.js';
import { formatDateTime } from '../../utils/format.js';

const tones = {
  pending: 'bg-amber-50 text-amber-900',
  approved: 'bg-emerald-50 text-emerald-800',
  rejected: 'bg-red-50 text-red-800',
};
const src = (item) => 'data:image/jpeg;base64,' + item.photo;

export function PhotosTab({ potter }) {
  const list = usePagedList((params) => adminApi.potters.photos(potter.id, params), {});
  const [draft, setDraft] = useState(null);
  const [preview, setPreview] = useState(null);
  const [decision, setDecision] = useState(null);
  const approve = decision?.status === 'approved';
  const action = approve ? 'Approve' : 'Reject';

  async function review() {
    await adminApi.potters.review(potter.id, decision.item.id, decision.status);
    await list.reload();
  }

  return (
    <Card title="Photo review" subtitle="Approval records a decision only. Photos stay private until a listing is published."
      action={<Button onClick={() => list.reload()} loading={list.loading}>Refresh</Button>}>
      {list.loading ? <Skeleton className="m-5 h-52" /> : list.error ? (
        <ErrorState error={list.error} onRetry={list.reload} compact />
      ) : !list.data.items.length ? (
        <EmptyState icon="products" title="No photos yet" description="Photos sent from the Potter app will appear here." />
      ) : (
        <>
          <div className="grid gap-5 p-5 sm:grid-cols-2 xl:grid-cols-3">
            {list.data.items.map((item) => (
              <article key={item.id} className="overflow-hidden rounded-xl border border-line">
                <button type="button" className="block w-full cursor-zoom-in bg-stone-100" onClick={() => setPreview(item)}
                  aria-label={'Enlarge photo from ' + formatDateTime(item.createdAt)}>
                  <img className="aspect-[4/3] w-full object-contain" alt={'Submission by ' + potter.name} src={src(item)} />
                </button>
                <div className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-charcoal-soft">
                    <span className={'rounded-full px-2.5 py-1 font-medium capitalize ' + tones[item.status]}>{item.status}</span>
                    <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
                  </div>
                  {item.status === 'pending' ? (
                    <div className="flex gap-2">
                      <Button className="flex-1" variant="primary" disabled={potter.status !== 'active'}
                        onClick={() => setDecision({ item, status: 'approved' })}>Approve</Button>
                      <Button variant="dangerOutline" onClick={() => setDecision({ item, status: 'rejected' })}>Reject</Button>
                    </div>
                  ) : <p className="text-xs text-charcoal-soft">Reviewed {formatDateTime(item.reviewedAt)}</p>}
                  {item.status === 'approved' && (
                    <>
                      {item.listing && <p className="font-medium text-charcoal">{item.listing.name}</p>}
                      <Button variant="primary" disabled={potter.status !== 'active'} onClick={() => setDraft(item)}>
                        {item.listing ? 'Edit draft' : 'Create listing draft'}
                      </Button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
          <Pagination page={list.page} hasPrev={list.hasPrev} hasNext={list.hasNext} onPrev={list.prev} onNext={list.next} loading={list.loading} />
        </>
      )}
      {draft && <ListingDraft potterId={potter.id} item={draft} onClose={() => setDraft(null)} reload={list.reload} />}
      {preview && (
        <Modal title={potter.name} description={formatDateTime(preview.createdAt)} size="max-w-4xl" onClose={() => setPreview(null)}>
          <img className="max-h-[70vh] w-full object-contain" src={src(preview)} alt="Full submission" />
        </Modal>
      )}
      {decision && (
        <ConfirmDialog title={action + ' this photo?'} description="This decision is final for this submission."
          tone={approve ? 'primary' : 'danger'} confirmLabel={action} onConfirm={review} onClose={() => setDecision(null)}>
          <img className="max-h-[40vh] w-full object-contain" src={src(decision.item)} alt="Photo under review" />
          <p>{potter.name} · {formatDateTime(decision.item.createdAt)}</p>
        </ConfirmDialog>
      )}
    </Card>
  );
}
