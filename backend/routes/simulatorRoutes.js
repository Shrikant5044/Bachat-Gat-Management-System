const express = require('express');
const router = express.Router();
const simulatorController = require('../controllers/simulatorController');

router.post('/', simulatorController.simulateLoan);

module.exports = router;
