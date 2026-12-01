const fs = require('fs');
const db = require('../config/database');

const FIELD_ALIASES = {
  kladr_code: ['kladr_code', 'code', 'код'],
  region: ['region', 'регион'],
  city: ['city', 'город'],
  street: ['street', 'улица'],
  building: ['building', 'дом']
};

function splitLine(line, delimiter) {
  const cells = [];
  let value = '';
  let quoted = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];

    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        value += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === delimiter && !quoted) {
      cells.push(value.trim());
      value = '';
    } else {
      value += char;
    }
  }

  cells.push(value.trim());
  return cells;
}

function parseKladr(content) {
  const lines = content.replace(/^\uFEFF/, '').split(/\r?\n/).filter((line) => line.trim());
  if (lines.length === 0) return [];

  const delimiter = lines[0].includes(';') ? ';' : ',';
  const headers = splitLine(lines[0], delimiter).map((header) => header.toLowerCase().replace(/\s+/g, '_'));
  const columnIndexes = {};

  Object.keys(FIELD_ALIASES).forEach((field) => {
    columnIndexes[field] = headers.findIndex((header) => FIELD_ALIASES[field].includes(header));
  });

  const hasHeader = Object.values(columnIndexes).some((index) => index !== -1);
  const dataLines = hasHeader ? lines.slice(1) : lines;

  return dataLines.map((line) => {
    const cells = splitLine(line, delimiter);
    const get = (field, position) => (hasHeader ? cells[columnIndexes[field]] : cells[position]);
    const region = (get('region', 1) || '').trim();
    const city = (get('city', 2) || '').trim();
    const street = (get('street', 3) || '').trim();
    const building = (get('building', 4) || '').trim();
    const full_address = [region, city, street, building].filter(Boolean).join(', ');

    return {
      kladr_code: (get('kladr_code', 0) || '').trim() || null,
      region: region || null,
      city: city || null,
      street: street || null,
      building: building || null,
      full_address
    };
  }).filter((row) => row.full_address);
}

module.exports = {
  index(req, res) {
    res.render('kladr/index');
  },

  async upload(req, res) {
    if (!req.file) {
      return res.redirect('/kladr');
    }

    try {
      const content = await fs.promises.readFile(req.file.path, 'utf8');
      const rows = parseKladr(content);

      await db.transaction(async (trx) => {
        for (let i = 0; i < rows.length; i += 100) {
          await trx('addresses').insert(rows.slice(i, i + 100));
        }
      });

      res.redirect('/addresses');
    } catch (err) {
      console.error('Ошибка импорта КЛАДР:', err);
      res.status(500).render('error', { message: 'Не удалось импортировать файл КЛАДР' });
    } finally {
      await fs.promises.unlink(req.file.path).catch(() => {});
    }
  },

  async importData(req, res) {
    const { kladr_code, region, city, street, building } = req.body;
    const full_address = [region, city, street, building].filter(Boolean).join(', ');
    if (!full_address) {
      return res.redirect('/kladr');
    }
    await db('addresses').insert({ kladr_code, region, city, street, building, full_address });
    res.redirect('/addresses');
  }
};
