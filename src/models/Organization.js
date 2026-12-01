const db = require('../config/database');
const pick = require('../utils/pick');

const EDITABLE_FIELDS = ['code', 'name', 'full_name', 'inn', 'kpp', 'note'];

const Organization = {
  async findAll() {
    return db('organizations').orderBy('name');
  },

  async findById(id) {
    return db('organizations').where('id', id).first();
  },

  async create(data) {
    return db('organizations').insert({
      code: data.code || null,
      name: data.name,
      full_name: data.full_name || null,
      inn: data.inn || null,
      kpp: data.kpp || null,
      note: data.note || null
    });
  },

  async update(id, data) {
    return db('organizations').where('id', id).update(pick(data, EDITABLE_FIELDS));
  },

  async delete(id) {
    return db('organizations').where('id', id).del();
  }
};

module.exports = Organization;
