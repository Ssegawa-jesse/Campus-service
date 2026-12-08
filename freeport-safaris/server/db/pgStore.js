'use strict';
// PostgreSQL / Supabase store. Run database/schema.sql once before first start.
const { Pool, types } = require('pg');

// Return DATE columns (travel dates) as plain 'YYYY-MM-DD' text, so time zones can't shift them.
types.setTypeParser(1082, (v) => v);
const { tables, pick } = require('./schema');

function createPgStore(connectionString) {
  const pool = new Pool({
    connectionString,
    ssl: /localhost|127\.0\.0\.1/.test(connectionString) ? false : { rejectUnauthorized: false },
    max: 5,
  });

  const col = (table, c) => {
    if (!tables[table].columns.includes(c)) throw new Error(`Bad column ${table}.${c}`);
    return `"${c}"`;
  };
  const encode = (table, row) => {
    const out = {};
    for (const [k, v] of Object.entries(row)) out[k] = tables[table].json.includes(k) && v != null ? JSON.stringify(v) : v;
    return out;
  };
  const whereSql = (table, where = {}, offset = 0) => {
    const keys = Object.keys(where);
    if (!keys.length) return { sql: '', values: [] };
    return {
      sql: ` WHERE ${keys.map((k, i) => `${col(table, k)} = $${i + 1 + offset}`).join(' AND ')}`,
      values: keys.map((k) => where[k]),
    };
  };
  const norm = (row) => {
    if (!row) return null;
    for (const k of Object.keys(row)) {
      if (row[k] instanceof Date) row[k] = row[k].toISOString();
      if (k === 'price_usd' && row[k] != null) row[k] = Number(row[k]);
    }
    if (row.travel_date && row.travel_date.length > 10) row.travel_date = row.travel_date.slice(0, 10);
    return row;
  };

  return {
    kind: 'postgres',
    async init() { await pool.query('SELECT 1 FROM tours LIMIT 1'); },
    async all(table, { where, orderBy, desc = false, limit } = {}) {
      const w = whereSql(table, where);
      let sql = `SELECT * FROM ${table}${w.sql}`;
      if (orderBy) sql += ` ORDER BY ${col(table, orderBy)} ${desc ? 'DESC' : 'ASC'}`;
      if (limit) sql += ` LIMIT ${Number(limit) | 0}`;
      const { rows } = await pool.query(sql, w.values);
      return rows.map(norm);
    },
    async get(table, id) {
      const { rows } = await pool.query(`SELECT * FROM ${table} WHERE id = $1`, [id]);
      return norm(rows[0]);
    },
    async findOne(table, where) {
      const w = whereSql(table, where);
      const { rows } = await pool.query(`SELECT * FROM ${table}${w.sql} LIMIT 1`, w.values);
      return norm(rows[0]);
    },
    async insert(table, row) {
      const clean = encode(table, pick(table, row));
      const keys = Object.keys(clean);
      const sql = `INSERT INTO ${table} (${keys.map((k) => col(table, k)).join(',')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`;
      const { rows } = await pool.query(sql, keys.map((k) => clean[k]));
      return norm(rows[0]);
    },
    async update(table, id, patch) {
      const clean = encode(table, pick(table, patch));
      delete clean.id;
      const keys = Object.keys(clean);
      if (!keys.length) return this.get(table, id);
      const sql = `UPDATE ${table} SET ${keys.map((k, i) => `${col(table, k)} = $${i + 1}`).join(',')} WHERE id = $${keys.length + 1} RETURNING *`;
      const { rows } = await pool.query(sql, [...keys.map((k) => clean[k]), id]);
      return norm(rows[0]);
    },
    async remove(table, id) {
      const { rowCount } = await pool.query(`DELETE FROM ${table} WHERE id = $1`, [id]);
      return rowCount > 0;
    },
    async count(table, where) {
      const w = whereSql(table, where);
      const { rows } = await pool.query(`SELECT COUNT(*)::int AS n FROM ${table}${w.sql}`, w.values);
      return rows[0].n;
    },
  };
}

module.exports = { createPgStore };
