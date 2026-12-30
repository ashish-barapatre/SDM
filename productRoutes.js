const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { requireUser } = require('../middleware/auth');

router.get('/', productController.listProducts);
router.get('/compare', productController.compareProducts);
router.get('/categories', productController.listCategories);
router.get('/brands', productController.listBrands);
router.get('/:idOrSlug', productController.getProduct);
router.post('/:id/reviews', requireUser, productController.addReview);

module.exports = router;
