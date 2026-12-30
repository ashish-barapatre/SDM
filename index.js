const fs = require('fs');
const path = require('path');

const isPostgres = Boolean(process.env.DATABASE_URL);

let sqliteDb = null;
let pgPool = null;

function getSqliteDb() {
  if (sqliteDb) return sqliteDb;
  const { DatabaseSync } = require('node:sqlite');
  const dbPath = path.resolve(process.cwd(), process.env.SQLITE_PATH || './data/ab_laptops.sqlite');
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  sqliteDb = new DatabaseSync(dbPath);
  sqliteDb.exec('PRAGMA foreign_keys = ON;');
  sqliteDb.exec('PRAGMA journal_mode = WAL;');
  return sqliteDb;
}

function getPgPool() {
  if (pgPool) return pgPool;
  const { Pool } = require('pg');
  const isLocal = process.env.DATABASE_URL.includes('localhost') || process.env.DATABASE_URL.includes('127.0.0.1');
  pgPool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: 10,
  });
  return pgPool;
}

function convertPlaceholders(sql) {
  let idx = 0;
  return sql.replace(/\?/g, () => `$${++idx}`);
}

async function query(sql, params = [], client = null) {
  if (isPostgres) {
    const pgSql = convertPlaceholders(sql);
    const executor = client || getPgPool();
    const res = await executor.query(pgSql, params);
    return {
      rows: res.rows,
      rowCount: res.rowCount,
      lastInsertId: res.rows && res.rows[0] && res.rows[0].id !== undefined ? res.rows[0].id : null,
    };
  }

  const db = getSqliteDb();
  const trimmed = sql.trim().toUpperCase();
  if (trimmed.startsWith('SELECT') || trimmed.startsWith('PRAGMA') || trimmed.startsWith('WITH')) {
    const stmt = db.prepare(sql);
    const rows = stmt.all(...params);
    return { rows, rowCount: rows.length, lastInsertId: null };
  }

  const stmt = db.prepare(sql);
  const info = stmt.run(...params);
  return {
    rows: [],
    rowCount: info.changes,
    lastInsertId: Number(info.lastInsertRowid || 0),
  };
}

async function get(sql, params = [], client = null) {
  const res = await query(sql, params, client);
  return res.rows[0] || null;
}

async function all(sql, params = [], client = null) {
  const res = await query(sql, params, client);
  return res.rows;
}

async function run(sql, params = [], client = null) {
  if (isPostgres) {
    const trimmed = sql.trim();
    const isInsert = /^INSERT\s+/i.test(trimmed);
    const hasReturning = /\bRETURNING\b/i.test(trimmed);
    const finalSql = isInsert && !hasReturning ? `${trimmed} RETURNING id` : trimmed;
    const res = await query(finalSql, params, client);
    return {
      changes: res.rowCount,
      lastInsertId: res.lastInsertId,
    };
  }
  const res = await query(sql, params, client);
  return {
    changes: res.rowCount,
    lastInsertId: res.lastInsertId,
  };
}

async function execRaw(sql) {
  if (isPostgres) {
    await getPgPool().query(sql);
    return;
  }
  getSqliteDb().exec(sql);
}

async function transaction(fn) {
  if (isPostgres) {
    const client = await getPgPool().connect();
    try {
      await client.query('BEGIN');
      const tx = {
        query: (s, p) => query(s, p, client),
        get: (s, p) => get(s, p, client),
        all: (s, p) => all(s, p, client),
        run: (s, p) => run(s, p, client),
      };
      const result = await fn(tx);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  const db = getSqliteDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    const tx = {
      query: (s, p) => query(s, p),
      get: (s, p) => get(s, p),
      all: (s, p) => all(s, p),
      run: (s, p) => run(s, p),
    };
    const result = await fn(tx);
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

module.exports = {
  isPostgres,
  query,
  get,
  all,
  run,
  execRaw,
  transaction,
};
