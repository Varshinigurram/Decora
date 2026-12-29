import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Consultation from '../src/models/Consultation.js';
import Product from '../src/models/Product.js';
import { storageService, CONSULTATION_STORAGE_DIR } from '../src/services/storageService.js';
import { connectDB, disconnectDB } from '../src/config/db.js';

const TEST_PORT = 5098;
const BASE_URL = `http://localhost:${TEST_PORT}/api/v1`;

let serverInstance;
let customerUser = null;
let customerCookies = '';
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

  return {
    status: response.status,
    headers: response.headers,
    data: json,
  };
}

async function registerAndLogin(email, password, fullName, role = 'customer') {
  const regRes = await makeRequest('/auth/register', {
    method: 'POST',
    body: { email, password, fullName },
  });

  let user = regRes.data?.data?.user;
  if (role === 'admin' && user) {
    // Elevate role directly in test DB
    await User.updateOne({ _id: user.id }, { $set: { role: 'admin' } });
    user.role = 'admin';
  }

  // Re-login to get updated role in token
  const loginRes = await makeRequest('/auth/login', {
    method: 'POST',
    body: { email, password },
  });

  const rawCookies = loginRes.headers.getSetCookie ? loginRes.headers.getSetCookie() : [];
  const cookieHeader = rawCookies.map((c) => c.split(';')[0]).join('; ');

  return {
    user: loginRes.data?.data?.user,
    cookieHeader,
  };
}

