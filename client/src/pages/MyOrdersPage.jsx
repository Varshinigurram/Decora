import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Package, ArrowRight, RefreshCw, AlertCircle, XCircle } from 'lucide-react';
import { orderService } from '../services/orderService';
import Button from '../components/common/Button';
import PriceDisplay from '../components/common/PriceDisplay';
import EmptyState from '../components/common/EmptyState';

const STATUS_BADGE = {
  Pending: 'bg-amber-100 text-amber-800',
  Confirmed: 'bg-sky-100 text-sky-800',
  Processing: 'bg-indigo-100 text-indigo-800',
  Shipped: 'bg-purple-100 text-purple-800',
  Delivered: 'bg-emerald-100 text-emerald-800',
  Cancelled: 'bg-rose-100 text-rose-800',
};

export default function MyOrdersPage() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancellingId, setCancellingId] = useState(null);

  const loadOrders = useCallback(async () => {
    try {
      setIsLoading(true);
      setError('');
      const data = await orderService.getMyOrders();
      setOrders(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load your orders.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleCancel = async (orderNumber) => {
    setCancellingId(orderNumber);
    setError('');
    try {
      const updated = await orderService.cancelOrder(orderNumber);
      setOrders((prev) => prev.map((o) => (o.orderNumber === orderNumber ? updated : o)));
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to cancel this order.');
    } finally {
      setCancellingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 flex flex-col items-center justify-center space-y-3">
        <RefreshCw className="w-7 h-7 animate-spin text-forest" />
        <p className="text-xs uppercase tracking-widest text-taupe">Loading Your Orders...</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-sand/40 pb-6">
        <div>
          <p className="text-xs uppercase tracking-widest text-taupe font-semibold flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5 text-forest" />
            <span>Order History</span>
          </p>
          <h1 className="text-3xl sm:text-4xl font-serif font-semibold text-charcoal mt-1">
            My Orders ({orders.length})
          </h1>
        </div>
        <Link to="/catalog" className="text-xs font-medium text-forest hover:underline">
          Explore Furniture Catalogue →
        </Link>
      </div>

      {error && (
        <div role="alert" className="p-3.5 bg-red-50 border border-red-200 rounded text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {orders.length === 0 ? (
        <EmptyState
          title="No Orders Placed Yet"
          message="Once you place an order for handcrafted furniture, you can track delivery status and view customization details here."
          actionLabel="Explore Furniture Catalogue"
          onAction={() => navigate('/catalog')}
        />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const canCancel = ['Pending', 'Confirmed'].includes(order.status);
            return (
              <div
                key={order.id || order.orderNumber}
                className="bg-white border border-sand/50 rounded p-5 sm:p-6 shadow-subtle space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sand/30 pb-3">
                  <div className="space-y-0.5">
                    <span className="font-mono text-sm font-semibold text-charcoal block">
                      {order.orderNumber}
                    </span>
                    <span className="text-xs text-taupe">
                      Placed on {new Date(order.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded bg-ivory-subtle border border-sand text-[11px] font-medium text-charcoal">
                      {order.payment?.method} · {order.payment?.status}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded text-xs font-semibold ${STATUS_BADGE[order.status] || 'bg-sand/30 text-charcoal'}`}>
                      {order.status}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  {(order.items || []).map((item, idx) => {
                    const opts = item.selectedOptions || {};
                    const summary = [opts.fabric?.name, opts.finish?.name, opts.size?.name]
                      .filter(Boolean)
                      .join(' · ');
                    return (
                      <div key={idx} className="flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={item.image || '/assets/placeholders/placeholder-product.svg'}
                            alt={item.name}
                            className="w-11 h-11 rounded object-cover border border-sand/40 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-charcoal truncate">
                              {item.name} <span className="font-mono text-taupe">×{item.quantity}</span>
                            </p>
                            {summary && <p className="text-[11px] text-charcoal-muted truncate">{summary}</p>}
                          </div>
                        </div>
                        <PriceDisplay amount={item.lineTotal} size="xs" className="font-medium text-charcoal shrink-0" />
                      </div>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-sand/30 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="text-xs text-charcoal-muted mr-2">Total:</span>
                    <PriceDisplay amount={order.pricing?.totalAmount || 0} size="md" className="font-semibold text-charcoal" />
                  </div>

                  <div className="flex items-center gap-3">
                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => handleCancel(order.orderNumber)}
                        disabled={cancellingId === order.orderNumber}
                        className="text-xs text-rose-700 hover:underline inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{cancellingId === order.orderNumber ? 'Cancelling...' : 'Cancel Order'}</span>
                      </button>
                    )}
                    <Link to={`/orders/${order.orderNumber}`}>
                      <Button variant="secondary" size="sm" className="inline-flex items-center gap-1.5">
                        <span>View Details</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
