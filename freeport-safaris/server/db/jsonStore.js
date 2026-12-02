'use strict';
// Zero-setup file database for local development and demos.
// For production use PostgreSQL / Supabase by setting DATABASE_URL.
const fs = require('fs');
const path = require('path');
const { tables, pick } = require('./schema');

function createJsonStore(file) {
  let data;
  try {
    data = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    data = {};
  }
  for (const t of Object.keys(tables)) data[t] = data[t] || [];

  let writing = Promise.resolve();
  function persist() {
    const snapshot = JSON.stringify(data, null, 2);
    writing = writing.then(async () => {
      await fs.promises.mkdir(path.dirname(file), { recursive: true });
      const tmp = `${file}.tmp`;
      await fs.promises.writeFile(tmp, snapshot);
      await fs.promises.rename(tmp, file);
    }).catch((e) => console.error('[db] write failed', e));
    return writing;
  }

  const clone = (o) => (o ? JSON.parse(JSON.stringify(o)) : null);
  const matches = (row, where = {}) => Object.entries(where).every(([k, v]) => row[k] === v);

  return {
    kind: 'json',
    async init() { await persist(); },
    async all(table, { where, orderBy, desc = false, limit } = {}) {
      let rows = data[table].filter((r) => matches(r, where));
      if (orderBy) {
        rows = rows.slice().sort((a, b) => {
          const x = a[orderBy]; const y = b[orderBy];
          if (x === y) return 0;
          return (x > y ? 1 : -1) * (desc ? -1 : 1);
        });
      }
      if (limit) rows = rows.slice(0, limit);
      return rows.map(clone);
    },
    async get(table, id) { return clone(data[table].find((r) => r.id === id)); },
    async findOne(table, where) { return clone(data[table].find((r) => matches(r, where))); },
    async insert(table, row) {
      const clean = pick(table, row);
      data[table].push(clean);
      await persist();
      return clone(clean);
    },
    async update(table, id, patch) {
      const row = data[table].find((r) => r.id === id);
      if (!row) return null;
      Object.assign(row, pick(table, patch));
      await persist();
      return clone(row);
    },
    async remove(table, id) {
      const before = data[table].length;
      data[table] = data[table].filter((r) => r.id !== id);
      await persist();
      return data[table].length < before;
    },
    async count(table, where) { return data[table].filter((r) => matches(r, where)).length; },
  };
}

module.exports = { createJsonStore };
