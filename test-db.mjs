import pg from 'pg';

const { Client } = pg;

const client = new Client({
  host: '127.0.0.1',
  port: 5432,
  user: 'chat',
  password: 'chat',
  database: 'chat_app'
});

try {
  await client.connect();
  console.log('Connected successfully');
  const res = await client.query('SELECT 1');
  console.log('Query result:', res.rows);
} catch (err) {
  console.error('Connection error:', err.message);
  console.error('Full error:', err);
  process.exit(1);
} finally {
  await client.end();
}
