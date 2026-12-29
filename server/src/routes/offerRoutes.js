import { Router } from 'express';
import { offerController } from '../controllers/offerController.js';
import { optionalAuthenticateJWT } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', offerController.getActiveOffers);
router.get('/:id/image', optionalAuthenticateJWT, offerController.getOfferImage);
router.get('/:id', offerController.getActiveOfferById);

export default router;
