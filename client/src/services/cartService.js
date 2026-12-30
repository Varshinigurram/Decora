import api from './api';

export const cartService = {
  async getCart() {
    const res = await api.get('/cart');
    return res.data?.data;
  },

  async addItem({ productId, quantity = 1, configuration = {} }) {
    const res = await api.post('/cart/items', {
      productId,
      quantity,
      configuration,
    });
    return res.data?.data;
  },

  async updateItemQuantity(cartItemId, quantity) {
    const res = await api.patch(`/cart/items/${cartItemId}`, { quantity });
    return res.data?.data;
  },

  async removeItem(cartItemId) {
    const res = await api.delete(`/cart/items/${cartItemId}`);
    return res.data?.data;
  },

  async clearCart() {
    const res = await api.delete('/cart');
    return res.data?.data;
  },
};

export default cartService;
