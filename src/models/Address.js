const db = require('../config/database');
const pick = require('../utils/pick');

const EDITABLE_FIELDS = [
  'kladr_code',
  'region',
  'city',
  'street',
  'building',
  'building_ext',
  'full_address'
];

const Address = {
  async findAll() {
    return db('addresses').orderBy('full_address');
  },

  async findById(id) {
    return db('addresses').where('id', id).first();
  },

  async search(query) {
    return db('addresses')
      .where('full_address', 'like', `%${query}%`)
      .orWhere('city', 'like', `%${query}%`)
      .orWhere('street', 'like', `%${query}%`)
      .orWhere('building', 'like', `%${query}%`)
      .limit(50);
  },

  async create(data) {
    return db('addresses').insert({
      kladr_code: data.kladr_code || null,
      region: data.region || null,
      city: data.city || null,
      street: data.street || null,
      building: data.building || null,
      building_ext: data.building_ext || null,
      full_address: data.full_address
    });
  },

  async update(id, data) {
    return db('addresses').where('id', id).update(pick(data, EDITABLE_FIELDS));
  },

  async delete(id) {
    return db('addresses').where('id', id).del();
  }
};

module.exports = Address;
