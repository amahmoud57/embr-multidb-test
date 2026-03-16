const { Pool } = require('pg');

async function seed() {
  const pool = new Pool({
    connectionString: process.env.ANALYTICS_DATABASE_URL,
    ssl: false,
  });

  await pool.query(`
    INSERT INTO events (event_type, payload) VALUES
      ('page_view', '{"page": "/", "referrer": "google.com"}'),
      ('page_view', '{"page": "/products", "referrer": "/"}'),
      ('purchase', '{"product": "Widget Pro", "amount": 29.99}'),
      ('signup', '{"method": "email"}'),
      ('page_view', '{"page": "/checkout", "referrer": "/products"}'),
      ('purchase', '{"product": "Gadget X", "amount": 49.99}')
  `);

  console.log('Analytics database seeded');
  await pool.end();
}

seed().catch(e => { console.error('Seed failed:', e.message); process.exit(1); });
