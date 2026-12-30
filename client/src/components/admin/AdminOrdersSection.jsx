import React, { useState } from 'react';
import { Search, Package, AlertCircle } from 'lucide-react';
import PriceDisplay from '../common/PriceDisplay';
import api from '../../services/api';

const ORDER_STATUSES = ['All', 'Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

const VALID_TRANSITIONS = {
  Pending: ['Confirmed', 'Processing', 'Cancelled'],
  Confirmed: ['Processing', 'Shipped', 'Cancelled'],
  Processing: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered'],
  Delivered: [],
  Cancelled: [],
};

const STATUS_BADGE = {
  Pending: 'bg-amber-100 text-amber-800',
  Confirmed: 'bg-sky-100 text-sky-800',
  Processing: 'bg-indigo-100 text-indigo-800',
  Shipped: 'bg-purple-100 text-purple-800',
  Delivered: 'bg-emerald-100 text-emerald-800',
  Cancelled: 'bg-rose-100 text-rose-800',
};

export default function AdminOrdersSection({ orders = [], onOrdersChanged, onFeedback }) {
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const filteredOrders = orders.filter((order) => {
    const matchesStatus = statusFilter === 'All' || order.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      order.orderNumber?.toLowerCase().includes(q) ||
      order.customerSnapshot?.fullName?.toLowerCase().includes(q) ||
      order.customerSnapshot?.email?.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const handleStatusChange = async (orderNumber, nextStatus) => {
    if (!nextStatus) return;
    setUpdatingOrderId(orderNumber);
    setErrorMsg('');
    try {
      const res = await api.patch(`/admin/orders/${encodeURIComponent(orderNumber)}/status`, {
        status: nextStatus,
      });
      if (res.data?.success) {
        onFeedback?.(`Order ${orderNumber} updated to ${nextStatus}.`);
        onOrdersChanged?.();
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to update order status.');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {ORDER_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                statusFilter === st
                  ? 'bg-forest text-ivory'
                  : 'bg-white border border-sand/50 text-charcoal-muted hover:text-charcoal'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-taupe absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search order # or customer..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-sand/60 rounded focus:outline-none focus:ring-1 focus:ring-forest"
          />
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="card-architectural bg-white overflow-hidden shadow-subtle border border-sand/40">
        {filteredOrders.length === 0 ? (
          <div className="p-10 text-center text-charcoal-muted text-sm space-y-2">
            <Package className="w-8 h-8 mx-auto text-taupe/60" />
            <p>No orders match the current filter.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-sand/20 border-b border-sand/40 text-taupe uppercase tracking-wider font-semibold">
                <tr>
                  <th className="p-3">Order</th>
                  <th className="p-3">Customer &amp; Delivery</th>
                  <th className="p-3">Purchased Items</th>
                  <th className="p-3">Total &amp; Payment</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Update Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand/30">
                {filteredOrders.map((order) => {
                  const nextOptions = VALID_TRANSITIONS[order.status] || [];
                  return (
                    <tr key={order.id || order.orderNumber} className="hover:bg-sand/5 align-top">
                      <td className="p-3">
                        <span className="font-mono font-semibold text-charcoal block">
                          {order.orderNumber}
                        </span>
                        <span className="text-[11px] text-taupe block mt-0.5">
                          {new Date(order.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </td>

                      <td className="p-3 space-y-0.5 max-w-[200px]">
                        <p className="font-semibold text-charcoal">{order.customerSnapshot?.fullName}</p>
                        <p className="text-charcoal-muted truncate">{order.customerSnapshot?.email}</p>
                        <p className="text-[11px] text-taupe">
                          {order.deliveryAddress?.city}, {order.deliveryAddress?.state} ({order.deliveryAddress?.pinCode})
                        </p>
                      </td>

                      <td className="p-3 space-y-1 max-w-[260px]">
                        {(order.items || []).map((it, idx) => {
                          const opts = it.selectedOptions || {};
                          const summary = [opts.fabric?.name, opts.finish?.name, opts.size?.name]
                            .filter(Boolean)
                            .join(', ');
                          return (
                            <div key={idx} className="text-[11px]">
                              <span className="font-medium text-charcoal">
                                {it.name} ×{it.quantity}
                              </span>
                              {summary && (
                                <span className="block text-charcoal-muted truncate">{summary}</span>
                              )}
                            </div>
                          );
                        })}
                      </td>

                      <td className="p-3 space-y-1">
                        <PriceDisplay amount={order.pricing?.totalAmount || 0} size="sm" className="font-semibold text-charcoal block" />
                        <span className="text-[11px] text-charcoal-muted block">
                          {order.payment?.method} · {order.payment?.status}
                        </span>
                      </td>

                      <td className="p-3">
                        <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${STATUS_BADGE[order.status] || 'bg-sand/30 text-charcoal'}`}>
                          {order.status}
                        </span>
                      </td>

                      <td className="p-3 text-right">
                        {nextOptions.length > 0 ? (
                          <select
                            aria-label={`Update status for ${order.orderNumber}`}
                            value=""
                            disabled={updatingOrderId === order.orderNumber}
                            onChange={(e) => handleStatusChange(order.orderNumber, e.target.value)}
                            className="px-2 py-1 border border-sand rounded bg-white text-xs text-charcoal focus:outline-none focus:ring-1 focus:ring-forest"
                          >
                            <option value="" disabled>
                              Move to...
                            </option>
                            {nextOptions.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-[11px] text-taupe italic">Final</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
