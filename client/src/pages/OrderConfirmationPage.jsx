import React, { useState, useEffect } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import { CheckCircle, Package, ArrowRight, RefreshCw, AlertCircle } from 'lucide-react';
import { orderService } from '../services/orderService';
import Button from '../components/common/Button';
import PriceDisplay from '../components/common/PriceDisplay';

export default function OrderConfirmationPage() {
  const { id } = useParams();
  const location = useLocation();
  const [order, setOrder] = useState(location.state?.order || null);
  const [isLoading, setIsLoading] = useState(!location.state?.order);
  const [error, setError] = useState('');

  useEffect(() => {
    if (order) return;
    let mounted = true;
    orderService
      .getOrderById(id)
      .then((data) => {
        if (mounted) setOrder(data);
      })
      .catch((err) => {
        if (mounted) setError(err.response?.data?.message || 'Unable to load order confirmation.');
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [id, order]);

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 flex flex-col items-center justify-center space-y-3">
        <RefreshCw className="w-7 h-7 animate-spin text-forest" />
        <p className="text-xs uppercase tracking-widest text-taupe">Loading Order Confirmation...</p>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-red-600 mx-auto" />
        <h1 className="text-2xl font-serif font-semibold text-charcoal">Order Not Found</h1>
        <p className="text-sm text-charcoal-muted">{error || 'Unable to retrieve this order.'}</p>
        <Link to="/orders">
          <Button variant="primary" size="md">View My Orders</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="bg-white border border-sand/50 rounded p-6 sm:p-10 shadow-subtle text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-forest/10 text-forest flex items-center justify-center mx-auto">
          <CheckCircle className="w-8 h-8" />
        </div>
        <p className="text-xs uppercase tracking-widest text-forest font-semibold">
          Order Confirmed
        </p>
        <h1 className="text-3xl sm:text-4xl font-serif font-semibold text-charcoal">
          Thank You for Your Order
        </h1>
        <p className="text-sm text-charcoal-muted max-w-lg mx-auto">
          Your furniture order has been received by our studio. You can track its progress anytime in My Orders.
        </p>
        <div className="inline-block px-4 py-2 bg-ivory-subtle border border-sand rounded font-mono text-sm font-semibold text-charcoal">
          Order Number: {order.orderNumber}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-sand/50 rounded p-6 shadow-subtle space-y-3">
          <h2 className="font-serif text-xl font-semibold text-charcoal border-b border-sand/30 pb-2">
            Delivery Address
          </h2>
          <div className="text-sm text-charcoal-muted space-y-1">
            <p className="font-semibold text-charcoal">{order.deliveryAddress?.fullName}</p>
            <p>{order.deliveryAddress?.addressLine}</p>
            <p>
              {order.deliveryAddress?.city}, {order.deliveryAddress?.state} — {order.deliveryAddress?.pinCode}
            </p>
            <p className="pt-1 text-xs font-mono">
              {order.deliveryAddress?.phone} · {order.deliveryAddress?.email}
            </p>
            {order.deliveryAddress?.instructions && (
              <p className="text-xs italic pt-1">Note: {order.deliveryAddress.instructions}</p>
            )}
          </div>
        </div>

        <div className="bg-white border border-sand/50 rounded p-6 shadow-subtle space-y-3">
          <h2 className="font-serif text-xl font-semibold text-charcoal border-b border-sand/30 pb-2">
            Payment &amp; Status
          </h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-charcoal-muted">Order Status</span>
              <span className="px-2.5 py-0.5 rounded bg-amber-100 text-amber-800 text-xs font-semibold">
                {order.status}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-charcoal-muted">Payment Method</span>
              <span className="font-medium text-charcoal">{order.payment?.method}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-charcoal-muted">Payment Status</span>
              <span className="font-medium text-charcoal">{order.payment?.status}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-sand/30">
              <span className="font-semibold text-charcoal">Total Payable</span>
              <PriceDisplay amount={order.pricing?.totalAmount || 0} size="md" className="font-bold text-charcoal" />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white border border-sand/50 rounded p-6 shadow-subtle space-y-4">
        <h2 className="font-serif text-xl font-semibold text-charcoal border-b border-sand/30 pb-2 flex items-center gap-2">
          <Package className="w-4 h-4 text-forest" />
          <span>Purchased Furniture ({order.items?.length || 0})</span>
        </h2>
        <div className="divide-y divide-sand/30">
          {(order.items || []).map((item, idx) => {
            const opts = item.selectedOptions || {};
            const summary = [opts.fabric?.name, opts.finish?.name, opts.size?.name].filter(Boolean).join(' · ');
            return (
              <div key={idx} className="py-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={item.image || '/assets/placeholders/placeholder-product.svg'}
                    alt={item.name}
                    className="w-14 h-14 object-cover rounded border border-sand/40 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-medium text-charcoal text-sm truncate">{item.name}</p>
                    {summary && <p className="text-xs text-charcoal-muted truncate">{summary}</p>}
                    <p className="text-xs font-mono text-taupe">Qty: {item.quantity}</p>
                  </div>
                </div>
                <PriceDisplay amount={item.lineTotal} size="sm" className="font-semibold text-charcoal shrink-0" />
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-4">
        <Link to={`/orders/${order.orderNumber}`}>
          <Button variant="primary" size="md" className="inline-flex items-center gap-2">
            <span>View Order Details</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </Link>
        <Link to="/orders">
          <Button variant="secondary" size="md">My Orders</Button>
        </Link>
        <Link to="/catalog">
          <Button variant="secondary" size="md">Continue Browsing</Button>
        </Link>
      </div>
    </div>
  );
}
