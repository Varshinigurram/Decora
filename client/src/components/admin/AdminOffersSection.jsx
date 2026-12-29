import React, { useState, useRef, useEffect } from 'react';
import {
  Plus,
  Pencil,
  Eye,
  Play,
  Pause,
  Archive,
  X,
  Tag,
  Calendar,
  AlertCircle,
  Sparkles,
  UploadCloud,
  Image as ImageIcon,
  Trash2,
} from 'lucide-react';
import Button from '../common/Button';
import offerService, { resolveOfferBannerSrc, FALLBACK_OFFER_BANNER } from '../../services/offerService';
import { formatINR } from '../../utils/formatters';

const MAX_BANNER_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const OFFER_TYPE_LABELS = {
  seasonal: 'Seasonal',
  festive: 'Festive',
  clearance: 'Clearance',
  special_promotion: 'Special Promotion',
};

const CATEGORIES = ['Seating', 'Tables', 'Beds', 'Storage', 'Lighting', 'Decor'];

const CURATED_BANNERS = [
  { label: 'Architectural Living Hero', value: '/assets/branding/hero-architectural.svg' },
  { label: 'Living Room Collection', value: '/assets/categories/cat-living.svg' },
  { label: 'Dining Room Collection', value: '/assets/categories/cat-dining.svg' },
  { label: 'Bedroom Sanctuary', value: '/assets/categories/cat-bedroom.svg' },
  { label: 'Home Office Studio', value: '/assets/categories/cat-office.svg' },
];

const STATUS_BADGES = {
  Active: 'bg-emerald-100 text-emerald-800',
  Scheduled: 'bg-sky-100 text-sky-800',
  Draft: 'bg-sand/40 text-charcoal-muted',
  Paused: 'bg-amber-100 text-amber-800',
  Expired: 'bg-rose-100 text-rose-800',
  Archived: 'bg-stone-200 text-stone-700',
};

