import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { UploadCloud, X, CheckCircle, AlertCircle, Image as ImageIcon, RefreshCw, Clock } from 'lucide-react';
import Button from '../components/common/Button';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';

const GUEST_CONSULTATIONS_KEY = 'decora_guest_consultations';

const STATUS_BADGE_CLASSES = {
  New: 'bg-amber-100 text-amber-800',
  'Under Review': 'bg-indigo-100 text-indigo-800',
  Accepted: 'bg-emerald-100 text-emerald-800',
  Declined: 'bg-rose-100 text-rose-800',
  Contacted: 'bg-sky-100 text-sky-800',
  Completed: 'bg-forest/15 text-forest',
};

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ConsultationPage() {
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const fileInputRef = useRef(null);

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    roomType: 'Living Room',
    preferredStyle: 'Warm Editorial',
    budgetRange: '₹50,000 - ₹1,50,000',
    message: '',
  });

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [fileError, setFileError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState(null);
  const [previousConsultations, setPreviousConsultations] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  const loadPreviousConsultations = useCallback(async () => {
    if (isAuthenticated) {
      try {
        setIsLoadingHistory(true);
        const res = await api.get('/consultations/my-consultations');
        if (res.data?.success) {
          setPreviousConsultations(res.data.data?.consultations || []);
        }
      } catch (err) {
        console.warn('Unable to load previous consultations:', err);
      } finally {
        setIsLoadingHistory(false);
      }
    } else {
      try {
        const raw = localStorage.getItem(GUEST_CONSULTATIONS_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        setPreviousConsultations(Array.isArray(parsed) ? parsed : []);
      } catch {
        setPreviousConsultations([]);
      }
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadPreviousConsultations();
  }, [loadPreviousConsultations]);

  // Pre-fill authenticated user details if empty
  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        fullName: prev.fullName || user.fullName || '',
        email: prev.email || user.email || '',
      }));
    }
  }, [user]);

  // Clean up object URL on change or unmount
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (submitError) setSubmitError('');
  };

  const clearSelectedFile = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl('');
    setFileError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.includes('.')
      ? file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
      : '';
    const mime = (file.type || '').toLowerCase();

    if (!ALLOWED_MIME_TYPES.has(mime) && !ALLOWED_EXTENSIONS.has(ext)) {
      clearSelectedFile();
      setFileError('Unsupported file format. Please choose a JPG, JPEG, PNG, or WEBP image.');
      return;
    }

    if (file.size === 0) {
      clearSelectedFile();
      setFileError('The selected image file is empty. Please choose another image.');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      clearSelectedFile();
      setFileError('Image size exceeds the 5 MB limit. Please upload a smaller image.');
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setFileError('');
    setSubmitError('');
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.fullName.trim() || formData.fullName.trim().length < 2) {
      errors.fullName = 'Full name must be at least 2 characters.';
    }
    if (!formData.email.trim() || !EMAIL_REGEX.test(formData.email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }
    if (formData.message.length > 1500) {
      errors.message = 'Notes cannot exceed 1500 characters.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0 && !fileError;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!validateForm()) {
      showToast({ type: 'error', message: 'Please fix the highlighted fields before submitting.' });
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');

    try {
      const payload = new FormData();
      payload.append('fullName', formData.fullName.trim());
      payload.append('email', formData.email.trim().toLowerCase());
      payload.append('phone', formData.phone.trim());
      payload.append('roomType', formData.roomType);
      payload.append('preferredStyle', formData.preferredStyle);
      payload.append('budgetRange', formData.budgetRange);
      payload.append('message', formData.message.trim());

      if (selectedFile) {
        payload.append('image', selectedFile);
      }

      const res = await api.post('/consultations', payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data?.success && res.data?.data) {
        const created = res.data.data;
        setSubmittedRecord(created);
        setPreviousConsultations((prev) => [created, ...prev.filter((c) => c.id !== created.id)]);
        showToast({ type: 'success', message: 'Consultation request submitted successfully!' });
        if (!isAuthenticated) {
          try {
            const raw = localStorage.getItem(GUEST_CONSULTATIONS_KEY);
            const existing = raw ? JSON.parse(raw) : [];
            const next = [created, ...(Array.isArray(existing) ? existing.filter((c) => c.id !== created.id) : [])].slice(0, 20);
            localStorage.setItem(GUEST_CONSULTATIONS_KEY, JSON.stringify(next));
          } catch {
            // Ignore storage errors
          }
        }
        setFormData((prev) => ({
          ...prev,
          phone: '',
          message: '',
        }));
        clearSelectedFile();
      } else {
        const msg = 'Unable to submit consultation request. Please try again.';
        setSubmitError(msg);
        showToast({ type: 'error', message: msg });
      }
    } catch (err) {
      const message = !err.response
        ? 'Unable to reach the server. Please check your connection and try again.'
        : err.response?.data?.message || 'Unable to submit consultation request. Please review your details.';
      setSubmitError(message);
      showToast({ type: 'error', message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetSuccess = () => {
    setSubmittedRecord(null);
    setFormData((prev) => ({
      ...prev,
      phone: '',
      message: '',
    }));
    clearSelectedFile();
  };

  const renderPreviousConsultations = () => (
    <section className="space-y-4 pt-4">
      <div className="flex items-center justify-between border-b border-sand/40 pb-3">
        <div>
          <span className="text-[11px] uppercase tracking-widest text-forest font-semibold">
            Consultation History
          </span>
          <h2 className="text-xl font-serif font-semibold text-charcoal">
            My Previous Consultations
          </h2>
        </div>
        {isAuthenticated && (
          <button
            type="button"
            onClick={loadPreviousConsultations}
            disabled={isLoadingHistory}
            className="text-xs text-taupe hover:text-forest inline-flex items-center gap-1 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingHistory ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        )}
      </div>

      {isLoadingHistory && previousConsultations.length === 0 ? (
        <div className="bg-white border border-sand/40 rounded p-6 text-center text-xs text-taupe">
          Loading your consultation history...
        </div>
      ) : previousConsultations.length === 0 ? (
        <div className="bg-white border border-sand/40 rounded p-6 text-center text-xs text-charcoal-muted">
          You have not submitted any consultation requests yet. Use the form {submittedRecord ? 'above' : 'here'} to request your first architectural review.
        </div>
      ) : (
        <div className="space-y-3">
          {previousConsultations.map((item) => (
            <div
              key={item.id || item.referenceCode}
              className="bg-white border border-sand/40 rounded p-4 sm:p-5 shadow-subtle space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs font-semibold text-charcoal">
                    {item.referenceCode}
                  </span>
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                      STATUS_BADGE_CLASSES[item.status] || 'bg-sand/40 text-charcoal'
                    }`}
                  >
                    {item.status || 'New'}
                  </span>
                </div>
                {item.createdAt && (
                  <span className="text-[11px] text-taupe inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(item.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-charcoal-muted">
                <div>
                  <span className="text-taupe">Room: </span>
                  <span className="font-medium text-charcoal">{item.roomType}</span>
                </div>
                <div>
                  <span className="text-taupe">Style: </span>
                  <span className="font-medium text-charcoal">{item.preferredStyle}</span>
                </div>
                <div>
                  <span className="text-taupe">Budget: </span>
                  <span className="font-medium text-charcoal">{item.budgetRange}</span>
                </div>
              </div>

              {item.message && (
                <p className="text-xs text-charcoal-muted bg-ivory-subtle/60 border border-sand/30 rounded p-2.5">
                  {item.message}
                </p>
              )}

              {item.image?.hasImage && (
                <div className="text-[11px] text-forest inline-flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Room image attached ({item.image.originalName})</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );

  if (submittedRecord) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-10">
        <div className="bg-white border border-sand/50 rounded p-8 sm:p-10 text-center space-y-5 shadow-subtle max-w-2xl mx-auto">
          <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 text-forest flex items-center justify-center mx-auto">
            <CheckCircle className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <span className="text-xs uppercase tracking-widest text-forest font-semibold">
              Inquiry Confirmed
            </span>
            <h1 className="text-2xl sm:text-3xl font-serif font-semibold text-charcoal">
              Consultation Request Received
            </h1>
            <p className="text-sm text-charcoal-muted max-w-md mx-auto">
              Thank you, {submittedRecord.fullName}. Our architectural team has logged your request under reference{' '}
              <span className="font-mono font-semibold text-charcoal">{submittedRecord.referenceCode}</span>.
            </p>
          </div>

          <div className="bg-ivory-subtle border border-sand/40 rounded p-4 text-left text-xs space-y-1.5 max-w-md mx-auto">
            <div className="flex justify-between">
              <span className="text-taupe">Room Type</span>
              <span className="font-medium text-charcoal">{submittedRecord.roomType}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-taupe">Preferred Style</span>
              <span className="font-medium text-charcoal">{submittedRecord.preferredStyle}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-taupe">Budget Range</span>
              <span className="font-medium text-charcoal">{submittedRecord.budgetRange}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-taupe">Room Image</span>
              <span className="font-medium text-charcoal">
                {submittedRecord.image?.hasImage
                  ? `Attached (${submittedRecord.image.originalName})`
                  : 'None provided'}
              </span>
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button variant="primary" size="md" onClick={handleResetSuccess}>
              Submit Another Inquiry
            </Button>
            <Link to="/catalog">
              <Button variant="secondary" size="md">
                Explore Catalog
              </Button>
            </Link>
          </div>
        </div>

        {renderPreviousConsultations()}
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="text-center space-y-3">
        <span className="text-xs uppercase tracking-widest text-taupe font-medium">
          Interior Architecture Advisory
        </span>
        <h1 className="text-3xl sm:text-4xl font-serif font-semibold text-charcoal">
          Request a Design Consultation
        </h1>
        <p className="text-sm text-charcoal-muted max-w-lg mx-auto">
          Collaborate with our interior architects on spatial layout, bespoke finishes, and curated furniture suites. Open to both guests and registered members.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white border border-sand/40 rounded p-6 sm:p-10 space-y-6 shadow-subtle"
      >
        {submitError && (
          <div
            role="alert"
            className="p-3.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="consult-fullName" className="block text-xs uppercase tracking-wider text-taupe mb-1">
              Full Name *
            </label>
            <input
              id="consult-fullName"
              name="fullName"
              type="text"
              required
              value={formData.fullName}
              onChange={handleFieldChange}
              placeholder="e.g. Varsha Sharma"
              className={`w-full px-3.5 py-2.5 border rounded bg-white text-sm text-charcoal focus:outline-none focus:border-forest ${
                fieldErrors.fullName ? 'border-rose-400' : 'border-sand'
              }`}
            />
            {fieldErrors.fullName && (
              <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.fullName}</p>
            )}
          </div>

          <div>
            <label htmlFor="consult-email" className="block text-xs uppercase tracking-wider text-taupe mb-1">
              Email Address *
            </label>
            <input
              id="consult-email"
              name="email"
              type="email"
              required
              value={formData.email}
              onChange={handleFieldChange}
              placeholder="e.g. varsha@example.com"
              className={`w-full px-3.5 py-2.5 border rounded bg-white text-sm text-charcoal focus:outline-none focus:border-forest ${
                fieldErrors.email ? 'border-rose-400' : 'border-sand'
              }`}
            />
            {fieldErrors.email && (
              <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.email}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="consult-phone" className="block text-xs uppercase tracking-wider text-taupe mb-1">
              Phone Number (Optional)
            </label>
            <input
              id="consult-phone"
              name="phone"
              type="tel"
              value={formData.phone}
              onChange={handleFieldChange}
              placeholder="e.g. +91 98765 43210"
              className="w-full px-3.5 py-2.5 border border-sand rounded bg-white text-sm text-charcoal focus:outline-none focus:border-forest"
            />
          </div>

          <div>
            <label htmlFor="consult-roomType" className="block text-xs uppercase tracking-wider text-taupe mb-1">
              Room Type
            </label>
            <select
              id="consult-roomType"
              name="roomType"
              value={formData.roomType}
              onChange={handleFieldChange}
              className="w-full px-3.5 py-2.5 border border-sand rounded bg-white text-sm text-charcoal focus:outline-none focus:border-forest"
            >
              <option value="Living Room">Living Room</option>
              <option value="Bedroom">Bedroom</option>
              <option value="Dining Room">Dining Room</option>
              <option value="Home Office">Home Office</option>
              <option value="Entire Home">Entire Home</option>
              <option value="Other">Other</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="consult-style" className="block text-xs uppercase tracking-wider text-taupe mb-1">
              Preferred Aesthetic
            </label>
            <select
              id="consult-style"
              name="preferredStyle"
              value={formData.preferredStyle}
              onChange={handleFieldChange}
              className="w-full px-3.5 py-2.5 border border-sand rounded bg-white text-sm text-charcoal focus:outline-none focus:border-forest"
            >
              <option value="Warm Editorial">Warm Editorial</option>
              <option value="Japandi">Japandi</option>
              <option value="Nordic Minimalist">Nordic Minimalist</option>
              <option value="Modern Architectural">Modern Architectural</option>
              <option value="Organic Modern">Organic Modern</option>
              <option value="Undecided">Undecided</option>
            </select>
          </div>

          <div>
            <label htmlFor="consult-budget" className="block text-xs uppercase tracking-wider text-taupe mb-1">
              Estimated Budget
            </label>
            <select
              id="consult-budget"
              name="budgetRange"
              value={formData.budgetRange}
              onChange={handleFieldChange}
              className="w-full px-3.5 py-2.5 border border-sand rounded bg-white text-sm text-charcoal focus:outline-none focus:border-forest"
            >
              <option value="₹50,000 - ₹1,50,000">₹50,000 - ₹1,50,000</option>
              <option value="₹1,50,000 - ₹3,00,000">₹1,50,000 - ₹3,00,000</option>
              <option value="₹3,00,000 - ₹6,00,000">₹3,00,000 - ₹6,00,000</option>
              <option value="₹6,00,000+">₹6,00,000+</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="consult-message" className="block text-xs uppercase tracking-wider text-taupe mb-1">
            Project Notes &amp; Requirements (Optional)
          </label>
          <textarea
            id="consult-message"
            name="message"
            rows={4}
            maxLength={1500}
            value={formData.message}
            onChange={handleFieldChange}
            placeholder="Share room dimensions, lighting conditions, or specific pieces you are considering..."
            className="w-full px-3.5 py-2.5 border border-sand rounded bg-white text-sm text-charcoal focus:outline-none focus:border-forest"
          />
          {fieldErrors.message && (
            <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.message}</p>
          )}
        </div>

        {/* Optional Customer Room Image Upload */}
        <div className="pt-2 border-t border-sand/40 space-y-2.5">
          <div>
            <label htmlFor="consult-image" className="block text-xs uppercase tracking-wider text-taupe font-medium">
              Upload Your Room Image <span className="text-charcoal-muted lowercase font-normal">(optional)</span>
            </label>
            <p className="text-xs text-charcoal-muted mt-1">
              Share a photo of your room or an inspiration image to help our design team understand your requirements.
            </p>
          </div>

          <input
            ref={fileInputRef}
            id="consult-image"
            name="image"
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
            onChange={handleFileChange}
            className="sr-only"
          />

          {!selectedFile ? (
            <label
              htmlFor="consult-image"
              className="flex flex-col items-center justify-center gap-2 border border-dashed border-sand hover:border-forest bg-ivory-subtle/60 hover:bg-ivory-subtle rounded p-6 cursor-pointer transition-colors text-center"
            >
              <UploadCloud className="w-6 h-6 text-forest" />
              <span className="text-xs font-medium text-charcoal">
                Select a room or inspiration image
              </span>
              <span className="text-[11px] text-taupe">
                JPG, JPEG, PNG, or WEBP • Maximum 5 MB • 1 image
              </span>
            </label>
          ) : (
            <div className="border border-sand/60 rounded bg-ivory-subtle/50 p-4 space-y-3">
              <div className="bg-white border border-sand/40 rounded overflow-hidden flex items-center justify-center p-2">
                <img
                  src={previewUrl}
                  alt="Room upload preview"
                  className="max-h-56 w-auto max-w-full object-contain rounded"
                />
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <ImageIcon className="w-4 h-4 text-forest shrink-0" />
                  <span className="font-medium text-charcoal truncate">{selectedFile.name}</span>
                  <span className="text-taupe shrink-0">({formatFileSize(selectedFile.size)})</span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-forest hover:underline font-medium"
                  >
                    Change
                  </button>
                  <button
                    type="button"
                    onClick={clearSelectedFile}
                    className="text-rose-600 hover:text-rose-800 inline-flex items-center gap-1 font-medium"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {fileError && (
            <p role="alert" className="text-xs text-rose-600 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{fileError}</span>
            </p>
          )}
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={isSubmitting}
          className="w-full flex items-center justify-center gap-2"
        >
          {isSubmitting ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Submitting Consultation{selectedFile ? ' & Image' : ''}...</span>
            </>
          ) : (
            <span>Submit Consultation Inquiry</span>
          )}
        </Button>
      </form>

      {renderPreviousConsultations()}
    </div>
  );
}
