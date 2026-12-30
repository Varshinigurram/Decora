import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, RefreshCw, Package, Users, Layers, MessageSquare, CheckCircle, Clock, LogOut, Pencil, X, Image as ImageIcon, Tag } from 'lucide-react';
import Button from '../components/common/Button';
import PriceDisplay from '../components/common/PriceDisplay';
import AdminOffersSection from '../components/admin/AdminOffersSection';
import AdminOrdersSection from '../components/admin/AdminOrdersSection';
import ProductImagesModal from '../components/admin/ProductImagesModal';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

export default function AdminDashboardPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [consultations, setConsultations] = useState([]);
  const [consultationFilter, setConsultationFilter] = useState('All');
  const [products, setProducts] = useState([]);
  const [offers, setOffers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [activeTab, setActiveTab] = useState('consultations'); // 'consultations' | 'products' | 'offers'
  const [feedbackMsg, setFeedbackMsg] = useState(null);
  const [editingProduct, setEditingProduct] = useState(null);
  const [imageModalProduct, setImageModalProduct] = useState(null);
  const [pricingForm, setPricingForm] = useState({ basePrice: '', customizationOptions: {} });
  const [pricingError, setPricingError] = useState('');
  const [previewConsultation, setPreviewConsultation] = useState(null);
  const [previewImageUrl, setPreviewImageUrl] = useState('');
  const [isLoadingImage, setIsLoadingImage] = useState(false);
  const [imageLoadError, setImageLoadError] = useState('');

  const fetchDashboardData = async () => {
    try {
      setIsLoading(true);
      const [statsSettled, consultSettled, prodSettled, offersSettled, ordersSettled] = await Promise.allSettled([
        api.get('/admin/dashboard'),
        api.get('/admin/consultations'),
        api.get('/admin/products?limit=48'),
        api.get('/admin/offers'),
        api.get('/admin/orders'),
      ]);

      const failedSections = [];

      if (statsSettled.status === 'fulfilled' && statsSettled.value.data?.success) {
        setStats(statsSettled.value.data.data);
      } else {
        setStats(null);
        failedSections.push('dashboard metrics');
        console.warn('Dashboard stats query failed:', statsSettled.status === 'rejected' ? statsSettled.reason : statsSettled.value?.data);
      }

      if (consultSettled.status === 'fulfilled' && consultSettled.value.data?.success) {
        setConsultations(consultSettled.value.data.data.consultations || []);
      } else {
        setConsultations([]);
        failedSections.push('consultations');
        console.warn('Dashboard consultations query failed:', consultSettled.status === 'rejected' ? consultSettled.reason : consultSettled.value?.data);
      }

      if (prodSettled.status === 'fulfilled' && prodSettled.value.data?.success) {
        setProducts(prodSettled.value.data.data.products || prodSettled.value.data.data || []);
      } else {
        setProducts([]);
        failedSections.push('products');
        console.warn('Dashboard products query failed:', prodSettled.status === 'rejected' ? prodSettled.reason : prodSettled.value?.data);
      }

      if (offersSettled.status === 'fulfilled' && offersSettled.value.data?.success) {
        setOffers(offersSettled.value.data.data.offers || []);
      } else {
        setOffers([]);
        failedSections.push('offers');
        console.warn('Dashboard offers query failed:', offersSettled.status === 'rejected' ? offersSettled.reason : offersSettled.value?.data);
      }

      if (ordersSettled.status === 'fulfilled' && ordersSettled.value.data?.success) {
        setOrders(ordersSettled.value.data.data.orders || []);
      } else {
        setOrders([]);
        failedSections.push('orders');
        console.warn('Dashboard orders query failed:', ordersSettled.status === 'rejected' ? ordersSettled.reason : ordersSettled.value?.data);
      }

      if (failedSections.length === 4) {
        setFeedbackMsg({ type: 'error', text: 'Failed to load administrative data. Please check connection.' });
      } else if (failedSections.length > 0) {
        setFeedbackMsg({
          type: 'error',
          text: `Partial load failure: unable to retrieve ${failedSections.join(', ')}.`,
        });
      } else {
        setFeedbackMsg(null);
      }
    } catch (err) {
      console.error('Failed to load admin data:', err);
      setFeedbackMsg({ type: 'error', text: 'Failed to load administrative data.' });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleStatusChange = async (consultationId, newStatus) => {
    try {
      setIsUpdating(true);
      const res = await api.patch(`/admin/consultations/${consultationId}/status`, {
        status: newStatus,
      });
      if (res.data?.success) {
        setConsultations((prev) =>
          prev.map((c) => (c.id === consultationId ? { ...c, status: newStatus } : c))
        );
        // Refresh stats
        const statsRes = await api.get('/admin/dashboard');
        if (statsRes.data?.success) setStats(statsRes.data.data);
        setFeedbackMsg({ type: 'success', text: `Consultation status updated to ${newStatus}.` });
        setTimeout(() => setFeedbackMsg(null), 3000);
      }
    } catch (err) {
      console.error('Failed to update consultation status:', err);
      setFeedbackMsg({ type: 'error', text: 'Failed to update consultation status.' });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleProductToggle = async (productId, field, currentValue) => {
    try {
      setIsUpdating(true);
      const res = await api.patch(`/admin/products/${productId}`, {
        [field]: !currentValue,
      });
      if (res.data?.success) {
        setProducts((prev) =>
          prev.map((p) =>
            p.id === productId || p.productId === productId ? { ...p, [field]: !currentValue } : p
          )
        );
        setFeedbackMsg({ type: 'success', text: `Product ${field} updated.` });
        setTimeout(() => setFeedbackMsg(null), 3000);
      }
    } catch (err) {
      console.error(`Failed to update product ${field}:`, err);
      setFeedbackMsg({ type: 'error', text: `Failed to update product ${field}.` });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  useEffect(() => {
    return () => {
      if (previewImageUrl) {
        URL.revokeObjectURL(previewImageUrl);
      }
    };
  }, [previewImageUrl]);

  const closeImagePreview = () => {
    if (previewImageUrl) {
      URL.revokeObjectURL(previewImageUrl);
    }
    setPreviewConsultation(null);
    setPreviewImageUrl('');
    setImageLoadError('');
    setIsLoadingImage(false);
  };

  const openImagePreview = async (consultation) => {
    if (previewImageUrl) {
      URL.revokeObjectURL(previewImageUrl);
    }
    setPreviewConsultation(consultation);
    setPreviewImageUrl('');
    setImageLoadError('');
    setIsLoadingImage(true);

    try {
      const res = await api.get(`/admin/consultations/${consultation.id}/image`, {
        responseType: 'blob',
      });
      const objectUrl = URL.createObjectURL(res.data);
      setPreviewImageUrl(objectUrl);
    } catch (err) {
      console.error('Failed to load consultation image:', err);
      setImageLoadError(
        err.response?.status === 404
          ? 'The uploaded image file could not be found on the server.'
          : 'Unable to load the consultation image. Please try again.'
      );
    } finally {
      setIsLoadingImage(false);
    }
  };

  const openPricingModal = (prod) => {
    setPricingError('');
    setEditingProduct(prod);
    const opts = prod.customizationOptions || {};
    setPricingForm({
      basePrice: String(prod.basePrice ?? 0),
      customizationOptions: {
        fabrics: Array.isArray(opts.fabrics) ? opts.fabrics.map((o) => ({ ...o, delta: String(o.delta ?? 0) })) : [],
        finishes: Array.isArray(opts.finishes) ? opts.finishes.map((o) => ({ ...o, delta: String(o.delta ?? 0) })) : [],
        sizes: Array.isArray(opts.sizes) ? opts.sizes.map((o) => ({ ...o, delta: String(o.delta ?? 0) })) : [],
      },
    });
  };

  const handleOptionDeltaChange = (group, optionId, value) => {
    setPricingForm((prev) => ({
      ...prev,
      customizationOptions: {
        ...prev.customizationOptions,
        [group]: (prev.customizationOptions[group] || []).map((opt) =>
          opt.id === optionId ? { ...opt, delta: value } : opt
        ),
      },
    }));
  };

  const handleSavePricing = async (e) => {
    e.preventDefault();
    if (!editingProduct) return;

    const parsedBase = Number(pricingForm.basePrice);
    if (!Number.isFinite(parsedBase) || parsedBase < 0) {
      setPricingError('Base price must be a non-negative number.');
      return;
    }

    const payload = { basePrice: Math.round(parsedBase) };

    if (editingProduct.customizable) {
      const cleanedOpts = {};
      for (const group of ['fabrics', 'finishes', 'sizes']) {
        const list = pricingForm.customizationOptions[group] || [];
        if (list.length > 0) {
          cleanedOpts[group] = [];
          for (const opt of list) {
            const parsedDelta = Number(opt.delta);
            if (!Number.isFinite(parsedDelta)) {
              setPricingError(`Invalid price adjustment for ${opt.name}.`);
              return;
            }
            cleanedOpts[group].push({ id: opt.id, delta: Math.round(parsedDelta) });
          }
        }
      }
      payload.customizationOptions = cleanedOpts;
    }

    try {
      setIsUpdating(true);
      setPricingError('');
      const targetId = editingProduct.id || editingProduct.productId;
      const res = await api.patch(`/admin/products/${targetId}`, payload);
      if (res.data?.success && res.data?.data) {
        const updatedProduct = res.data.data;
        setProducts((prev) =>
          prev.map((p) =>
            p.id === targetId || p.productId === targetId ? updatedProduct : p
          )
        );
        setFeedbackMsg({ type: 'success', text: `Pricing updated for ${editingProduct.name}.` });
        setTimeout(() => setFeedbackMsg(null), 3000);
        setEditingProduct(null);
      }
    } catch (err) {
      console.error('Failed to update product pricing:', err);
      setPricingError(err.response?.data?.message || 'Failed to update product pricing.');
    } finally {
      setIsUpdating(false);
    }
  };

  const filteredConsultations = consultations.filter((c) => {
    if (consultationFilter === 'All') return true;
    return c.status === consultationFilter;
  });

  return (
    <div className="min-h-screen bg-ivory text-charcoal font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="border-b border-sand/40 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-widest text-forest font-semibold flex items-center gap-1">
              <Shield className="w-3.5 h-3.5" />
              Administrative Control Panel
            </span>
          </div>
          <h1 className="text-3xl font-serif font-semibold text-charcoal mt-1">
            Platform Operations & Pipeline
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={fetchDashboardData}
            disabled={isLoading}
            className="flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>
          <Link to="/">
            <Button variant="secondary" size="sm">
              Public Site
            </Button>
          </Link>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSignOut}
            className="flex items-center gap-1.5 text-taupe hover:text-charcoal"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </Button>
        </div>
      </div>

      {/* Global Feedback Banner */}
      {feedbackMsg && (
        <div
          className={`p-3 rounded text-xs font-medium ${
            feedbackMsg.type === 'error'
              ? 'bg-rose-50 text-rose-700 border border-rose-200'
              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
          }`}
        >
          {feedbackMsg.text}
        </div>
      )}

      {/* Real-time Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="card-architectural p-6 bg-white space-y-1">
          <div className="flex items-center justify-between text-taupe">
            <span className="text-[11px] uppercase tracking-wider font-semibold">Total Products</span>
            <Package className="w-4 h-4 text-forest" />
          </div>
          <span className="text-3xl font-serif font-semibold text-charcoal block">
            {stats ? stats.totalProducts : '—'}
          </span>
          <span className="text-xs text-charcoal-muted block">Handcrafted pieces cataloged</span>
        </div>

        <div className="card-architectural p-6 bg-white space-y-1">
          <div className="flex items-center justify-between text-taupe">
            <span className="text-[11px] uppercase tracking-wider font-semibold">Pending Inquiries</span>
            <MessageSquare className="w-4 h-4 text-amber-600" />
          </div>
          <span className="text-3xl font-serif font-semibold text-amber-600 block">
            {stats ? stats.pendingConsultations : '—'}
          </span>
          <span className="text-xs text-charcoal-muted block">Inquiries requiring review</span>
        </div>

        <div className="card-architectural p-6 bg-white space-y-1">
          <div className="flex items-center justify-between text-taupe">
            <span className="text-[11px] uppercase tracking-wider font-semibold">Registered Accounts</span>
            <Users className="w-4 h-4 text-forest" />
          </div>
          <span className="text-3xl font-serif font-semibold text-charcoal block">
            {stats ? stats.registeredUsers : '—'}
          </span>
          <span className="text-xs text-charcoal-muted block">Active customer profiles</span>
        </div>

        <div className="card-architectural p-6 bg-white space-y-1">
          <div className="flex items-center justify-between text-taupe">
            <span className="text-[11px] uppercase tracking-wider font-semibold">Active Design Boards</span>
            <Layers className="w-4 h-4 text-forest" />
          </div>
          <span className="text-3xl font-serif font-semibold text-charcoal block">
            {stats ? stats.activeDesignBoards : '—'}
          </span>
          <span className="text-xs text-charcoal-muted block">Customer curated suites</span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="border-b border-sand/40 flex items-center gap-6">
        <button
          onClick={() => setActiveTab('consultations')}
          className={`pb-3 text-sm font-medium transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'consultations'
              ? 'border-forest text-forest font-semibold'
              : 'border-transparent text-taupe hover:text-charcoal'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>Consultation Pipeline ({consultations.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('products')}
          className={`pb-3 text-sm font-medium transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'products'
              ? 'border-forest text-forest font-semibold'
              : 'border-transparent text-taupe hover:text-charcoal'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>Catalog Management ({products.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('offers')}
          className={`pb-3 text-sm font-medium transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'offers'
              ? 'border-forest text-forest font-semibold'
              : 'border-transparent text-taupe hover:text-charcoal'
          }`}
        >
          <Tag className="w-4 h-4" />
          <span>Seasonal Offers ({offers.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('orders')}
          className={`pb-3 text-sm font-medium transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'orders'
              ? 'border-forest text-forest font-semibold'
              : 'border-transparent text-taupe hover:text-charcoal'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>Orders ({orders.length})</span>
        </button>
      </div>

      {/* Tab 1: Consultation Pipeline */}
      {activeTab === 'consultations' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs uppercase tracking-wider text-taupe font-semibold">Filter:</span>
              {['All', 'New', 'Under Review', 'Accepted', 'Declined', 'Contacted', 'Completed'].map((st) => (
                <button
                  key={st}
                  onClick={() => setConsultationFilter(st)}
                  className={`px-3 py-1 text-xs rounded transition-colors ${
                    consultationFilter === st
                      ? 'bg-forest text-cream font-medium'
                      : 'bg-sand/30 text-charcoal hover:bg-sand/50'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <span className="text-xs text-charcoal-muted">
              Showing {filteredConsultations.length} inquiries
            </span>
          </div>

          <div className="card-architectural bg-white overflow-hidden shadow-subtle border border-sand/40">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-sand/20 border-b border-sand/40 text-taupe uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="p-3">Ref Code</th>
                    <th className="p-3">Client</th>
                    <th className="p-3">Room & Style</th>
                    <th className="p-3">Budget</th>
                    <th className="p-3">Room Image</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Pipeline Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand/30">
                  {filteredConsultations.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="p-6 text-center text-charcoal-muted">
                        No consultation inquiries found.
                      </td>
                    </tr>
                  ) : (
                    filteredConsultations.map((item) => (
                      <tr key={item.id} className="hover:bg-sand/5 transition-colors">
                        <td className="p-3 font-mono font-semibold text-charcoal">
                          {item.referenceCode}
                        </td>
                        <td className="p-3">
                          <div className="font-semibold text-charcoal">{item.fullName}</div>
                          <div className="text-charcoal-muted text-[11px]">{item.email}</div>
                          {item.phone && <div className="text-charcoal-muted text-[11px]">{item.phone}</div>}
                        </td>
                        <td className="p-3">
                          <span className="font-medium text-charcoal">{item.roomType}</span>
                          <span className="text-charcoal-muted block text-[11px]">{item.preferredStyle}</span>
                        </td>
                        <td className="p-3 text-charcoal">{item.budgetRange}</td>
                        <td className="p-3">
                          {item.image?.hasImage ? (
                            <button
                              type="button"
                              onClick={() => openImagePreview(item)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-forest/30 bg-forest/5 text-forest hover:bg-forest/15 transition-colors text-[11px] font-medium"
                            >
                              <ImageIcon className="w-3.5 h-3.5" />
                              <span>View Image</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-taupe italic">No image</span>
                          )}
                        </td>
                        <td className="p-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                              item.status === 'New'
                                ? 'bg-amber-100 text-amber-800'
                                : item.status === 'Under Review'
                                ? 'bg-indigo-100 text-indigo-800'
                                : item.status === 'Accepted'
                                ? 'bg-emerald-100 text-emerald-800'
                                : item.status === 'Declined'
                                ? 'bg-rose-100 text-rose-800'
                                : item.status === 'Contacted'
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-forest/15 text-forest'
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <select
                            value={item.status}
                            disabled={isUpdating}
                            onChange={(e) => handleStatusChange(item.id, e.target.value)}
                            className="text-xs border border-sand rounded px-2 py-1 bg-white text-charcoal font-medium focus:outline-none focus:border-forest"
                          >
                            <option value="New">Mark New</option>
                            <option value="Under Review">Under Review</option>
                            <option value="Accepted">Accept</option>
                            <option value="Declined">Decline</option>
                            <option value="Contacted">Mark Contacted</option>
                            <option value="Completed">Mark Completed</option>
                          </select>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Catalog Management */}
      {activeTab === 'products' && (
        <div className="space-y-4">
          <div className="card-architectural bg-white overflow-hidden shadow-subtle border border-sand/40">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-sand/20 border-b border-sand/40 text-taupe uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="p-3">Product</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Base Price</th>
                    <th className="p-3">Customizable</th>
                    <th className="p-3">In Stock</th>
                    <th className="p-3">Featured</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand/30">
                  {products.map((prod) => (
                    <tr key={prod.id || prod.productId} className="hover:bg-sand/5 transition-colors">
                      <td className="p-3">
                        <div className="font-semibold text-charcoal">{prod.name}</div>
                        <div className="text-[11px] font-mono text-charcoal-muted">
                          {prod.id || prod.productId}
                        </div>
                      </td>
                      <td className="p-3 text-charcoal">{prod.category}</td>
                      <td className="p-3">
                        <PriceDisplay amount={prod.basePrice} size="sm" />
                      </td>
                      <td className="p-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                            prod.customizable
                              ? 'bg-forest/10 text-forest'
                              : 'bg-sand/40 text-charcoal-muted'
                          }`}
                        >
                          {prod.customizable ? 'Bespoke' : 'Fixed'}
                        </span>
                      </td>
                      <td className="p-3">
                        <button
                          onClick={() =>
                            handleProductToggle(
                              prod.id || prod.productId,
                              'inStock',
                              prod.inStock
                            )
                          }
                          disabled={isUpdating}
                          className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                            prod.inStock
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                              : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                          }`}
                        >
                          {prod.inStock ? 'In Stock' : 'Out of Stock'}
                        </button>
                      </td>
                      <td className="p-3">
                        <button
                          onClick={() =>
                            handleProductToggle(
                              prod.id || prod.productId,
                              'featured',
                              prod.featured
                            )
                          }
                          disabled={isUpdating}
                          className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                            prod.featured
                              ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                              : 'bg-sand/30 text-charcoal-muted hover:bg-sand/50'
                          }`}
                        >
                          {prod.featured ? 'Featured' : 'Standard'}
                        </button>
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setImageModalProduct(prod)}
                            disabled={isUpdating}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-sand bg-white text-charcoal hover:border-forest hover:text-forest transition-colors text-[11px] font-medium"
                          >
                            <ImageIcon className="w-3 h-3" />
                            <span>Images ({(prod.gallery?.length || (prod.image ? 1 : 0))})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openPricingModal(prod)}
                            disabled={isUpdating}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-sand bg-white text-charcoal hover:border-forest hover:text-forest transition-colors text-[11px] font-medium"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit Pricing</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Seasonal & Festive Offers */}
      {activeTab === 'offers' && (
        <AdminOffersSection
          offers={offers}
          products={products}
          onOffersChanged={fetchDashboardData}
          onFeedback={(msg) => {
            setFeedbackMsg(msg);
            if (msg?.type === 'success') {
              setTimeout(() => setFeedbackMsg(null), 3500);
            }
          }}
        />
      )}

      {/* Tab 4: Customer Orders */}
      {activeTab === 'orders' && (
        <AdminOrdersSection
          orders={orders}
          onOrdersChanged={fetchDashboardData}
          onFeedback={(msg) => {
            setFeedbackMsg(msg);
            setTimeout(() => setFeedbackMsg(null), 3500);
          }}
        />
      )}

      {/* Pricing Editor Modal */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 bg-charcoal/40 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-pricing-title"
        >
          <div className="bg-white border border-sand rounded-lg shadow-elevated max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between border-b border-sand/40 pb-3">
              <div>
                <span className="text-[11px] uppercase tracking-widest text-forest font-semibold">
                  Catalog Pricing Control
                </span>
                <h2 id="edit-pricing-title" className="text-xl font-serif font-semibold text-charcoal">
                  {editingProduct.name}
                </h2>
                <p className="text-xs text-taupe font-mono">{editingProduct.id || editingProduct.productId}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1 text-taupe hover:text-charcoal rounded"
                aria-label="Close pricing editor"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {pricingError && (
              <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {pricingError}
              </div>
            )}

            <form onSubmit={handleSavePricing} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal mb-1.5">
                  Base Price (INR ₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={pricingForm.basePrice}
                  onChange={(e) => setPricingForm((prev) => ({ ...prev, basePrice: e.target.value }))}
                  className="w-full px-3 py-2 border border-sand rounded text-sm text-charcoal focus:outline-none focus:border-forest"
                />
              </div>

              {editingProduct.customizable && (
                <div className="space-y-4 pt-2 border-t border-sand/40">
                  <p className="text-xs font-semibold uppercase tracking-wider text-taupe">
                    Customization Option Adjustments (INR ₹)
                  </p>
                  {[
                    { key: 'fabrics', label: 'Fabrics / Upholstery' },
                    { key: 'finishes', label: 'Finishes / Wood' },
                    { key: 'sizes', label: 'Sizes / Dimensions' },
                  ].map(({ key, label }) => {
                    const list = pricingForm.customizationOptions[key] || [];
                    if (list.length === 0) return null;
                    return (
                      <div key={key} className="space-y-2">
                        <h4 className="text-xs font-medium text-charcoal">{label}</h4>
                        <div className="space-y-1.5">
                          {list.map((opt) => (
                            <div key={opt.id} className="flex items-center justify-between gap-3">
                              <span className="text-xs text-charcoal-muted truncate">{opt.name}</span>
                              <input
                                type="number"
                                step="1"
                                value={opt.delta}
                                onChange={(e) => handleOptionDeltaChange(key, opt.id, e.target.value)}
                                className="w-28 px-2.5 py-1 border border-sand rounded text-xs text-right font-mono text-charcoal focus:outline-none focus:border-forest"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-sand/40">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setEditingProduct(null)}
                  disabled={isUpdating}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={isUpdating}>
                  {isUpdating ? 'Saving...' : 'Save Pricing'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Consultation Room Image Preview Modal */}
      {previewConsultation && (
        <div
          className="fixed inset-0 z-50 bg-charcoal/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="consultation-image-title"
        >
          <div className="bg-white border border-sand rounded-lg shadow-elevated max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-start justify-between border-b border-sand/40 pb-3">
              <div>
                <span className="text-[11px] uppercase tracking-widest text-forest font-semibold">
                  Customer Room Reference
                </span>
                <h2 id="consultation-image-title" className="text-lg font-serif font-semibold text-charcoal">
                  {previewConsultation.referenceCode} — {previewConsultation.fullName}
                </h2>
                <p className="text-xs text-taupe">
                  {previewConsultation.roomType} • {previewConsultation.preferredStyle}
                  {previewConsultation.image?.originalName ? ` • ${previewConsultation.image.originalName}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={closeImagePreview}
                className="p-1 text-taupe hover:text-charcoal rounded"
                aria-label="Close image preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-ivory-subtle border border-sand/40 rounded min-h-[240px] flex items-center justify-center p-4">
              {isLoadingImage ? (
                <div className="flex flex-col items-center gap-2 text-taupe">
                  <RefreshCw className="w-6 h-6 animate-spin text-forest" />
                  <span className="text-xs">Loading room image...</span>
                </div>
              ) : imageLoadError ? (
                <div className="text-center space-y-2 max-w-sm">
                  <p className="text-xs font-medium text-rose-700">{imageLoadError}</p>
                </div>
              ) : previewImageUrl ? (
                <img
                  src={previewImageUrl}
                  alt={`Room reference for ${previewConsultation.referenceCode}`}
                  className="max-h-[65vh] w-auto max-w-full object-contain rounded"
                />
              ) : null}
            </div>

            <div className="flex justify-end pt-2 border-t border-sand/40">
              <Button type="button" variant="secondary" size="sm" onClick={closeImagePreview}>
                Close Preview
              </Button>
            </div>
          </div>
        </div>
      )}
      <ProductImagesModal
        isOpen={Boolean(imageModalProduct)}
        onClose={() => setImageModalProduct(null)}
        product={imageModalProduct}
        onProductUpdated={(updatedProd, msg) => {
          const targetId = updatedProd.id || updatedProd.productId;
          setProducts((prev) =>
            prev.map((p) => (p.id === targetId || p.productId === targetId ? updatedProd : p))
          );
          setImageModalProduct(updatedProd);
          if (msg) {
            setFeedbackMsg(msg);
            setTimeout(() => setFeedbackMsg(null), 3500);
          }
        }}
      />
      </div>
    </div>
  );
}
