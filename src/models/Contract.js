const db = require('../config/database');
const pick = require('../utils/pick');

const EDITABLE_FIELDS = [
  'number',
  'date',
  'organization_id',
  'start_date',
  'end_date',
  'is_active',
  'note'
];

const Contract = {
  async findAll() {
    return db('contracts')
      .leftJoin('organizations', 'contracts.organization_id', 'organizations.id')
      .select('contracts.*', 'organizations.name as org_name')
      .orderBy('contracts.created_at', 'desc');
  },

  async findById(id) {
    return db('contracts')
      .leftJoin('organizations', 'contracts.organization_id', 'organizations.id')
      .select('contracts.*', 'organizations.name as org_name')
      .where('contracts.id', id)
      .first();
  },

  async create(data) {
    return db('contracts').insert({
      number: data.number,
      date: data.date || null,
      organization_id: data.organization_id,
      start_date: data.start_date || null,
      end_date: data.end_date || null,
      is_active: data.is_active !== undefined ? data.is_active : true,
      note: data.note || null
    });
  },

  async update(id, data) {
    return db('contracts').where('id', id).update(pick(data, EDITABLE_FIELDS));
  },

  async delete(id) {
    return db('contracts').where('id', id).del();
  }
};

module.exports = Contract;
