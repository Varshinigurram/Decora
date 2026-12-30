import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, RefreshCw, AlertCircle, CheckCircle, Clock, XCircle } from 'lucide-react';
import { orderService } from '../services/orderService';
import Button from '../components/common/Button';
import PriceDisplay from '../components/common/PriceDisplay';

const TIMELINE_STEPS = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'];

export default function OrderDetailPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);

  const loadOrder = useCallback(async () => {
    try {
      setIsLoading(true);
      setError('');
      const data = await orderService.getOrderById(id);
      setOrder(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load order details.');
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleCancel = async () => {
    if (!order) return;
    setIsCancelling(true);
    setError('');
    try {
      const updated = await orderService.cancelOrder(order.orderNumber);
      setOrder(updated);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to cancel this order.');
    } finally {
      setIsCancelling(false);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 flex flex-col items-center justify-center space-y-3">
        <RefreshCw className="w-7 h-7 animate-spin text-forest" />
        <p className="text-xs uppercase tracking-widest text-taupe">Loading Order Details...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-red-600 mx-auto" />
        <h1 className="text-2xl font-serif font-semibold text-charcoal">Order Not Found</h1>
        <p className="text-sm text-charcoal-muted">{error || 'This order could not be found.'}</p>
        <Link to="/orders">
          <Button variant="primary" size="md">Back to My Orders</Button>
        </Link>
      </div>
    );
  }

  const currentStepIdx = TIMELINE_STEPS.indexOf(order.status);
  const canCancel = ['Pending', 'Confirmed'].includes(order.status);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-sand/40 pb-5">
        <div>
          <Link to="/orders" className="text-xs text-taupe hover:text-forest inline-flex items-center gap-1 mb-2">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to My Orders</span>
          </Link>
          <h1 className="text-3xl font-serif font-semibold text-charcoal font-mono">
            {order.orderNumber}
          </h1>
          <p className="text-xs text-taupe mt-1">
            Placed on {new Date(order.createdAt).toLocaleString('en-IN')}
          </p>
        </div>

        {canCancel && (
          <Button
            variant="secondary"
            size="sm"
            onClick={handleCancel}
            disabled={isCancelling}
            className="border-rose-300 text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1.5"
          >
            <XCircle className="w-4 h-4" />
            <span>{isCancelling ? 'Cancelling...' : 'Cancel Order'}</span>
          </Button>
        )}
      </div>

      {error && (
        <div role="alert" className="p-3.5 bg-red-50 border border-red-200 rounded text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Status Timeline */}
      <div className="bg-white border border-sand/50 rounded p-6 shadow-subtle space-y-4">
        <h2 className="font-serif text-xl font-semibold text-charcoal">Order Status Timeline</h2>
        {order.status === 'Cancelled' ? (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded text-sm text-rose-800 flex items-center gap-2">
            <XCircle className="w-5 h-5 shrink-0" />
            <span>This order has been cancelled.</span>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {TIMELINE_STEPS.map((step, idx) => {
              const reached = currentStepIdx >= idx;
              return (
                <div
                  key={step}
                  className={`p-3 rounded border text-center space-y-1 ${
                    reached ? 'border-forest bg-forest/5 text-forest' : 'border-sand/50 bg-ivory-subtle text-taupe'
                  }`}
                >
                  {reached ? (
                    <CheckCircle className="w-4 h-4 mx-auto text-forest" />
                  ) : (
                    <Clock className="w-4 h-4 mx-auto text-taupe" />
                  )}
                  <span className="text-xs font-semibold block">{step}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Items */}
      <div className="bg-white border border-sand/50 rounded p-6 shadow-subtle space-y-4">
        <h2 className="font-serif text-xl font-semibold text-charcoal border-b border-sand/30 pb-2">
          Purchased Items ({order.items?.length || 0})
        </h2>
        <div className="divide-y divide-sand/30">
          {(order.items || []).map((item, idx) => {
            const opts = item.selectedOptions || {};
            const summary = [opts.fabric?.name, opts.finish?.name, opts.size?.name].filter(Boolean).join(' · ');
            return (
              <div key={idx} className="py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={item.image || '/assets/placeholders/placeholder-product.svg'}
                    alt={item.name}
                    className="w-16 h-16 rounded object-cover border border-sand/40 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-medium text-charcoal text-sm">{item.name}</p>
                    {summary && <p className="text-xs text-charcoal-muted">{summary}</p>}
                    <p className="text-xs font-mono text-taupe mt-0.5">
                      Qty: {item.quantity} × <PriceDisplay amount={item.unitPrice} size="xs" />
                    </p>
                  </div>
                </div>
                <PriceDisplay amount={item.lineTotal} size="sm" className="font-semibold text-charcoal shrink-0" />
              </div>
            );
          })}
        </div>
      </div>

      {/* Address & Payment */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-sand/50 rounded p-6 shadow-subtle space-y-2">
          <h3 className="font-serif text-xl font-semibold text-charcoal border-b border-sand/30 pb-2">
            Delivery Address
          </h3>
          <p className="text-sm font-semibold text-charcoal">{order.deliveryAddress?.fullName}</p>
          <p className="text-sm text-charcoal-muted">{order.deliveryAddress?.addressLine}</p>
          <p className="text-sm text-charcoal-muted">
            {order.deliveryAddress?.city}, {order.deliveryAddress?.state} — {order.deliveryAddress?.pinCode}
          </p>
          <p className="text-xs font-mono text-taupe pt-1">
            {order.deliveryAddress?.phone} · {order.deliveryAddress?.email}
          </p>
        </div>

        <div className="bg-white border border-sand/50 rounded p-6 shadow-subtle space-y-2 text-sm">
          <h3 className="font-serif text-xl font-semibold text-charcoal border-b border-sand/30 pb-2">
            Payment &amp; Totals
          </h3>
          <div className="flex justify-between text-charcoal-muted">
            <span>Payment Method</span>
            <span className="text-charcoal font-medium">{order.payment?.method}</span>
          </div>
          <div className="flex justify-between text-charcoal-muted">
            <span>Payment Status</span>
            <span className="text-charcoal font-medium">{order.payment?.status}</span>
          </div>
          <div className="flex justify-between text-charcoal-muted">
            <span>Subtotal</span>
            <PriceDisplay amount={order.pricing?.subtotal || 0} size="sm" />
          </div>
          <div className="flex justify-between text-charcoal-muted">
            <span>Delivery Charges</span>
            <span>₹{order.pricing?.deliveryCharge || 0}</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-sand/30 font-semibold text-charcoal">
            <span>Total Amount</span>
            <PriceDisplay amount={order.pricing?.totalAmount || 0} size="md" />
          </div>
        </div>
      </div>
    </div>
  );
}
