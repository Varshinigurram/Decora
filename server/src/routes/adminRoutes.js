import { Router } from 'express';
import { adminController } from '../controllers/adminController.js';
import { consultationValidators } from '../validators/consultationValidators.js';
import { cartOrderValidators } from '../validators/cartOrderValidators.js';
import { authenticateJWT } from '../middleware/authMiddleware.js';
import { requireAdmin } from '../middleware/roleMiddleware.js';
import { uploadOfferImage, uploadProductImage } from '../middleware/uploadMiddleware.js';

const router = Router();

// All admin routes strictly enforce authentication + admin role authorization
router.use(authenticateJWT, requireAdmin);

router.get('/dashboard', adminController.getDashboardStats);
router.get('/consultations', adminController.getConsultations);
router.get('/consultations/:id/image', adminController.getConsultationImage);
router.patch('/consultations/:id/status', consultationValidators.validateStatusUpdate, adminController.updateConsultationStatus);

router.get('/products', adminController.getProducts);
router.patch('/products/:id', adminController.updateProduct);
router.put('/products/:id', adminController.updateProduct);
router.post('/products/:id/images', uploadProductImage, adminController.uploadProductImage);
router.patch('/products/:id/images/primary', adminController.setPrimaryProductImage);
router.delete('/products/:id/images', adminController.removeProductImage);

// Offers Management
router.get('/offers', adminController.getOffers);
router.post('/offers', uploadOfferImage, adminController.createOffer);
router.put('/offers/:id', uploadOfferImage, adminController.updateOffer);
router.patch('/offers/:id/status', adminController.updateOfferStatus);
router.post('/offers/:id/image', uploadOfferImage, adminController.uploadOfferImage);
router.delete('/offers/:id/image', adminController.removeOfferImage);
router.delete('/offers/:id', adminController.deleteOffer);

// Order Management
router.get('/orders', adminController.getOrders);
router.patch('/orders/:id/status', cartOrderValidators.validateAdminOrderStatus, adminController.updateOrderStatus);

export default router;
