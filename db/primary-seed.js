const { Pool } = require('pg');

async function seed() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || process.env.PRIMARY_DATABASE_URL,
    ssl: false,
  });

  await pool.query(`
    INSERT INTO users (name, email) VALUES
      ('Alice Johnson', 'alice@example.com'),
      ('Bob Smith', 'bob@example.com'),
      ('Charlie Brown', 'charlie@example.com')
    ON CONFLICT (email) DO NOTHING
  `);

  await pool.query(`
    INSERT INTO orders (user_id, product, amount, status) VALUES
      (1, 'Widget Pro', 29.99, 'completed'),
      (1, 'Gadget X', 49.99, 'pending'),
      (2, 'Widget Basic', 9.99, 'completed'),
      (3, 'Gadget X', 49.99, 'shipped')
    ON CONFLICT DO NOTHING
  `);

  console.log('Primary database seeded');
  await pool.end();
}

seed().catch(e => { console.error('Seed failed:', e.message); process.exit(1); });
