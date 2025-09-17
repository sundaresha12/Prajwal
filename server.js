// Minimal Node.js + Express server to serve the SPA and expose basic APIs
const path = require('path');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// Serve static files from project root
const publicDir = __dirname;
app.use(express.static(publicDir));

// Health check
app.get('/api/ping', (_req, res) => res.json({ ok: true }));

// Mock forecast endpoint
app.post('/api/forecast', (req, res) => {
  const { horizon_hours = 24, peakRate = 0.25, offPeakRate = 0.15 } = req.body || {};
  const data = [];
  for (let i = 0; i < horizon_hours; i++) {
    const hour = i % 24;
    const demand = 1.2 * (hour >= 16 && hour < 20 ? 1.3 : (hour >= 22 || hour < 6) ? 0.9 : 1.0);
    const rate = hour >= 16 && hour < 20 ? peakRate : offPeakRate;
    data.push({ label: `${hour}:00`, demand: Number(demand.toFixed(3)), cost: Number((demand * rate).toFixed(3)) });
  }
  res.json({ forecast: data });
});

// SPA fallback: catch-all for any GET route and serve index.html
// Use a RegExp to avoid path-to-regexp string parsing issues in Express 5
app.get(/.*/, (_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));

 
