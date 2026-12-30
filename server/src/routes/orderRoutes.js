import { Router } from 'express';
import { orderController } from '../controllers/orderController.js';
import { cartOrderValidators } from '../validators/cartOrderValidators.js';
import { authenticateJWT } from '../middleware/authMiddleware.js';

const router = Router();

// All order endpoints require authentication
router.use(authenticateJWT);

router.post('/', cartOrderValidators.validateCreateOrder, orderController.createOrder);
router.get('/my-orders', orderController.getMyOrders);
router.get('/:id', orderController.getOrderById);
router.patch('/:id/cancel', orderController.cancelOrder);

export default router;
