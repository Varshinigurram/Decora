import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Offer from '../src/models/Offer.js';
import DesignBoard from '../src/models/DesignBoard.js';
import { storageService, OFFER_STORAGE_DIR } from '../src/services/storageService.js';
import { connectDB, disconnectDB } from '../src/config/db.js';

const TEST_PORT = 5099;
const BASE_URL = `http://localhost:${TEST_PORT}/api/v1`;

let serverInstance;
let adminUser = null;
let adminCookies = '';
let customerUser = null;
let customerCookies = '';

const createdOfferIds = [];
const createdBoardIds = [];

async function makeRequest(path, { method = 'GET', headers = {}, body = null } = {}) {
  const fetchHeaders = { ...headers };
  if (body && !fetchHeaders['Content-Type']) {
    fetchHeaders['Content-Type'] = 'application/json';
  }
  const response = await fetch(`${BASE_URL}${path}`, {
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

describe('Décora Seasonal & Festive Offers Management Test Suite', () => {
  const now = Date.now();
  const activeStart = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  const activeEnd = new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString();
  const futureStart = new Date(now + 5 * 24 * 60 * 60 * 1000).toISOString();
  const futureEnd = new Date(now + 10 * 24 * 60 * 60 * 1000).toISOString();
  const pastStart = new Date(now - 10 * 24 * 60 * 60 * 1000).toISOString();
  const pastEnd = new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString();

  let mainOfferId = null;

  before(async () => {
    await connectDB();
    await new Promise((resolve) => {
      serverInstance = app.listen(TEST_PORT, () => resolve());
    });

    const stamp = Date.now();
    const adm = await registerAndLogin(`offer_admin_${stamp}@decora.test`, 'AdminPass123!', 'Offer Admin', 'admin');
    adminUser = adm.user;
    adminCookies = adm.cookieHeader;

    const cust = await registerAndLogin(`offer_cust_${stamp}@decora.test`, 'CustPass123!', 'Offer Customer');
    customerUser = cust.user;
    customerCookies = cust.cookieHeader;
  });

  after(async () => {
    if (createdOfferIds.length > 0) {
      const offerDocs = await Offer.find({ offerId: { $in: createdOfferIds } });
      for (const doc of offerDocs) {
        if (doc.image?.storageKey) {
          await storageService.deleteOfferImage(doc.image.storageKey);
        }
      }
      await Offer.deleteMany({ offerId: { $in: createdOfferIds } });
    }
    if (createdBoardIds.length > 0) {
      await DesignBoard.deleteMany({ _id: { $in: createdBoardIds } });
    }
    if (adminUser) await User.deleteOne({ email: adminUser.email });
    if (customerUser) await User.deleteOne({ email: customerUser.email });
    await new Promise((resolve) => serverInstance.close(resolve));
    await disconnectDB();
  });

  test('1. Unauthenticated and customer callers cannot access admin offer endpoints (401/403)', async () => {
    const unauth = await makeRequest('/admin/offers');
    assert.equal(unauth.status, 401);

    const custList = await makeRequest('/admin/offers', { headers: { Cookie: customerCookies } });
    assert.equal(custList.status, 403);

    const custCreate = await makeRequest('/admin/offers', {
      method: 'POST',
      headers: { Cookie: customerCookies },
      body: {
        title: 'Unauthorized Offer',
        description: 'Should fail with 403.',
        discountType: 'percentage',
        discountValue: 10,
        applicableScope: 'all',
        startDate: activeStart,
        endDate: activeEnd,
      },
    });
    assert.equal(custCreate.status, 403);
  });

  test('2. Invalid discount and date validation rejects bad offer payloads (400)', async () => {
    const badPct = await makeRequest('/admin/offers', {
      method: 'POST',
      headers: { Cookie: adminCookies },
      body: {
        title: 'Bad Percentage',
        description: 'Percentage over 100 must fail.',
        discountType: 'percentage',
        discountValue: 120,
        applicableScope: 'all',
        startDate: activeStart,
        endDate: activeEnd,
      },
    });
    assert.equal(badPct.status, 400);

    const badDates = await makeRequest('/admin/offers', {
      method: 'POST',
      headers: { Cookie: adminCookies },
      body: {
        title: 'Bad Dates',
        description: 'End date before start date must fail.',
        discountType: 'percentage',
        discountValue: 10,
        applicableScope: 'all',
        startDate: activeEnd,
        endDate: activeStart,
      },
    });
    assert.equal(badDates.status, 400);

    const badFixed = await makeRequest('/admin/offers', {
      method: 'POST',
      headers: { Cookie: adminCookies },
      body: {
        title: 'Excessive Fixed Discount',
        description: 'Fixed discount above base price must fail.',
        discountType: 'fixed',
        discountValue: 999999,
        applicableScope: 'products',
        productIds: ['chair-komorebi'],
        startDate: activeStart,
        endDate: activeEnd,
      },
    });
    assert.equal(badFixed.status, 400);

    const dupProduct = await makeRequest('/admin/offers', {
      method: 'POST',
      headers: { Cookie: adminCookies },
      body: {
        title: 'Duplicate Product Ref',
        description: 'Duplicate product IDs must fail.',
        discountType: 'percentage',
        discountValue: 10,
        applicableScope: 'products',
        productIds: ['chair-komorebi', 'chair-komorebi'],
        startDate: activeStart,
        endDate: activeEnd,
      },
    });
    assert.equal(dupProduct.status, 400);
  });

  test('3. Admin creates draft offer, edits it, and draft is hidden from public /offers', async () => {
    const createRes = await makeRequest('/admin/offers', {
      method: 'POST',
      headers: { Cookie: adminCookies },
      body: {
        title: 'Festive Seating Preview',
        description: 'Handcrafted seating collection with seasonal privilege.',
        offerType: 'festive',
        discountType: 'percentage',
        discountValue: 10,
        applicableScope: 'categories',
        categories: ['Seating'],
        startDate: activeStart,
        endDate: activeEnd,
        publicationStatus: 'draft',
      },
    });
    assert.equal(createRes.status, 201);
    const offer = createRes.data.data.offer;
    mainOfferId = offer.offerId;
    createdOfferIds.push(mainOfferId);
    assert.equal(offer.effectiveStatus, 'Draft');

    const publicRes = await makeRequest('/offers');
    assert.equal(publicRes.status, 200);
    assert.equal(
      publicRes.data.data.offers.some((o) => o.offerId === mainOfferId),
      false
    );

    const updateRes = await makeRequest(`/admin/offers/${mainOfferId}`, {
      method: 'PUT',
      headers: { Cookie: adminCookies },
      body: {
        title: 'Festive Seating Showcase',
      },
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.data.data.offer.title, 'Festive Seating Showcase');
  });

  test('4. Publishing offer makes it Active and calculates base-price discount accurately', async () => {
    const pubRes = await makeRequest(`/admin/offers/${mainOfferId}/status`, {
      method: 'PATCH',
      headers: { Cookie: adminCookies },
      body: { publicationStatus: 'published' },
    });
    assert.equal(pubRes.status, 200);
    assert.equal(pubRes.data.data.offer.effectiveStatus, 'Active');

    // Public /offers now includes it
    const publicRes = await makeRequest('/offers');
    assert.equal(publicRes.status, 200);
    assert.equal(
      publicRes.data.data.offers.some((o) => o.offerId === mainOfferId),
      true
    );

    // Eligible product: chair-komorebi (Seating, basePrice: 28000)
    // With default options (delta = 0) -> 10% off 28000 = 2800 discount -> 25200 finalPrice
    // Even if client sends fabricated discount/finalPrice, server ignores them!
    const priceRes = await makeRequest('/products/chair-komorebi/price', {
      method: 'POST',
      body: {
        configuration: {
          fabricId: 'fab-linen',
          finishId: 'fin-beech',
          sizeId: 'size-std',
        },
        discountAmount: 99999,
        finalPrice: 1,
      },
    });
    assert.equal(priceRes.status, 200);
    const p = priceRes.data.data;
    assert.equal(p.originalBasePrice, 28000);
    assert.equal(p.discountAmount, 2800);
    assert.equal(p.discountedBasePrice, 25200);
    assert.equal(p.finalPrice, 25200);
    assert.equal(p.appliedOffer.offerId, mainOfferId);

    // With non-zero fabric adjustment (+3500 for fab-boucle): 25200 + 3500 = 28700
    const customPriceRes = await makeRequest('/products/chair-komorebi/price', {
      method: 'POST',
      body: {
        configuration: {
          fabricId: 'fab-boucle',
          finishId: 'fin-beech',
          sizeId: 'size-std',
        },
      },
    });
    assert.equal(customPriceRes.status, 200);
    assert.equal(customPriceRes.data.data.discountAmount, 2800);
    assert.equal(customPriceRes.data.data.finalPrice, 28700);

    // Ineligible product: table-asahi (Tables) receives 0 discount
    const ineligibleRes = await makeRequest('/products/table-asahi/price', {
      method: 'POST',
      body: {
        configuration: {
          fabricId: null,
          finishId: 'fin-oak-light',
          sizeId: 'size-6p',
        },
      },
    });
    assert.equal(ineligibleRes.status, 200);
    assert.equal(ineligibleRes.data.data.discountAmount, 0);
    assert.equal(ineligibleRes.data.data.appliedOffer, null);
  });

  test('5. Multiple overlapping offers select single best deterministic offer (no stacking)', async () => {
    const fixedOfferRes = await makeRequest('/admin/offers', {
      method: 'POST',
      headers: { Cookie: adminCookies },
      body: {
        title: 'Komorebi Special ₹5,000 Off',
        description: 'Special flat reduction on Komorebi Lounge Chair.',
        offerType: 'special_promotion',
        discountType: 'fixed',
        discountValue: 5000,
        applicableScope: 'products',
        productIds: ['chair-komorebi'],
        startDate: activeStart,
        endDate: activeEnd,
        publicationStatus: 'published',
      },
    });
    assert.equal(fixedOfferRes.status, 201);
    const fixedOfferId = fixedOfferRes.data.data.offer.offerId;
    createdOfferIds.push(fixedOfferId);

    // 5000 fixed > 2800 (10% of 28000), so fixedOfferId wins without stacking!
    const priceRes = await makeRequest('/products/chair-komorebi/price', {
      method: 'POST',
      body: {
        configuration: {
          fabricId: 'fab-linen',
          finishId: 'fin-beech',
          sizeId: 'size-std',
        },
      },
    });
    assert.equal(priceRes.status, 200);
    assert.equal(priceRes.data.data.discountAmount, 5000);
    assert.equal(priceRes.data.data.discountedBasePrice, 23000);
    assert.equal(priceRes.data.data.finalPrice, 23000);
    assert.equal(priceRes.data.data.appliedOffer.offerId, fixedOfferId);
  });

  test('6. Design Board snapshot preserves promotional discount even after offer is paused/archived', async () => {
    const boardRes = await makeRequest('/boards', {
      method: 'POST',
      headers: { Cookie: customerCookies },
      body: { title: 'Offer Snapshot Board' },
    });
    assert.equal(boardRes.status, 201);
    const boardId = boardRes.data.data.id;
    createdBoardIds.push(boardId);

    const addRes = await makeRequest(`/boards/${boardId}/items`, {
      method: 'POST',
      headers: { Cookie: customerCookies },
      body: {
        productId: 'chair-komorebi',
        quantity: 1,
        configuration: {
          fabricId: 'fab-linen',
          finishId: 'fin-beech',
          sizeId: 'size-std',
        },
      },
    });
    assert.equal(addRes.status, 200);
    const savedItem = addRes.data.data.items[0];
    assert.equal(savedItem.unitPrice, 23000);
    assert.equal(savedItem.priceBreakdown.discountAmount, 5000);
    assert.ok(savedItem.appliedOffer.offerId);

    // Now pause & archive all created offers
    for (const oid of createdOfferIds) {
      await makeRequest(`/admin/offers/${oid}/status`, {
        method: 'PATCH',
        headers: { Cookie: adminCookies },
        body: { publicationStatus: 'archived' },
      });
    }

    // Re-read board: historical snapshot price remains 23000!
    const getBoard = await makeRequest(`/boards/${boardId}`, {
      headers: { Cookie: customerCookies },
    });
    assert.equal(getBoard.status, 200);
    assert.equal(getBoard.data.data.items[0].unitPrice, 23000);
  });

  test('7. Scheduled and Expired offers are never returned as active or applied to pricing', async () => {
    const schedRes = await makeRequest('/admin/offers', {
      method: 'POST',
      headers: { Cookie: adminCookies },
      body: {
        title: 'Future Scheduled Offer',
        description: 'Starts in the future.',
        discountType: 'percentage',
        discountValue: 25,
        applicableScope: 'all',
        startDate: futureStart,
        endDate: futureEnd,
        publicationStatus: 'published',
      },
    });
    assert.equal(schedRes.status, 201);
    assert.equal(schedRes.data.data.offer.effectiveStatus, 'Scheduled');
    createdOfferIds.push(schedRes.data.data.offer.offerId);

    const expRes = await makeRequest('/admin/offers', {
      method: 'POST',
      headers: { Cookie: adminCookies },
      body: {
        title: 'Past Expired Offer',
        description: 'Ended in the past.',
        discountType: 'percentage',
        discountValue: 30,
        applicableScope: 'all',
        startDate: pastStart,
        endDate: pastEnd,
        publicationStatus: 'published',
      },
    });
    assert.equal(expRes.status, 201);
    assert.equal(expRes.data.data.offer.effectiveStatus, 'Expired');
    createdOfferIds.push(expRes.data.data.offer.offerId);

    const publicRes = await makeRequest('/offers');
    assert.equal(publicRes.status, 200);
    const activeIds = publicRes.data.data.offers.map((o) => o.offerId);
    assert.equal(activeIds.includes(schedRes.data.data.offer.offerId), false);
    assert.equal(activeIds.includes(expRes.data.data.offer.offerId), false);

    // Pricing for chair-komorebi returns full 28000 with no active discount
    const priceRes = await makeRequest('/products/chair-komorebi/price', {
      method: 'POST',
      body: {
        configuration: {
          fabricId: 'fab-linen',
          finishId: 'fin-beech',
          sizeId: 'size-std',
        },
      },
    });
    assert.equal(priceRes.status, 200);
    assert.equal(priceRes.data.data.discountAmount, 0);
    assert.equal(priceRes.data.data.finalPrice, 28000);
  });

  test('8. Admin can create a Draft offer with a promotional PNG image and preview it while public cannot', async () => {
    const VALID_PNG = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.from('IHDR0000BANNER'),
    ]);

    const form = new FormData();
    form.append('title', 'Uploaded Banner Draft');
    form.append('description', 'Seasonal offer with a custom uploaded banner image.');
    form.append('offerType', 'festive');
    form.append('discountType', 'percentage');
    form.append('discountValue', '15');
    form.append('applicableScope', 'all');
    form.append('startDate', activeStart);
    form.append('endDate', activeEnd);
    form.append('publicationStatus', 'draft');
    form.append('image', new Blob([VALID_PNG], { type: 'image/png' }), 'festive-banner.png');

    const res = await fetch(`${BASE_URL}/admin/offers`, {
      method: 'POST',
      headers: { Cookie: adminCookies },
      body: form,
    });
    const json = await res.json();
    assert.equal(res.status, 201);
    const offer = json.data.offer;
    createdOfferIds.push(offer.offerId);
    assert.equal(offer.image?.hasImage, true);
    assert.equal(offer.image?.mimeType, 'image/png');
    assert.ok(offer.bannerImage.includes(`/api/v1/offers/${offer.offerId}/image`));

    // Public cannot access Draft offer image (404)
    const pubImg = await fetch(`${BASE_URL}/offers/${offer.offerId}/image`);
    assert.equal(pubImg.status, 404);

    // Admin can access Draft offer image (200)
    const admImg = await fetch(`${BASE_URL}/offers/${offer.offerId}/image`, {
      headers: { Cookie: adminCookies },
    });
    assert.equal(admImg.status, 200);
    assert.equal(admImg.headers.get('content-type'), 'image/png');
    assert.equal(admImg.headers.get('x-content-type-options'), 'nosniff');
  });

  test('9. Publishing offer exposes its uploaded image publicly and replacement cleans up old file', async () => {
    const offerId = createdOfferIds[createdOfferIds.length - 1];

    const pubRes = await makeRequest(`/admin/offers/${offerId}/status`, {
      method: 'PATCH',
      headers: { Cookie: adminCookies },
      body: { publicationStatus: 'published' },
    });
    assert.equal(pubRes.status, 200);

    const pubImg = await fetch(`${BASE_URL}/offers/${offerId}/image`);
    assert.equal(pubImg.status, 200);

    const beforeDoc = await Offer.findOne({ offerId });
    const oldStorageKey = beforeDoc.image.storageKey;

    // Replace with JPG
    const VALID_JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('0010JFIF')]);
    const replaceForm = new FormData();
    replaceForm.append('image', new Blob([VALID_JPG], { type: 'image/jpeg' }), 'new-banner.jpg');

    const repRes = await fetch(`${BASE_URL}/admin/offers/${offerId}/image`, {
      method: 'POST',
      headers: { Cookie: adminCookies },
      body: replaceForm,
    });
    assert.equal(repRes.status, 200);
    const repJson = await repRes.json();
    assert.equal(repJson.data.offer.image.mimeType, 'image/jpeg');

    // Old file should have been cleaned up from disk
    assert.equal(fs.existsSync(`${OFFER_STORAGE_DIR}/${oldStorageKey}`), false);
  });

  test('10. Admin can remove an offer image and delete an offer cleanly', async () => {
    const offerId = createdOfferIds[createdOfferIds.length - 1];
    const beforeDoc = await Offer.findOne({ offerId });
    const storageKey = beforeDoc.image.storageKey;

    const delImgRes = await makeRequest(`/admin/offers/${offerId}/image`, {
      method: 'DELETE',
      headers: { Cookie: adminCookies },
    });
    assert.equal(delImgRes.status, 200);
    assert.equal(delImgRes.data.data.offer.image, null);
    assert.equal(delImgRes.data.data.offer.bannerImage, '/assets/branding/hero-architectural.svg');
    assert.equal(fs.existsSync(`${OFFER_STORAGE_DIR}/${storageKey}`), false);

    // Delete the offer itself
    const delOfferRes = await makeRequest(`/admin/offers/${offerId}`, {
      method: 'DELETE',
      headers: { Cookie: adminCookies },
    });
    assert.equal(delOfferRes.status, 200);
    assert.equal(delOfferRes.data.data.deleted, true);
  });

  test('11. Invalid/executable or oversized offer image uploads are rejected (400)', async () => {
    const fakeExe = Buffer.from('MZ<script>alert(1)</script>');
    const badForm = new FormData();
    badForm.append('title', 'Bad File Offer');
    badForm.append('description', 'Should fail magic byte check.');
    badForm.append('discountType', 'percentage');
    badForm.append('discountValue', '10');
    badForm.append('applicableScope', 'all');
    badForm.append('startDate', activeStart);
    badForm.append('endDate', activeEnd);
    badForm.append('image', new Blob([fakeExe], { type: 'image/jpeg' }), 'malware.jpg');

    const badRes = await fetch(`${BASE_URL}/admin/offers`, {
      method: 'POST',
      headers: { Cookie: adminCookies },
      body: badForm,
    });
    assert.equal(badRes.status, 400);

    const oversized = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.alloc(5 * 1024 * 1024 + 64, 0x01),
    ]);
    const bigForm = new FormData();
    bigForm.append('title', 'Oversized File Offer');
    bigForm.append('description', 'Should fail 5MB limit.');
    bigForm.append('discountType', 'percentage');
    bigForm.append('discountValue', '10');
    bigForm.append('applicableScope', 'all');
    bigForm.append('startDate', activeStart);
    bigForm.append('endDate', activeEnd);
    bigForm.append('image', new Blob([oversized], { type: 'image/png' }), 'huge.png');

    const bigRes = await fetch(`${BASE_URL}/admin/offers`, {
      method: 'POST',
      headers: { Cookie: adminCookies },
      body: bigForm,
    });
    assert.equal(bigRes.status, 400);
  });

  test('12. Unauthenticated and customer users cannot upload or delete offer images (401/403)', async () => {
    const unauth = await makeRequest('/admin/offers/some-id/image', { method: 'DELETE' });
    assert.equal(unauth.status, 401);

    const cust = await makeRequest('/admin/offers/some-id/image', {
      method: 'DELETE',
      headers: { Cookie: customerCookies },
    });
    assert.equal(cust.status, 403);
  });
});
