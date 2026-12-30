const express = require('express');
const router = express.Router();
const cartController = require('../controllers/cartController');
const { requireUser } = require('../middleware/auth');

router.use(requireUser);
router.get('/', cartController.getCart);
router.post('/', cartController.addToCart);
router.post('/sync', cartController.syncCart);
router.put('/:productId', cartController.updateCartItem);
router.delete('/:productId', cartController.removeCartItem);
router.delete('/', cartController.clearCart);

module.exports = router;
