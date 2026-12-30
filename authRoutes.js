const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { requireUser } = require('../middleware/auth');

router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/logout', authController.logout);

router.get('/profile', requireUser, authController.getProfile);
router.put('/profile', requireUser, authController.updateProfile);
router.put('/password', requireUser, authController.changePassword);

router.post('/addresses', requireUser, authController.addAddress);
router.delete('/addresses/:id', requireUser, authController.deleteAddress);
router.put('/addresses/:id/default', requireUser, authController.setDefaultAddress);

module.exports = router;
