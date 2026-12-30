const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { requireUser } = require('../middleware/auth');

router.use(requireUser);
router.post('/', orderController.createOrder);
router.get('/', orderController.getUserOrders);
router.get('/:orderNumber', orderController.getOrderByNumber);
router.post('/:id/cancel', orderController.cancelOrder);

module.exports = router;
