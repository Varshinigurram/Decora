import api from './api';

export const orderService = {
  async createOrder({ source = 'cart', buyNowItem = null, deliveryAddress, paymentMethod = 'COD', idempotencyKey }) {
    const res = await api.post(
      '/orders',
      {
        source,
        buyNowItem,
        deliveryAddress,
        paymentMethod,
        idempotencyKey,
      },
      {
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      }
    );
    return res.data?.data?.order;
  },

  async getMyOrders() {
    const res = await api.get('/orders/my-orders');
    return res.data?.data?.orders || [];
  },

  async getOrderById(idOrNumber) {
    const res = await api.get(`/orders/${encodeURIComponent(idOrNumber)}`);
    return res.data?.data?.order;
  },

  async cancelOrder(idOrNumber) {
    const res = await api.patch(`/orders/${encodeURIComponent(idOrNumber)}/cancel`);
    return res.data?.data?.order;
  },
};

export default orderService;
