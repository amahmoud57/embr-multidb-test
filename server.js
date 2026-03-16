const express = require('express');
const { Pool } = require('pg');

const app = express();
app.use(express.json());

// Connect to primary database (users/orders)
const primaryPool = new Pool({
  connectionString: process.env.DATABASE_URL || process.env.PRIMARY_DATABASE_URL,
  ssl: false,
});

// Connect to analytics database (events/metrics)
const analyticsPool = new Pool({
  connectionString: process.env.ANALYTICS_DATABASE_URL,
  ssl: false,
});

app.get('/health', async (req, res) => {
  const result = { status: 'healthy', databases: {} };
  try {
    await primaryPool.query('SELECT 1');
    result.databases.primary = 'connected';
  } catch (e) {
    result.databases.primary = 'disconnected';
    result.status = 'degraded';
  }
  try {
    await analyticsPool.query('SELECT 1');
    result.databases.analytics = 'connected';
  } catch (e) {
    result.databases.analytics = 'disconnected';
    result.status = 'degraded';
  }
  res.json(result);
});

// Primary DB - Users
app.get('/api/users', async (req, res) => {
  try {
    const { rows } = await primaryPool.query('SELECT * FROM users ORDER BY id');
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/users', async (req, res) => {
  try {
    const { name, email } = req.body;
    const { rows } = await primaryPool.query(
      'INSERT INTO users (name, email) VALUES ($1, $2) RETURNING *',
      [name, email]
    );
    res.status(201).json(rows[0]);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Primary DB - Orders
app.get('/api/orders', async (req, res) => {
  try {
    const { rows } = await primaryPool.query(
      `SELECT o.*, u.name as user_name
       FROM orders o JOIN users u ON o.user_id = u.id
       ORDER BY o.created_at DESC`
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Analytics DB - Events
app.get('/api/events', async (req, res) => {
  try {
    const { rows } = await analyticsPool.query('SELECT * FROM events ORDER BY created_at DESC LIMIT 50');
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/events', async (req, res) => {
  try {
    const { event_type, payload } = req.body;
    const { rows } = await analyticsPool.query(
      'INSERT INTO events (event_type, payload) VALUES ($1, $2) RETURNING *',
      [event_type, JSON.stringify(payload || {})]
    );
    res.status(201).json(rows[0]);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Analytics DB - Metrics summary
app.get('/api/metrics', async (req, res) => {
  try {
    const { rows } = await analyticsPool.query(
      `SELECT event_type, COUNT(*) as count
       FROM events
       GROUP BY event_type
       ORDER BY count DESC`
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Info endpoint
app.get('/api/db/info', async (req, res) => {
  const info = {
    primaryUrl: process.env.DATABASE_URL ? '***configured***' : (process.env.PRIMARY_DATABASE_URL ? '***configured***' : 'not set'),
    analyticsUrl: process.env.ANALYTICS_DATABASE_URL ? '***configured***' : 'not set',
  };
  try {
    const primary = await primaryPool.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public'");
    info.primaryTables = primary.rows.map(r => r.tablename);
  } catch (e) { info.primaryError = e.message; }
  try {
    const analytics = await analyticsPool.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public'");
    info.analyticsTables = analytics.rows.map(r => r.tablename);
  } catch (e) { info.analyticsError = e.message; }
  res.json(info);
});

app.get('/', (req, res) => {
  res.send('<h1>Embr Multi-Database Test App</h1><p>Primary DB: users + orders</p><p>Analytics DB: events + metrics</p><p><a href="/health">Health</a> | <a href="/api/db/info">DB Info</a></p>');
});

const port = process.env.PORT || 3000;
app.listen(port, '0.0.0.0', () => {
  console.log(`Multi-DB test app listening on port ${port}`);
});
