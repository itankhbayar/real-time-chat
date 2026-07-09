const { Client } = require('pg');

const client = new Client({
  host: '127.0.0.1',
  port: 5432,
  user: 'chat',
  password: 'chat',
  database: 'chat_app'
});

client.connect((err) => {
  if (err) {
    console.error('Connection error:', err.message);
    console.error('Full error:', err);
    process.exit(1);
  } else {
    console.log('Connected successfully');
    client.query('SELECT 1', (err, res) => {
      if (err) {
        console.error('Query error:', err);
      } else {
        console.log('Query result:', res.rows);
      }
      client.end();
    });
  }
});
