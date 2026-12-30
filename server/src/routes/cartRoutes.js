import { Router } from 'express';
import { cartController } from '../controllers/cartController.js';
import { cartOrderValidators } from '../validators/cartOrderValidators.js';
import { authenticateJWT } from '../middleware/authMiddleware.js';

const router = Router();

// All shopping cart endpoints require authentication
router.use(authenticateJWT);

router.get('/', cartController.getCart);
router.post('/items', cartOrderValidators.validateAddToCart, cartController.addItem);
router.patch('/items/:cartItemId', cartOrderValidators.validateUpdateCartQty, cartController.updateItemQuantity);
router.delete('/items/:cartItemId', cartController.removeItem);
router.delete('/', cartController.clearCart);

export default router;
