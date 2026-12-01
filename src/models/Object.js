const db = require('../config/database');
const { OBJECT_STATE } = require('../config/constants');
const pick = require('../utils/pick');

const EDITABLE_FIELDS = [
  'number',
  'object_type_id',
  'address_id',
  'organization_id',
  'contract_id',
  'manufacture_date',
  'verification_date',
  'note'
];

const ObjectModel = {
  async findAll() {
    return db('objects')
      .leftJoin('object_types', 'objects.object_type_id', 'object_types.id')
      .leftJoin('addresses', 'objects.address_id', 'addresses.id')
      .leftJoin('organizations', 'objects.organization_id', 'organizations.id')
      .leftJoin('object_states', 'objects.state_id', 'object_states.id')
      .select(
        'objects.*',
        'object_types.name as type_name',
        'addresses.full_address',
        'organizations.name as org_name',
        'object_states.name as state_name'
      )
      .orderBy('objects.number');
  },

  async findById(id) {
    return db('objects')
      .leftJoin('object_types', 'objects.object_type_id', 'object_types.id')
      .leftJoin('addresses', 'objects.address_id', 'addresses.id')
      .leftJoin('organizations', 'objects.organization_id', 'organizations.id')
      .leftJoin('object_states', 'objects.state_id', 'object_states.id')
      .select(
        'objects.*',
        'object_types.name as type_name',
        'addresses.full_address',
        'organizations.name as org_name',
        'object_states.name as state_name'
      )
      .where('objects.id', id)
      .first();
  },

  async create(data) {
    return db('objects').insert({
      number: data.number,
      object_type_id: data.object_type_id,
      address_id: data.address_id,
      organization_id: data.organization_id,
      contract_id: data.contract_id || null,
      manufacture_date: data.manufacture_date || null,
      verification_date: data.verification_date || null,
      state_id: data.state_id || OBJECT_STATE.OK,
      note: data.note || null
    });
  },

  async update(id, data) {
    return db('objects').where('id', id).update(pick(data, EDITABLE_FIELDS));
  },

  async updateState(id, stateId, userId, reason, comment, mechanicUserId = null, requestId = null) {
    const obj = await db('objects').where('id', id).first();
    const oldStateId = obj.state_id;

    await db('objects').where('id', id).update({ state_id: stateId });

    await db('object_state_history').insert({
      object_id: id,
      request_id: requestId,
      old_state_id: oldStateId,
      new_state_id: stateId,
      changed_by_user_id: userId,
      mechanic_user_id: mechanicUserId,
      reason: reason || null,
      comment: comment || null
    });

    return { oldStateId, newStateId: stateId };
  },

  async getHistory(objectId, filters = {}) {
    const { applyDateFilter } = require('../utils/dateFilter');
    let query = db('object_state_history')
      .leftJoin('object_states as old', 'object_state_history.old_state_id', 'old.id')
      .leftJoin('object_states as new', 'object_state_history.new_state_id', 'new.id')
      .leftJoin('users', 'object_state_history.changed_by_user_id', 'users.id')
      .leftJoin('requests', 'object_state_history.request_id', 'requests.id')
      .select(
        'object_state_history.*',
        'old.name as old_state_name',
        'new.name as new_state_name',
        'users.full_name as changed_by_name',
        'requests.number as request_number'
      )
      .where('object_state_history.object_id', objectId);

    query = applyDateFilter(query, 'object_state_history.changed_at', filters.date_from, filters.date_to);
    if (filters.request_id) query = query.where('object_state_history.request_id', filters.request_id);

    return query.orderBy('object_state_history.changed_at', 'desc');
  },

  async delete(id) {
    return db('objects').where('id', id).del();
  },

  async getTypes() {
    return db('object_types').orderBy('name');
  },

  async getStates() {
    return db('object_states').orderBy('id');
  }
};

module.exports = ObjectModel;