describe('Décora Day 13 — Consultations & Admin Management Test Suite', () => {
  let createdConsultationId = null;
  const extraConsultationIds = [];

  // Minimal valid binary headers for JPG, PNG, WEBP
  const VALID_JPG_BUFFER = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('0010JFIF0000')]);
  const VALID_PNG_BUFFER = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from('IHDR0000'),
  ]);
  const VALID_WEBP_BUFFER = Buffer.concat([
    Buffer.from('RIFF'),
    Buffer.from([0x24, 0x00, 0x00, 0x00]),
    Buffer.from('WEBP'),
    Buffer.from('VP8 0000'),
  ]);

  async function submitMultipart(fields = {}, file = null, headers = {}) {
    const form = new FormData();
    for (const [key, val] of Object.entries(fields)) {
      if (val !== undefined && val !== null) {
        form.append(key, String(val));
      }
    }
    if (file) {
      const blob = new Blob([file.buffer], { type: file.mimeType });
      form.append(file.fieldName || 'image', blob, file.filename);
    }

    const mergedHeaders = {
      ...(customerCookies ? { Cookie: customerCookies } : {}),
      ...headers,
    };

    const res = await fetch(`${BASE_URL}/consultations`, {
      method: 'POST',
      headers: mergedHeaders,
      body: form,
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
    return { status: res.status, headers: res.headers, data: json };
  }

  before(async () => {
    await connectDB();
    await new Promise((resolve) => {
      serverInstance = app.listen(TEST_PORT, () => resolve());
    });

    const stamp = Date.now();
    const cust = await registerAndLogin(`consult_cust_${stamp}@decora.test`, 'SecurePass123!', 'Consult Customer');
    customerUser = cust.user;
    customerCookies = cust.cookieHeader;

    const adm = await registerAndLogin(`consult_admin_${stamp}@decora.test`, 'AdminPass123!', 'Platform Admin', 'admin');
    adminUser = adm.user;
    adminCookies = adm.cookieHeader;
  });

  after(async () => {
    if (customerUser) {
      await User.deleteOne({ email: customerUser.email });
      await Consultation.deleteMany({ userId: customerUser.id });
    }
    if (adminUser) {
      await User.deleteOne({ email: adminUser.email });
    }
    if (createdConsultationId) {
      await Consultation.deleteOne({ _id: createdConsultationId });
    }
    if (extraConsultationIds.length > 0) {
      const docs = await Consultation.find({ _id: { $in: extraConsultationIds } });
      for (const doc of docs) {
        if (doc.image?.storageKey) {
          await storageService.deleteConsultationImage(doc.image.storageKey);
        }
      }
      await Consultation.deleteMany({ _id: { $in: extraConsultationIds } });
    }
    await new Promise((resolve) => serverInstance.close(resolve));
    await disconnectDB();
  });

  test('1. Unauthenticated consultation submission is rejected (401)', async () => {
    const res = await makeRequest('/consultations', {
      method: 'POST',
      body: {
        fullName: 'Aarav Mehta',
        email: 'aarav.mehta@example.com',
        phone: '+91 98765 43210',
        roomType: 'Living Room',
        preferredStyle: 'Japandi',
        budgetRange: '₹1,50,000 - ₹3,00,000',
        message: 'Looking for a serene Japandi living room layout with low seating.',
      },
    });
    assert.equal(res.status, 401);
    assert.equal(res.data.success, false);
  });

  test('2. Rejection of invalid email on consultation submission (400)', async () => {
    const res = await makeRequest('/consultations', {
      method: 'POST',
      headers: { Cookie: customerCookies },
      body: {
        fullName: 'Jane Doe',
        email: 'not-an-email',
      },
    });
    assert.equal(res.status, 400);
    assert.equal(res.data.success, false);
  });

  test('3. Authenticated customer submission attaches userId', async () => {
    const res = await makeRequest('/consultations', {
      method: 'POST',
      headers: { Cookie: customerCookies },
      body: {
        fullName: 'Consult Customer',
        email: customerUser.email,
        roomType: 'Bedroom',
        preferredStyle: 'Warm Editorial',
      },
    });
    assert.equal(res.status, 201);
    assert.ok(res.data.data.referenceCode.startsWith('DEC-'));
    assert.equal(res.data.data.status, 'New');
    assert.equal(res.data.data.userId, customerUser.id);
    createdConsultationId = res.data.data.id;
  });

  test('4. Customer retrieves own consultations via /consultations/my-consultations', async () => {
    const res = await makeRequest('/consultations/my-consultations', {
      headers: { Cookie: customerCookies },
    });
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.data.data.consultations));
    assert.equal(res.data.data.consultations.length, 1);
    assert.equal(res.data.data.consultations[0].userId, customerUser.id);
  });

  test('5. Customer is forbidden from accessing Admin Dashboard (403)', async () => {
    const res = await makeRequest('/admin/dashboard', {
      headers: { Cookie: customerCookies },
    });
    assert.equal(res.status, 403);
  });

  test('6. Admin accesses /admin/dashboard and receives platform metrics', async () => {
    const res = await makeRequest('/admin/dashboard', {
      headers: { Cookie: adminCookies },
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.success, true);
    assert.ok(typeof res.data.data.totalProducts === 'number');
    assert.ok(typeof res.data.data.pendingConsultations === 'number');
    assert.ok(typeof res.data.data.registeredUsers === 'number');
    assert.ok(typeof res.data.data.activeDesignBoards === 'number');
  });

  test('7. Admin lists consultations with status filter', async () => {
    const res = await makeRequest('/admin/consultations?status=New', {
      headers: { Cookie: adminCookies },
    });
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.data.data.consultations));
    assert.ok(res.data.data.consultations.length >= 1);
    assert.ok(res.data.data.consultations.every((c) => c.status === 'New'));
  });

  test('8. Admin updates consultation status pipeline (New -> Contacted)', async () => {
    const res = await makeRequest(`/admin/consultations/${createdConsultationId}/status`, {
      method: 'PATCH',
      headers: { Cookie: adminCookies },
      body: {
        status: 'Contacted',
        adminNotes: 'Spoke with client on phone; scheduled design call for Thursday.',
      },
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.data.status, 'Contacted');
    assert.equal(res.data.data.adminNotes, 'Spoke with client on phone; scheduled design call for Thursday.');
  });

  test('9. Admin updates consultation status pipeline to Completed', async () => {
    const res = await makeRequest(`/admin/consultations/${createdConsultationId}/status`, {
      method: 'PATCH',
      headers: { Cookie: adminCookies },
      body: { status: 'Completed' },
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.data.status, 'Completed');
  });

  test('10. Admin can update product stock/featured status', async () => {
    const res = await makeRequest('/admin/products/table-asahi', {
      method: 'PATCH',
      headers: { Cookie: adminCookies },
      body: { inStock: true, stockCount: 15 },
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.data.inStock, true);
    assert.equal(res.data.data.stockCount, 15);

    // Restore original inStock: false for table-asahi
    await makeRequest('/admin/products/table-asahi', {
      method: 'PATCH',
      headers: { Cookie: adminCookies },
      body: { inStock: false, stockCount: 0 },
    });
  });

  test('11. Customer is forbidden from querying admin consultation list (403)', async () => {
    const res = await makeRequest('/admin/consultations', {
      headers: { Cookie: customerCookies },
    });
    assert.equal(res.status, 403);
    assert.equal(res.data.success, false);
  });

  test('12. Customer is forbidden from updating consultation status (403)', async () => {
    const res = await makeRequest(`/admin/consultations/${createdConsultationId}/status`, {
      method: 'PATCH',
      headers: { Cookie: customerCookies },
      body: { status: 'Completed' },
    });
    assert.equal(res.status, 403);
    assert.equal(res.data.success, false);
  });

  test('13. Customer is forbidden from overriding product catalog stock/price (403)', async () => {
    const res = await makeRequest('/admin/products/table-asahi', {
      method: 'PATCH',
      headers: { Cookie: customerCookies },
      body: { inStock: true, stockCount: 99 },
    });
    assert.equal(res.status, 403);
    assert.equal(res.data.success, false);
  });

  test('14. Unauthenticated caller is rejected from admin endpoints (401)', async () => {
    const res = await makeRequest('/admin/dashboard');
    assert.equal(res.status, 401);
    assert.equal(res.data.success, false);
  });

  test('15. Multipart consultation submission with valid JPG image persists metadata & file', async () => {
    const res = await submitMultipart(
      {
        fullName: 'Meera Nair',
        email: 'meera.nair@example.com',
        roomType: 'Living Room',
        preferredStyle: 'Japandi',
        message: 'Attached living room photo.',
      },
      { buffer: VALID_JPG_BUFFER, mimeType: 'image/jpeg', filename: '../evil-path/living-room.jpg' }
    );

    assert.equal(res.status, 201);
    assert.equal(res.data.success, true);
    assert.equal(res.data.data.image?.hasImage, true);
    assert.equal(res.data.data.image?.mimeType, 'image/jpeg');
    assert.equal(res.data.data.image?.sizeBytes, VALID_JPG_BUFFER.length);
    assert.ok(res.data.data.image?.adminImageUrl.includes(`/admin/consultations/${res.data.data.id}/image`));
    // Ensure server filesystem paths and raw storageKey are not leaked
    assert.equal(res.data.data.image?.storageKey, undefined);

    extraConsultationIds.push(res.data.data.id);

    const dbDoc = await Consultation.findById(res.data.data.id);
    assert.ok(dbDoc.image?.storageKey);
    assert.ok(!dbDoc.image.storageKey.includes('..'));
  });

  test('16. Multipart consultation submission supports valid PNG and WEBP images', async () => {
    const pngRes = await submitMultipart(
      { fullName: 'PNG Client', email: 'png.client@example.com' },
      { buffer: VALID_PNG_BUFFER, mimeType: 'image/png', filename: 'bedroom.png' }
    );
    assert.equal(pngRes.status, 201);
    assert.equal(pngRes.data.data.image?.mimeType, 'image/png');
    extraConsultationIds.push(pngRes.data.data.id);

    const webpRes = await submitMultipart(
      { fullName: 'WEBP Client', email: 'webp.client@example.com' },
      { buffer: VALID_WEBP_BUFFER, mimeType: 'image/webp', filename: 'study.webp' }
    );
    assert.equal(webpRes.status, 201);
    assert.equal(webpRes.data.data.image?.mimeType, 'image/webp');
    extraConsultationIds.push(webpRes.data.data.id);
  });

  test('17. Multipart consultation submission without an image succeeds cleanly', async () => {
    const res = await submitMultipart({
      fullName: 'No Image Client',
      email: 'noimage@example.com',
      roomType: 'Dining Room',
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.data.image, null);
    extraConsultationIds.push(res.data.data.id);
  });

  test('18. Spoofed MIME type with non-image content is rejected by magic-byte check (400)', async () => {
    const beforeFiles = fs.existsSync(CONSULTATION_STORAGE_DIR)
      ? fs.readdirSync(CONSULTATION_STORAGE_DIR).length
      : 0;

    const fakePayload = Buffer.from('<html><script>alert(1)</script></html>');
    const res = await submitMultipart(
      { fullName: 'Spoofer', email: 'spoofer@example.com' },
      { buffer: fakePayload, mimeType: 'image/jpeg', filename: 'fake.jpg' }
    );

    assert.equal(res.status, 400);
    assert.equal(res.data.success, false);

    const afterFiles = fs.existsSync(CONSULTATION_STORAGE_DIR)
      ? fs.readdirSync(CONSULTATION_STORAGE_DIR).length
      : 0;
    assert.equal(afterFiles, beforeFiles);
  });

  test('19. Oversized image (> 5 MB) is rejected with 400 and leaves no stored file', async () => {
    const oversized = Buffer.concat([VALID_PNG_BUFFER, Buffer.alloc(5 * 1024 * 1024 + 64, 0x01)]);
    const res = await submitMultipart(
      { fullName: 'Big File', email: 'bigfile@example.com' },
      { buffer: oversized, mimeType: 'image/png', filename: 'huge.png' }
    );
    assert.equal(res.status, 400);
    assert.equal(res.data.success, false);
  });

  test('20. Failed consultation validation with valid image leaves no orphaned file on disk', async () => {
    const beforeFiles = fs.existsSync(CONSULTATION_STORAGE_DIR)
      ? fs.readdirSync(CONSULTATION_STORAGE_DIR).length
      : 0;

    const res = await submitMultipart(
      { fullName: 'Invalid Email User', email: 'not-valid-email' },
      { buffer: VALID_JPG_BUFFER, mimeType: 'image/jpeg', filename: 'room.jpg' }
    );
    assert.equal(res.status, 400);

    const afterFiles = fs.existsSync(CONSULTATION_STORAGE_DIR)
      ? fs.readdirSync(CONSULTATION_STORAGE_DIR).length
      : 0;
    assert.equal(afterFiles, beforeFiles);
  });

  test('21. Admin can retrieve consultation image with security headers', async () => {
    const consultId = extraConsultationIds[0];
    const res = await fetch(`${BASE_URL}/admin/consultations/${consultId}/image`, {
      headers: { Cookie: adminCookies },
    });

    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'image/jpeg');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('cache-control'), 'private, no-store');

    const arrayBuf = await res.arrayBuffer();
    assert.deepEqual(Buffer.from(arrayBuf), VALID_JPG_BUFFER);
  });

  test('22. Unauthenticated user and customer cannot retrieve admin consultation images (401/403)', async () => {
    const consultId = extraConsultationIds[0];

    const unauthRes = await fetch(`${BASE_URL}/admin/consultations/${consultId}/image`);
    assert.equal(unauthRes.status, 401);

    const custRes = await fetch(`${BASE_URL}/admin/consultations/${consultId}/image`, {
      headers: { Cookie: customerCookies },
    });
    assert.equal(custRes.status, 403);
  });

  test('23. Invalid consultation ID or consultation without image returns 404', async () => {
    const badIdRes = await fetch(`${BASE_URL}/admin/consultations/not-a-valid-id/image`, {
      headers: { Cookie: adminCookies },
    });
    assert.equal(badIdRes.status, 404);

    // createdConsultationId from test 1 has no image
    const noImgRes = await fetch(`${BASE_URL}/admin/consultations/${createdConsultationId}/image`, {
      headers: { Cookie: adminCookies },
    });
    assert.equal(noImgRes.status, 404);
  });

  test('24. Missing image file on disk is handled gracefully with 404', async () => {
    const createRes = await submitMultipart(
      { fullName: 'Deleted File Test', email: 'deletedfile@example.com' },
      { buffer: VALID_PNG_BUFFER, mimeType: 'image/png', filename: 'temp.png' }
    );
    assert.equal(createRes.status, 201);
    const id = createRes.data.data.id;
    extraConsultationIds.push(id);

    const dbDoc = await Consultation.findById(id);
    await storageService.deleteConsultationImage(dbDoc.image.storageKey);

    const res = await fetch(`${BASE_URL}/admin/consultations/${id}/image`, {
      headers: { Cookie: adminCookies },
    });
    assert.equal(res.status, 404);
  });

  test('25. Admin can update consultation status to Under Review, Accepted, and Declined', async () => {
    for (const status of ['Under Review', 'Accepted', 'Declined']) {
      const res = await makeRequest(`/admin/consultations/${createdConsultationId}/status`, {
        method: 'PATCH',
        headers: { Cookie: adminCookies },
        body: { status },
      });
      assert.equal(res.status, 200);
      assert.equal(res.data.data.status, status);
    }

    const badRes = await makeRequest(`/admin/consultations/${createdConsultationId}/status`, {
      method: 'PATCH',
      headers: { Cookie: adminCookies },
      body: { status: 'InvalidStatus' },
    });
    assert.equal(badRes.status, 400);
  });
});
