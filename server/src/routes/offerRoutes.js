import { Router } from 'express';
import { offerController } from '../controllers/offerController.js';

const router = Router();

router.get('/', offerController.getActiveOffers);
router.get('/:id', offerController.getActiveOfferById);

export default router;
