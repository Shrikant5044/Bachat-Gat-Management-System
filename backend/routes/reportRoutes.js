const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');

router.get('/member-savings', reportController.getMemberSavings);
router.get('/loan-remaining', reportController.getLoanRemaining);
router.get('/attendance', reportController.getAttendancePercentage);
router.get('/monthly-savings', reportController.getMonthlySavings);
router.get('/top-borrowers', reportController.getTopBorrowers);

module.exports = router;
