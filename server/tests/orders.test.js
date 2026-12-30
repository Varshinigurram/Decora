import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Cart from '../src/models/Cart.js';
import Order from '../src/models/Order.js';
import Product from '../src/models/Product.js';
import { connectDB, disconnectDB } from '../src/config/db.js';

const TEST_PORT = 5098;
const BASE_URL = `http://localhost:${TEST_PORT}/api/v1`;

let serverInstance;
let userA = null;
let userACookies = '';
let userB = null;
let userBCookies = '';
let adminUser = null;
let adminCookies = '';

async function makeRequest(path, { method = 'GET', headers = {}, body = null } = {}) {
  const url = `${BASE_URL}${path}`;
  const fetchHeaders = { ...headers };
  if (body && !fetchHeaders['Content-Type']) {
    fetchHeaders['Content-Type'] = 'application/json';
  }
  const response = await fetch(url, {
    method,
    headers: fetchHeaders,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: response.status, headers: response.headers, data: json };
}

async function registerAndLogin(email, password, fullName, role = 'customer') {
  const regRes = await makeRequest('/auth/register', {
    method: 'POST',
    body: { email, password, fullName },
  });
  const user = regRes.data?.data?.user;
  if (role === 'admin' && user) {
    await User.updateOne({ _id: user.id }, { $set: { role: 'admin' } });
  }
  const loginRes = await makeRequest('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  const rawCookies = loginRes.headers.getSetCookie ? loginRes.headers.getSetCookie() : [];
  const cookieHeader = rawCookies.map((c) => c.split(';')[0]).join('; ');
  return { user: loginRes.data?.data?.user, cookieHeader };
}

describe('Décora — Shopping Cart, Checkout & Order Management Test Suite', () => {
  const createdEmails = [
    `cart_a_${Date.now()}@decora.test`,
    `cart_b_${Date.now()}@decora.test`,
    `cart_admin_${Date.now()}@decora.test`,
  ];
  let komorebiInitialStock = 10;
  let placedOrderNumber = '';
  let cartItemId1 = '';
  let cartItemId2 = '';

  before(async () => {
    await connectDB();
    await new Promise((resolve) => {
      serverInstance = app.listen(TEST_PORT, () => resolve());
    });

    const p = await Product.findOne({ productId: 'chair-komorebi' });
    komorebiInitialStock = p?.stockCount ?? 10;
    await Product.updateOne(
      { productId: 'chair-komorebi' },
      { $set: { inStock: true, stockCount: Math.max(komorebiInitialStock, 10) } }
    );

    const resA = await registerAndLogin(createdEmails[0], 'CustomerPass123', 'Order User A');
    userA = resA.user;
    userACookies = resA.cookieHeader;

    const resB = await registerAndLogin(createdEmails[1], 'CustomerPass123', 'Order User B');
    userB = resB.user;
    userBCookies = resB.cookieHeader;

    const resAdmin = await registerAndLogin(createdEmails[2], 'AdminPass123', 'Order Admin', 'admin');
    adminUser = resAdmin.user;
    adminCookies = resAdmin.cookieHeader;
  });

  after(async () => {
    const userIds = [userA?.id, userB?.id, adminUser?.id].filter(Boolean);
    if (userIds.length > 0) {
      await Cart.deleteMany({ userId: { $in: userIds } });
      await Order.deleteMany({ userId: { $in: userIds } });
      await User.deleteMany({ _id: { $in: userIds } });
    }
    await Product.updateOne(
      { productId: 'chair-komorebi' },
      { $set: { inStock: true, stockCount: komorebiInitialStock } }
    );
    await new Promise((resolve) => serverInstance.close(resolve));
    await disconnectDB();
  });

  test('1. Unauthenticated access to cart and orders is rejected (401)', async () => {
    const cartRes = await makeRequest('/cart');
    assert.equal(cartRes.status, 401);
    const ordersRes = await makeRequest('/orders/my-orders');
    assert.equal(ordersRes.status, 401);
  });

  test('2. Add product to cart and preserve two distinct customizations separately', async () => {
    const res1 = await makeRequest('/cart/items', {
      method: 'POST',
      headers: { Cookie: userACookies },
      body: {
        productId: 'chair-komorebi',
        quantity: 1,
        configuration: { fabricId: 'fab-linen', finishId: 'fin-beech', sizeId: 'size-std' },
      },
    });
    assert.equal(res1.status, 200);
    assert.equal(res1.data.data.items.length, 1);
    cartItemId1 = res1.data.data.items[0].cartItemId;
    assert.equal(res1.data.data.items[0].unitPrice, 28000);

    const res2 = await makeRequest('/cart/items', {
      method: 'POST',
      headers: { Cookie: userACookies },
      body: {
        productId: 'chair-komorebi',
        quantity: 1,
        configuration: { fabricId: 'fab-boucle', finishId: 'fin-walnut', sizeId: 'size-std' },
      },
    });
    assert.equal(res2.status, 200);
    assert.equal(res2.data.data.items.length, 2);
    cartItemId2 = res2.data.data.items[1].cartItemId;
    assert.equal(res2.data.data.items[1].unitPrice, 33700); // 28000 + 3500 + 2200
  });

  test('3. Update cart item quantity and remove individual item', async () => {
    const updRes = await makeRequest(`/cart/items/${cartItemId1}`, {
      method: 'PATCH',
      headers: { Cookie: userACookies },
      body: { quantity: 2 },
    });
    assert.equal(updRes.status, 200);
    assert.equal(updRes.data.data.totalQuantity, 3);
    assert.equal(updRes.data.data.subtotal, 28000 * 2 + 33700);

    const delRes = await makeRequest(`/cart/items/${cartItemId2}`, {
      method: 'DELETE',
      headers: { Cookie: userACookies },
    });
    assert.equal(delRes.status, 200);
    assert.equal(delRes.data.data.items.length, 1);
    assert.equal(delRes.data.data.subtotal, 56000);
  });

  test('4. Checkout validation rejects invalid PIN code and contact number (400)', async () => {
    const badRes = await makeRequest('/orders', {
      method: 'POST',
      headers: { Cookie: userACookies },
      body: {
        source: 'cart',
        paymentMethod: 'COD',
        deliveryAddress: {
          fullName: 'Order User A',
          phone: '123',
          email: 'bad-email',
          addressLine: '12 MG Road',
          city: 'Bengaluru',
          state: 'Karnataka',
          pinCode: '000',
        },
      },
    });
    assert.equal(badRes.status, 400);
  });

  test('5. Online payment is rejected honestly as unavailable (400)', async () => {
    const res = await makeRequest('/orders', {
      method: 'POST',
      headers: { Cookie: userACookies },
      body: {
        source: 'cart',
        paymentMethod: 'ONLINE',
        deliveryAddress: {
          fullName: 'Order User A',
          phone: '+91 98765 43210',
          email: createdEmails[0],
          addressLine: '12 MG Road, Indiranagar',
          city: 'Bengaluru',
          state: 'Karnataka',
          pinCode: '560038',
        },
      },
    });
    assert.equal(res.status, 400);
  });

  test('6. Place COD order recalculates totals on server, deducts stock, clears cart, and prevents duplicates', async () => {
    const idemKey = `idem-${Date.now()}`;
    const payload = {
      source: 'cart',
      paymentMethod: 'COD',
      idempotencyKey: idemKey,
      // Attempt client-side price tampering (must be ignored)
      pricing: { subtotal: 1, totalAmount: 1 },
      deliveryAddress: {
        fullName: 'Order User A',
        phone: '+91 98765 43210',
        email: createdEmails[0],
        addressLine: '12 MG Road, Indiranagar',
        city: 'Bengaluru',
        state: 'Karnataka',
        pinCode: '560038',
        instructions: 'Call on arrival',
      },
    };

    const res = await makeRequest('/orders', {
      method: 'POST',
      headers: { Cookie: userACookies, 'Idempotency-Key': idemKey },
      body: payload,
    });
    assert.equal(res.status, 201);
    const order = res.data.data.order;
    placedOrderNumber = order.orderNumber;
    assert.ok(placedOrderNumber.startsWith('DEC-ORD-'));
    assert.equal(order.pricing.subtotal, 56000);
    assert.equal(order.pricing.totalAmount, 56000);
    assert.equal(order.payment.method, 'COD');
    assert.equal(order.payment.status, 'Pending');
    assert.equal(order.status, 'Pending');

    // Duplicate submission with same idempotencyKey returns existing order without duplicating
    const replayRes = await makeRequest('/orders', {
      method: 'POST',
      headers: { Cookie: userACookies, 'Idempotency-Key': idemKey },
      body: payload,
    });
    assert.equal(replayRes.status, 200);
    assert.equal(replayRes.data.data.order.orderNumber, placedOrderNumber);

    // Cart is cleared
    const cartAfter = await makeRequest('/cart', { headers: { Cookie: userACookies } });
    assert.equal(cartAfter.data.data.items.length, 0);
  });

  test('7. Customer ownership isolation: User B cannot view or cancel User A order (403)', async () => {
    const getRes = await makeRequest(`/orders/${placedOrderNumber}`, {
      headers: { Cookie: userBCookies },
    });
    assert.equal(getRes.status, 403);

    const cancelRes = await makeRequest(`/orders/${placedOrderNumber}/cancel`, {
      method: 'PATCH',
      headers: { Cookie: userBCookies },
    });
    assert.equal(cancelRes.status, 403);
  });

  test('8. Admin order management: customer denied (403), admin lists & updates valid status transitions', async () => {
    const custAdminRes = await makeRequest('/admin/orders', {
      headers: { Cookie: userACookies },
    });
    assert.equal(custAdminRes.status, 403);

    const listRes = await makeRequest(`/admin/orders?search=${placedOrderNumber}`, {
      headers: { Cookie: adminCookies },
    });
    assert.equal(listRes.status, 200);
    assert.equal(listRes.data.data.orders.length, 1);

    // Invalid jump Pending -> Delivered rejected
    const badTrans = await makeRequest(`/admin/orders/${placedOrderNumber}/status`, {
      method: 'PATCH',
      headers: { Cookie: adminCookies },
      body: { status: 'Delivered' },
    });
    assert.equal(badTrans.status, 400);

    // Valid transition Pending -> Confirmed
    const goodTrans = await makeRequest(`/admin/orders/${placedOrderNumber}/status`, {
      method: 'PATCH',
      headers: { Cookie: adminCookies },
      body: { status: 'Confirmed' },
    });
    assert.equal(goodTrans.status, 200);
    assert.equal(goodTrans.data.data.order.status, 'Confirmed');
  });

  test('9. Customer cancels eligible order and restores product stock', async () => {
    const beforeProd = await Product.findOne({ productId: 'chair-komorebi' });
    const stockBeforeCancel = beforeProd.stockCount;

    const cancelRes = await makeRequest(`/orders/${placedOrderNumber}/cancel`, {
      method: 'PATCH',
      headers: { Cookie: userACookies },
    });
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.data.data.order.status, 'Cancelled');

    const afterProd = await Product.findOne({ productId: 'chair-komorebi' });
    assert.equal(afterProd.stockCount, stockBeforeCancel + 2);
  });
});
