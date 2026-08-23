const express = require('express');
const router = express.Router();
const c = require('../controllers/dashboardController');

router.get('/', c.getDashboard);

module.exports = router;
