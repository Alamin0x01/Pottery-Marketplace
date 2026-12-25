import { useState } from 'react';
import { Button } from '../../components/ui/Button.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { SelectField, TextField } from '../../components/ui/Fields.jsx';
import { adminApi } from '../../services/adminApi.js';

const categories = ['Home Decoration', 'Kitchenware', 'Garden', 'Tableware', 'Storage', 'Other'];

export function ListingDraft({ potterId, item, onClose, reload }) {
  const [listing, setListing] = useState(item.listing);
  const [version, setVersion] = useState(item.draftVersion);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [consent, setConsent] = useState(false);
  const [manual, setManual] = useState(false);

  async function generate() {
    setError('');
    setBusy('generate');
    try {
      const result = await adminApi.potters.generate(potterId, item.id);
      setListing(result.listing);
      setVersion(result.draftVersion);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  async function save(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    values.tags = values.tags.split(',').map((tag) => tag.trim()).filter(Boolean);
    setError('');
    setBusy('save');
    try {
      await adminApi.potters.saveDraft(potterId, item.id, { listing: values, version });
      onClose();
      reload();
    } catch (err) {
      setError(err.status === 400 ? 'Check the fields. Use plain text and up to 10 tags of 30 characters each.' : err.message);
      setBusy('');
    }
  }

  return (
    <Modal title="Listing draft" description="Review the details before saving. This does not publish a product."
      size="max-w-xl" locked={Boolean(busy)} onClose={() => {
        onClose();
        if (version !== item.draftVersion) reload();
      }}>
      <div className="space-y-4 text-sm text-charcoal">
        <img src={'data:image/jpeg;base64,' + item.photo} className="max-h-[28vh] w-full rounded-xl bg-stone-50 object-contain" alt="Approved pottery submission" />
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{error}</p>}
        {!listing && !manual ? (
          <>
            <label className="flex items-start gap-3">
              <input type="checkbox" className="mt-1" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
              <span>I can share this pottery photo with Google Gemini. It contains no people or private information. Free-tier inputs may be used to improve Google products.</span>
            </label>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" loading={busy === 'generate'} disabled={!consent} onClick={generate}>Generate with Gemini</Button>
              <Button disabled={Boolean(busy)} onClick={() => { setError(''); setManual(true); }}>Enter manually</Button>
            </div>
          </>
        ) : (
          <form onSubmit={save} className="space-y-3">
            {version > item.draftVersion && <p role="status">Draft saved. Check the suggested details and correct any mistakes.</p>}
            <TextField name="name" label="Product name" defaultValue={listing?.name} required minLength={2} maxLength={120} />
            <TextField name="description" label="Description" defaultValue={listing?.description} required multiline minLength={10} maxLength={1000} />
            <SelectField name="category" label="Category" options={categories} defaultValue={listing?.category ?? 'Other'} required />
            <TextField name="material" label="Material" defaultValue={listing?.material} required minLength={2} maxLength={100} />
            <TextField name="tags" label="Tags (comma separated)" defaultValue={listing?.tags.join(', ')} />
            <Button type="submit" variant="primary" loading={busy === 'save'}>Save draft</Button>
          </form>
        )}
      </div>
    </Modal>
  );
}
