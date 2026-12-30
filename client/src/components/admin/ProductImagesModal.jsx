import React, { useState, useRef, useEffect } from 'react';
import { UploadCloud, Star, Trash2, AlertCircle, RefreshCw, Image as ImageIcon } from 'lucide-react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import api from '../../services/api';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

export default function ProductImagesModal({
  isOpen,
  onClose,
  product,
  onProductUpdated,
}) {
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [setAsPrimary, setSetAsPrimary] = useState(false);
  const [fileError, setFileError] = useState('');
  const [actionError, setActionError] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    if (isOpen) {
      setSelectedFile(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl('');
      setSetAsPrimary(false);
      setFileError('');
      setActionError('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [isOpen, product?.id, product?.productId]);

  if (!product) return null;

  const productId = product.id || product.productId;
  const galleryList = [];
  if (product.image) galleryList.push(product.image);
  for (const img of product.gallery || []) {
    if (img && !galleryList.includes(img)) {
      galleryList.push(img);
    }
  }

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    setFileError('');
    setActionError('');

    if (!file) return;

    const ext = file.name ? `.${file.name.split('.').pop()?.toLowerCase()}` : '';
    const isMimeValid = file.type && ALLOWED_MIME_TYPES.has(file.type.toLowerCase());
    const isExtValid = ALLOWED_EXTENSIONS.has(ext);

    if (!isMimeValid && !isExtValid) {
      setFileError('Unsupported file type. Please choose a JPG, JPEG, PNG, or WEBP image.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setFileError('Image exceeds the 5 MB size limit.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleUpload = async () => {
    if (!selectedFile || isBusy) return;
    setIsBusy(true);
    setActionError('');
    try {
      const formData = new FormData();
      formData.append('image', selectedFile);
      formData.append('setAsPrimary', String(setAsPrimary));

      const res = await api.post(`/admin/products/${productId}/images`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data?.success && res.data?.data) {
        onProductUpdated(res.data.data, 'Product image uploaded successfully.');
        setSelectedFile(null);
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl('');
        setSetAsPrimary(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    } catch (err) {
      setActionError(err.response?.data?.message || 'Unable to upload product image.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleSetPrimary = async (imageUrl) => {
    if (isBusy) return;
    setIsBusy(true);
    setActionError('');
    try {
      const res = await api.patch(`/admin/products/${productId}/images/primary`, { imageUrl });
      if (res.data?.success && res.data?.data) {
        onProductUpdated(res.data.data, 'Primary product image updated.');
      }
    } catch (err) {
      setActionError(err.response?.data?.message || 'Unable to set primary image.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleRemoveImage = async (imageUrl) => {
    if (isBusy) return;
    setIsBusy(true);
    setActionError('');
    try {
      const res = await api.delete(`/admin/products/${productId}/images`, {
        data: { imageUrl },
      });
      if (res.data?.success && res.data?.data) {
        onProductUpdated(res.data.data, 'Product image removed.');
      }
    } catch (err) {
      setActionError(err.response?.data?.message || 'Unable to remove image.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      subtitle="Product Image Management"
      title={product.name}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-6">
        {actionError && (
          <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Current Gallery Grid */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs uppercase tracking-wider font-semibold text-charcoal">
              Current Gallery ({galleryList.length})
            </h4>
            <span className="text-[11px] text-taupe">
              Primary image appears in catalog cards &amp; first on detail pages
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {galleryList.map((imgUrl, idx) => {
              const isPrimary = imgUrl === product.image;
              return (
                <div
                  key={`${imgUrl}-${idx}`}
                  className={`border rounded overflow-hidden bg-ivory-subtle flex flex-col ${
                    isPrimary ? 'border-forest ring-1 ring-forest' : 'border-sand/60'
                  }`}
                >
                  <div className="relative aspect-[4/3] bg-white overflow-hidden">
                    <img
                      src={imgUrl}
                      alt={`${product.name} ${idx + 1}`}
                      onError={(e) => {
                        e.currentTarget.src = product.fallback || '/assets/placeholders/placeholder-product.svg';
                      }}
                      className="w-full h-full object-cover object-center"
                    />
                    {isPrimary && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 bg-forest text-ivory text-[10px] font-semibold uppercase tracking-wider rounded">
                        Primary
                      </span>
                    )}
                  </div>
                  <div className="p-2 flex items-center justify-between gap-1 bg-white border-t border-sand/30">
                    {!isPrimary ? (
                      <button
                        type="button"
                        onClick={() => handleSetPrimary(imgUrl)}
                        disabled={isBusy}
                        className="text-[11px] font-medium text-forest hover:underline inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        <Star className="w-3 h-3" />
                        <span>Set Primary</span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-taupe font-medium">Active Cover</span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(imgUrl)}
                      disabled={isBusy || galleryList.length <= 1}
                      title={galleryList.length <= 1 ? 'At least one image is required' : 'Remove image'}
                      className="p-1 text-charcoal-muted hover:text-rose-700 disabled:opacity-30 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Upload New Image */}
        <div className="pt-4 border-t border-sand/40 space-y-3">
          <h4 className="text-xs uppercase tracking-wider font-semibold text-charcoal flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5 text-forest" />
            <span>Add Gallery Image</span>
          </h4>

          <div className="p-4 border border-dashed border-sand rounded bg-ivory-subtle/60 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-charcoal-muted">
                <p className="font-medium text-charcoal">Upload JPG, JPEG, PNG, or WEBP (max 5 MB)</p>
                <p className="text-[11px] text-taupe">Saved to persistent server storage without overwriting existing assets.</p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={handleFileSelect}
                className="text-xs text-charcoal file:mr-3 file:py-1.5 file:px-3 file:rounded file:border file:border-sand file:bg-white file:text-xs file:font-medium file:text-charcoal hover:file:border-forest cursor-pointer"
              />
            </div>

            {fileError && (
              <p className="text-xs text-red-700 font-medium">{fileError}</p>
            )}

            {previewUrl && (
              <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center gap-4 border-t border-sand/40">
                <img
                  src={previewUrl}
                  alt="Upload preview"
                  className="w-28 h-20 object-cover rounded border border-sand/60 bg-white"
                />
                <div className="flex-1 space-y-2">
                  <p className="text-xs font-medium text-charcoal truncate">{selectedFile?.name}</p>
                  <label className="inline-flex items-center gap-2 text-xs text-charcoal cursor-pointer">
                    <input
                      type="checkbox"
                      checked={setAsPrimary}
                      onChange={(e) => setSetAsPrimary(e.target.checked)}
                      className="rounded border-sand text-forest focus:ring-forest"
                    />
                    <span>Set as primary product image</span>
                  </label>
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={handleUpload}
                  disabled={isBusy}
                  className="inline-flex items-center gap-1.5 shrink-0"
                >
                  {isBusy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
                  <span>{isBusy ? 'Uploading...' : 'Upload Image'}</span>
                </Button>
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-sand/40">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </Modal>
  );
}
