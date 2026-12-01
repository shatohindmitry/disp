require('dotenv').config();

const migrations = { directory: './migrations' };

function afterCreate(connection, done) {
  const client = process.env.DB_CLIENT || 'sqlite3';

  if (client === 'better-sqlite3') {
    try {
      connection.pragma('journal_mode = WAL');
      connection.pragma('foreign_keys = ON');
      done();
    } catch (err) {
      done(err);
    }
    return;
  }

  if (client === 'sqlite3') {
    connection.run('PRAGMA journal_mode = WAL', (err) => {
      if (err) return done(err);
      connection.run('PRAGMA foreign_keys = ON', done);
    });
    return;
  }

  done();
}

const sqlite = {
  client: process.env.DB_CLIENT || 'sqlite3',
  connection: {
    filename: process.env.DB_FILENAME || './database/disp.db'
  },
  useNullAsDefault: true,
  migrations,
  pool: { afterCreate }
};

const postgres = {
  client: 'pg',
  connection: process.env.DATABASE_URL || {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'disp'
  },
  migrations
};

const config = process.env.DB_CLIENT === 'pg' ? postgres : sqlite;

module.exports = {
  development: config,
  test: config,
  production: config
};
