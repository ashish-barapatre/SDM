const express = require('express');
const router = express.Router();
const miscController = require('../controllers/miscController');

router.post('/contact', miscController.submitContact);
router.post('/newsletter', miscController.subscribeNewsletter);

module.exports = router;