function toDateInputValue(dateVal) {
  if (!dateVal) return '';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function formatDateDisplay(dateVal) {
  if (!dateVal) return '—';
  return new Date(dateVal).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function AdminOffersSection({
  offers = [],
  products = [],
  onOffersChanged,
  onFeedback,
}) {
  const [statusFilter, setStatusFilter] = useState('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState(null);
  const [previewOffer, setPreviewOffer] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const bannerInputRef = useRef(null);
  const [selectedBannerFile, setSelectedBannerFile] = useState(null);
  const [bannerPreviewUrl, setBannerPreviewUrl] = useState('');
  const [bannerFileError, setBannerFileError] = useState('');
  const [removeExistingImage, setRemoveExistingImage] = useState(false);

  useEffect(() => {
    return () => {
      if (bannerPreviewUrl && bannerPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(bannerPreviewUrl);
      }
    };
  }, [bannerPreviewUrl]);

  const clearBannerSelection = () => {
    if (bannerPreviewUrl && bannerPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(bannerPreviewUrl);
    }
    setSelectedBannerFile(null);
    setBannerPreviewUrl('');
    setBannerFileError('');
    if (bannerInputRef.current) {
      bannerInputRef.current.value = '';
    }
  };

  const handleBannerFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.includes('.')
      ? file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
      : '';
    const mime = (file.type || '').toLowerCase();

    if (!ALLOWED_MIME_TYPES.has(mime) && !ALLOWED_EXTENSIONS.has(ext)) {
      clearBannerSelection();
      setBannerFileError('Unsupported format. Please upload a JPG, JPEG, PNG, or WEBP image.');
      return;
    }
    if (file.size === 0) {
      clearBannerSelection();
      setBannerFileError('The selected image file is empty.');
      return;
    }
    if (file.size > MAX_BANNER_BYTES) {
      clearBannerSelection();
      setBannerFileError('Image size exceeds the 5 MB limit. Please select a smaller banner.');
      return;
    }

    if (bannerPreviewUrl && bannerPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(bannerPreviewUrl);
    }
    setBannerFileError('');
    setRemoveExistingImage(false);
    setSelectedBannerFile(file);
    setBannerPreviewUrl(URL.createObjectURL(file));
  };

  const handleRemoveBannerImage = () => {
    clearBannerSelection();
    setRemoveExistingImage(true);
  };

  const [form, setForm] = useState({
    title: '',
    description: '',
    bannerImage: '/assets/branding/hero-architectural.svg',
    offerType: 'seasonal',
    discountType: 'percentage',
    discountValue: '10',
    applicableScope: 'all',
    categories: [],
    productIds: [],
    startDate: toDateInputValue(new Date()),
    endDate: toDateInputValue(new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)),
  });

  const openCreateModal = () => {
    setEditingOffer(null);
    setFormError('');
    clearBannerSelection();
    setRemoveExistingImage(false);
    setForm({
      title: '',
      description: '',
      bannerImage: '/assets/branding/hero-architectural.svg',
      offerType: 'seasonal',
      discountType: 'percentage',
      discountValue: '10',
      applicableScope: 'all',
      categories: [],
      productIds: [],
      startDate: toDateInputValue(new Date()),
      endDate: toDateInputValue(new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)),
    });
    setIsModalOpen(true);
  };

  const openEditModal = (offer) => {
    setEditingOffer(offer);
    setFormError('');
    clearBannerSelection();
    setRemoveExistingImage(false);
    setForm({
      title: offer.title || '',
      description: offer.description || '',
      bannerImage: offer.image?.hasImage
        ? '/assets/branding/hero-architectural.svg'
        : offer.bannerImage || '/assets/branding/hero-architectural.svg',
      offerType: offer.offerType || 'seasonal',
      discountType: offer.discountType || 'percentage',
      discountValue: String(offer.discountValue ?? 10),
      applicableScope: offer.applicableScope || 'all',
      categories: Array.isArray(offer.categories) ? offer.categories : [],
      productIds: Array.isArray(offer.productIds) ? offer.productIds : [],
      startDate: toDateInputValue(offer.startDate),
      endDate: toDateInputValue(offer.endDate),
    });
    setIsModalOpen(true);
  };

  const toggleSelection = (field, value) => {
    setForm((prev) => {
      const current = prev[field] || [];
      const next = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      return { ...prev, [field]: next };
    });
  };

  const handleSaveOffer = async (targetPublicationStatus) => {
    setFormError('');

    if (!form.title.trim() || form.title.trim().length < 3) {
      setFormError('Offer title must be at least 3 characters.');
      return;
    }
    if (!form.description.trim() || form.description.trim().length < 10) {
      setFormError('Description must be at least 10 characters.');
      return;
    }
    const val = Number(form.discountValue);
    if (!Number.isFinite(val) || val <= 0) {
      setFormError('Discount value must be greater than 0.');
      return;
    }
    if (form.discountType === 'percentage' && val > 100) {
      setFormError('Percentage discount cannot exceed 100%.');
      return;
    }
    if (!form.startDate || !form.endDate) {
      setFormError('Start date and end date are required.');
      return;
    }
    const startIso = new Date(`${form.startDate}T00:00:00.000Z`).toISOString();
    const endIso = new Date(`${form.endDate}T23:59:59.999Z`).toISOString();
    if (new Date(endIso) <= new Date(startIso)) {
      setFormError('End date must be later than start date.');
      return;
    }
    if (form.applicableScope === 'categories' && form.categories.length === 0) {
      setFormError('Select at least one eligible category.');
      return;
    }
    if (form.applicableScope === 'products' && form.productIds.length === 0) {
      setFormError('Select at least one eligible product.');
      return;
    }

    if (bannerFileError) {
      setFormError(bannerFileError);
      return;
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      bannerImage: form.bannerImage,
      offerType: form.offerType,
      discountType: form.discountType,
      discountValue: Math.round(val),
      applicableScope: form.applicableScope,
      categories: form.applicableScope === 'categories' ? form.categories : [],
      productIds: form.applicableScope === 'products' ? form.productIds : [],
      startDate: startIso,
      endDate: endIso,
      publicationStatus: targetPublicationStatus,
      ...(removeExistingImage && !selectedBannerFile ? { removeImage: true } : {}),
    };

    try {
      setIsSubmitting(true);
      if (editingOffer) {
        await offerService.updateOffer(
          editingOffer.offerId || editingOffer.id,
          payload,
          selectedBannerFile
        );
        onFeedback?.({ type: 'success', text: `Offer "${payload.title}" updated.` });
      } else {
        await offerService.createOffer(payload, selectedBannerFile);
        onFeedback?.({
          type: 'success',
          text: `Offer "${payload.title}" ${targetPublicationStatus === 'published' ? 'published' : 'saved as draft'}.`,
        });
      }
      clearBannerSelection();
      setIsModalOpen(false);
      await onOffersChanged?.();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Unable to save promotional offer.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStatusTransition = async (offer, nextStatus) => {
    try {
      setIsSubmitting(true);
      await offerService.updateOfferStatus(offer.offerId || offer.id, nextStatus);
      onFeedback?.({ type: 'success', text: `Offer "${offer.title}" marked as ${nextStatus}.` });
      await onOffersChanged?.();
    } catch (err) {
      onFeedback?.({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update offer status.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredOffers = offers.filter((o) => {
    if (statusFilter === 'All') return true;
    return o.effectiveStatus === statusFilter;
  });

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs uppercase tracking-wider text-taupe font-semibold">Status:</span>
          {['All', 'Active', 'Scheduled', 'Draft', 'Paused', 'Expired', 'Archived'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1 text-xs rounded transition-colors ${
                statusFilter === st
                  ? 'bg-forest text-cream font-medium'
                  : 'bg-sand/30 text-charcoal hover:bg-sand/50'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create Offer</span>
        </Button>
      </div>

      {/* Offers Table */}
      <div className="card-architectural bg-white overflow-hidden shadow-subtle border border-sand/40">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-sand/20 border-b border-sand/40 text-taupe uppercase tracking-wider font-semibold">
              <tr>
                <th className="p-3">Offer</th>
                <th className="p-3">Discount</th>
                <th className="p-3">Scope</th>
                <th className="p-3">Validity Window</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand/30">
              {filteredOffers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="p-8 text-center text-charcoal-muted">
                    No promotional offers match the current filter.
                  </td>
                </tr>
              ) : (
                filteredOffers.map((offer) => (
                  <tr key={offer.offerId || offer.id} className="hover:bg-sand/5 transition-colors">
                    <td className="p-3 max-w-xs">
                      <div className="flex items-center gap-3">
                        <img
                          src={resolveOfferBannerSrc(offer)}
                          alt={offer.title}
                          onError={(e) => {
                            e.currentTarget.src = FALLBACK_OFFER_BANNER;
                          }}
                          className="w-16 h-9 object-cover rounded border border-sand/50 shrink-0 bg-ivory-subtle"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-charcoal truncate">{offer.title}</div>
                          <div className="text-[11px] text-taupe capitalize">
                            {OFFER_TYPE_LABELS[offer.offerType] || offer.offerType}
                            {offer.image?.hasImage ? ' • Uploaded Image' : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="p-3 font-mono font-semibold text-forest">
                      {offer.discountType === 'percentage'
                        ? `${offer.discountValue}% OFF`
                        : `${formatINR(offer.discountValue)} OFF`}
                    </td>
                    <td className="p-3 text-charcoal">
                      {offer.applicableScope === 'all'
                        ? 'All Products'
                        : offer.applicableScope === 'categories'
                        ? `Categories (${offer.categories?.join(', ')})`
                        : `${offer.productIds?.length || 0} Selected Product(s)`}
                    </td>
                    <td className="p-3 text-charcoal-muted">
                      <div className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-taupe" />
                        <span>
                          {formatDateDisplay(offer.startDate)} – {formatDateDisplay(offer.endDate)}
                        </span>
                      </div>
                    </td>
                    <td className="p-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                          STATUS_BADGES[offer.effectiveStatus] || 'bg-sand/40 text-charcoal'
                        }`}
                      >
                        {offer.effectiveStatus}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                        <button
                          type="button"
                          onClick={() => setPreviewOffer(offer)}
                          title="Preview Customer Banner"
                          className="px-2 py-1 rounded border border-sand bg-white text-charcoal hover:border-forest hover:text-forest inline-flex items-center gap-1 text-[11px]"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Preview</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(offer)}
                          disabled={isSubmitting}
                          className="px-2 py-1 rounded border border-sand bg-white text-charcoal hover:border-forest hover:text-forest inline-flex items-center gap-1 text-[11px]"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        {offer.publicationStatus !== 'published' && offer.publicationStatus !== 'archived' && (
                          <button
                            type="button"
                            onClick={() => handleStatusTransition(offer, 'published')}
                            disabled={isSubmitting}
                            className="px-2 py-1 rounded bg-emerald-100 text-emerald-800 hover:bg-emerald-200 inline-flex items-center gap-1 text-[11px] font-medium"
                          >
                            <Play className="w-3 h-3" />
                            <span>Publish</span>
                          </button>
                        )}
                        {offer.publicationStatus === 'published' && (
                          <button
                            type="button"
                            onClick={() => handleStatusTransition(offer, 'paused')}
                            disabled={isSubmitting}
                            className="px-2 py-1 rounded bg-amber-100 text-amber-800 hover:bg-amber-200 inline-flex items-center gap-1 text-[11px] font-medium"
                          >
                            <Pause className="w-3 h-3" />
                            <span>Pause</span>
                          </button>
                        )}
                        {offer.publicationStatus !== 'archived' && (
                          <button
                            type="button"
                            onClick={() => handleStatusTransition(offer, 'archived')}
                            disabled={isSubmitting}
                            className="px-2 py-1 rounded bg-stone-200 text-stone-700 hover:bg-stone-300 inline-flex items-center gap-1 text-[11px] font-medium"
                          >
                            <Archive className="w-3 h-3" />
                            <span>Archive</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Offer Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-charcoal/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="offer-modal-title"
        >
          <div className="bg-white border border-sand rounded-lg shadow-elevated max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between border-b border-sand/40 pb-3">
              <div>
                <span className="text-[11px] uppercase tracking-widest text-forest font-semibold flex items-center gap-1">
                  <Tag className="w-3.5 h-3.5" />
                  Promotional Campaign
                </span>
                <h2 id="offer-modal-title" className="text-xl font-serif font-semibold text-charcoal">
                  {editingOffer ? `Edit Offer: ${editingOffer.title}` : 'Create Seasonal or Festive Offer'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-taupe hover:text-charcoal rounded"
                aria-label="Close offer modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <div className="space-y-4 text-xs">
              <div>
                <label className="block uppercase tracking-wider text-taupe font-semibold mb-1">
                  Offer Title *
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. Autumn Solstice Living Collection"
                  className="w-full px-3 py-2 border border-sand rounded text-sm text-charcoal focus:outline-none focus:border-forest"
                />
              </div>

              <div>
                <label className="block uppercase tracking-wider text-taupe font-semibold mb-1">
                  Description *
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Describe the seasonal promotion and eligible pieces..."
                  className="w-full px-3 py-2 border border-sand rounded text-sm text-charcoal focus:outline-none focus:border-forest"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block uppercase tracking-wider text-taupe font-semibold mb-1">
                    Offer Type
                  </label>
                  <select
                    value={form.offerType}
                    onChange={(e) => setForm((p) => ({ ...p, offerType: e.target.value }))}
                    className="w-full px-3 py-2 border border-sand rounded text-sm text-charcoal bg-white focus:outline-none focus:border-forest"
                  >
                    <option value="seasonal">Seasonal</option>
                    <option value="festive">Festive</option>
                    <option value="clearance">Clearance</option>
                    <option value="special_promotion">Special Promotion</option>
                  </select>
                </div>

                <div>
                  <label className="block uppercase tracking-wider text-taupe font-semibold mb-1">
                    Default Fallback Asset
                  </label>
                  <select
                    value={form.bannerImage}
                    onChange={(e) => setForm((p) => ({ ...p, bannerImage: e.target.value }))}
                    disabled={Boolean(selectedBannerFile || (editingOffer?.image?.hasImage && !removeExistingImage))}
                    className="w-full px-3 py-2 border border-sand rounded text-sm text-charcoal bg-white focus:outline-none focus:border-forest disabled:opacity-60"
                  >
                    {CURATED_BANNERS.map((b) => (
                      <option key={b.value} value={b.value}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Promotional Banner Image Upload & Preview */}
              <div className="p-4 bg-ivory-subtle/60 border border-sand/60 rounded space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <label
                    htmlFor="offer-banner-upload"
                    className="block uppercase tracking-wider text-taupe font-semibold"
                  >
                    Promotional Banner Image <span className="lowercase font-normal text-charcoal-muted">(optional)</span>
                  </label>
                  <span className="text-[11px] text-taupe">
                    Recommended: 16:9 banner (1600 &times; 900 px) &bull; Max 5 MB
                  </span>
                </div>

                <input
                  ref={bannerInputRef}
                  id="offer-banner-upload"
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                  onChange={handleBannerFileChange}
                  className="sr-only"
                />

                {(() => {
                  const hasExistingUploaded = Boolean(editingOffer?.image?.hasImage && !removeExistingImage);
                  const activePreview = bannerPreviewUrl || (hasExistingUploaded ? resolveOfferBannerSrc(editingOffer) : '');

                  if (!activePreview) {
                    return (
                      <label
                        htmlFor="offer-banner-upload"
                        className="flex flex-col items-center justify-center gap-2 border border-dashed border-sand hover:border-forest bg-white rounded p-5 cursor-pointer transition-colors text-center"
                      >
                        <UploadCloud className="w-5 h-5 text-forest" />
                        <span className="text-xs font-medium text-charcoal">
                          Select a promotional banner image from your computer
                        </span>
                        <span className="text-[11px] text-taupe">
                          JPG, JPEG, PNG, or WEBP &bull; Recommended 1600 &times; 900 px
                        </span>
                      </label>
                    );
                  }

                  return (
                    <div className="space-y-2.5">
                      <div className="aspect-video w-full bg-white border border-sand/50 rounded overflow-hidden">
                        <img
                          src={activePreview}
                          alt="Promotional banner preview"
                          onError={(e) => {
                            e.currentTarget.src = FALLBACK_OFFER_BANNER;
                          }}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-charcoal-muted truncate max-w-xs">
                          <ImageIcon className="w-3.5 h-3.5 text-forest shrink-0" />
                          <span className="truncate">
                            {selectedBannerFile
                              ? `${selectedBannerFile.name} (${Math.max(1, Math.round(selectedBannerFile.size / 1024))} KB)`
                              : editingOffer?.image?.originalName || 'Uploaded promotional banner'}
                          </span>
                        </span>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => bannerInputRef.current?.click()}
                            className="text-forest hover:underline font-medium"
                          >
                            Replace Image
                          </button>
                          <button
                            type="button"
                            onClick={handleRemoveBannerImage}
                            className="text-rose-600 hover:text-rose-800 inline-flex items-center gap-1 font-medium"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove Image</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {bannerFileError && (
                  <p role="alert" className="text-xs text-rose-600 flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{bannerFileError}</span>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block uppercase tracking-wider text-taupe font-semibold mb-1">
                    Discount Type
                  </label>
                  <select
                    value={form.discountType}
                    onChange={(e) => setForm((p) => ({ ...p, discountType: e.target.value }))}
                    className="w-full px-3 py-2 border border-sand rounded text-sm text-charcoal bg-white focus:outline-none focus:border-forest"
                  >
                    <option value="percentage">Percentage (% off Base Price)</option>
                    <option value="fixed">Fixed Amount (₹ off Base Price)</option>
                  </select>
                </div>

                <div>
                  <label className="block uppercase tracking-wider text-taupe font-semibold mb-1">
                    Discount Value ({form.discountType === 'percentage' ? '%' : 'INR ₹'}) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={form.discountType === 'percentage' ? '100' : undefined}
                    value={form.discountValue}
                    onChange={(e) => setForm((p) => ({ ...p, discountValue: e.target.value }))}
                    className="w-full px-3 py-2 border border-sand rounded text-sm text-charcoal focus:outline-none focus:border-forest"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block uppercase tracking-wider text-taupe font-semibold mb-1">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                    className="w-full px-3 py-2 border border-sand rounded text-sm text-charcoal focus:outline-none focus:border-forest"
                  />
                </div>
                <div>
                  <label className="block uppercase tracking-wider text-taupe font-semibold mb-1">
                    End Date *
                  </label>
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))}
                    className="w-full px-3 py-2 border border-sand rounded text-sm text-charcoal focus:outline-none focus:border-forest"
                  />
                </div>
              </div>

              <div>
                <label className="block uppercase tracking-wider text-taupe font-semibold mb-1">
                  Applicable Scope
                </label>
                <select
                  value={form.applicableScope}
                  onChange={(e) => setForm((p) => ({ ...p, applicableScope: e.target.value }))}
                  className="w-full px-3 py-2 border border-sand rounded text-sm text-charcoal bg-white focus:outline-none focus:border-forest"
                >
                  <option value="all">All Catalog Products</option>
                  <option value="categories">Selected Categories</option>
                  <option value="products">Selected Products</option>
                </select>
              </div>

              {form.applicableScope === 'categories' && (
                <div className="p-3 bg-ivory-subtle border border-sand/40 rounded space-y-2">
                  <span className="font-semibold text-charcoal block">Select Eligible Categories</span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {CATEGORIES.map((cat) => (
                      <label key={cat} className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.categories.includes(cat)}
                          onChange={() => toggleSelection('categories', cat)}
                          className="accent-forest"
                        />
                        <span>{cat}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {form.applicableScope === 'products' && (
                <div className="p-3 bg-ivory-subtle border border-sand/40 rounded space-y-2 max-h-48 overflow-y-auto">
                  <span className="font-semibold text-charcoal block">Select Eligible Products</span>
                  <div className="space-y-1.5">
                    {products.map((prod) => {
                      const pid = prod.productId || prod.id;
                      return (
                        <label
                          key={pid}
                          className="flex items-center justify-between gap-2 cursor-pointer py-1 border-b border-sand/20 last:border-0"
                        >
                          <span className="inline-flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={form.productIds.includes(pid)}
                              onChange={() => toggleSelection('productIds', pid)}
                              className="accent-forest"
                            />
                            <span className="font-medium text-charcoal">{prod.name}</span>
                          </span>
                          <span className="font-mono text-taupe">{formatINR(prod.basePrice)}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-4 border-t border-sand/40">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsModalOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => handleSaveOffer('draft')}
                disabled={isSubmitting}
              >
                Save as Draft
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => handleSaveOffer('published')}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Saving...' : 'Publish Offer'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Customer Banner Preview Modal */}
      {previewOffer && (
        <div
          className="fixed inset-0 z-50 bg-charcoal/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewOffer(null)}
        >
          <div
            className="bg-ivory border border-sand rounded-lg shadow-elevated max-w-3xl w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-3 bg-white border-b border-sand/40">
              <span className="text-xs uppercase tracking-widest text-forest font-semibold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Customer Offer Preview
              </span>
              <button
                type="button"
                onClick={() => setPreviewOffer(null)}
                className="p-1 text-taupe hover:text-charcoal rounded"
                aria-label="Close offer preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="bg-white border border-sand/50 rounded overflow-hidden grid grid-cols-1 md:grid-cols-12 shadow-subtle">
                <div className="md:col-span-5 aspect-[4/3] md:aspect-auto bg-ivory-subtle overflow-hidden">
                  <img
                    src={resolveOfferBannerSrc(previewOffer)}
                    alt={previewOffer.title}
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_OFFER_BANNER;
                    }}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="md:col-span-7 p-6 space-y-3 flex flex-col justify-center">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded bg-forest text-ivory text-[10px] font-semibold uppercase tracking-wider">
                      {OFFER_TYPE_LABELS[previewOffer.offerType] || 'Seasonal'}
                    </span>
                    <span className="text-xs font-mono font-semibold text-forest">
                      {previewOffer.discountType === 'percentage'
                        ? `${previewOffer.discountValue}% Off Base Price`
                        : `${formatINR(previewOffer.discountValue)} Off Base Price`}
                    </span>
                  </div>
                  <h3 className="font-serif text-2xl font-semibold text-charcoal">
                    {previewOffer.title}
                  </h3>
                  <p className="text-xs text-charcoal-muted leading-relaxed">
                    {previewOffer.description}
                  </p>
                  <p className="text-[11px] text-taupe">
                    Valid {formatDateDisplay(previewOffer.startDate)} – {formatDateDisplay(previewOffer.endDate)}
                  </p>
                </div>
              </div>
              <div className="flex justify-end">
                <Button type="button" variant="secondary" size="sm" onClick={() => setPreviewOffer(null)}>
                  Close Preview
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
