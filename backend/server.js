const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve frontend
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// API Routes
app.use('/api/dashboard', require('./routes/dashboardRoutes'));
app.use('/api/members', require('./routes/memberRoutes'));
app.use('/api/savings', require('./routes/savingsRoutes'));
app.use('/api/loans', require('./routes/loanRoutes'));
app.use('/api/repayments', require('./routes/repaymentRoutes'));
app.use('/api/meetings', require('./routes/meetingRoutes'));
app.use('/api/attendance', require('./routes/attendanceRoutes'));
app.use('/api/group-fund', require('./routes/groupFundRoutes'));
app.use('/api/reports', require('./routes/reportRoutes'));
app.use('/api/system', require('./routes/systemRoutes'));
app.use('/api/simulator', require('./routes/simulatorRoutes'));

// Start server
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
