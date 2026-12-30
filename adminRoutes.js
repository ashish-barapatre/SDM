const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { requireAdmin } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

router.post('/login', adminController.adminLogin);
router.post('/logout', adminController.adminLogout);

router.use(requireAdmin);
router.get('/me', adminController.adminMe);
router.get('/stats', adminController.getDashboardStats);

router.post('/upload', upload.single('image'), adminController.uploadProductImage);
router.post('/products', upload.single('image'), adminController.createProduct);
router.put('/products/:id', upload.single('image'), adminController.updateProduct);
router.delete('/products/:id', adminController.deleteProduct);

router.post('/categories', adminController.createCategory);
router.delete('/categories/:id', adminController.deleteCategory);

router.post('/brands', adminController.createBrand);
router.delete('/brands/:id', adminController.deleteBrand);

router.get('/orders', adminController.listAllOrders);
router.put('/orders/:id/status', adminController.updateOrderStatus);

router.get('/users', adminController.listUsers);
router.get('/reviews', adminController.listAllReviews);
router.delete('/reviews/:id', adminController.deleteReview);

module.exports = router;
