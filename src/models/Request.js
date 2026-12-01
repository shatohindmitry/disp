const db = require('../config/database');
const { REQUEST_STATUS } = require('../config/constants');
const pick = require('../utils/pick');

const EDITABLE_FIELDS = [
  'date',
  'address_id',
  'object_id',
  'organization_id',
  'current_state_id',
  'new_state_id',
  'description',
  'source',
  'mechanic_user_id',
  'note'
];

const RequestModel = {
  async findAll(filters = {}) {
    let query = db('requests')
      .leftJoin('addresses', 'requests.address_id', 'addresses.id')
      .leftJoin('objects', 'requests.object_id', 'objects.id')
      .leftJoin('organizations', 'requests.organization_id', 'organizations.id')
      .leftJoin('users as creator', 'requests.created_by_user_id', 'creator.id')
      .leftJoin('users as mechanic', 'requests.mechanic_user_id', 'mechanic.id')
      .leftJoin('request_statuses', 'requests.status_id', 'request_statuses.id')
      .select(
        'requests.*',
        'addresses.full_address',
        'objects.number as object_number',
        'organizations.name as org_name',
        'creator.full_name as created_by_name',
        'mechanic.full_name as mechanic_name',
        'request_statuses.name as status_name'
      );

    if (filters.status_id) {
      query = query.where('requests.status_id', filters.status_id);
    }
    if (filters.mechanic_user_id) {
      query = query.where('requests.mechanic_user_id', filters.mechanic_user_id);
    }
    if (filters.object_id) {
      query = query.where('requests.object_id', filters.object_id);
    }
    if (filters.date_from) {
      query = query.where('requests.date', '>=', filters.date_from);
    }
    if (filters.date_to) {
      query = query.where('requests.date', '<=', filters.date_to);
    }

    return query.orderBy('requests.created_at', 'desc');
  },

  async findById(id) {
    return db('requests')
      .leftJoin('addresses', 'requests.address_id', 'addresses.id')
      .leftJoin('objects', 'requests.object_id', 'objects.id')
      .leftJoin('organizations', 'requests.organization_id', 'organizations.id')
      .leftJoin('users as creator', 'requests.created_by_user_id', 'creator.id')
      .leftJoin('users as mechanic', 'requests.mechanic_user_id', 'mechanic.id')
      .leftJoin('request_statuses', 'requests.status_id', 'request_statuses.id')
      .leftJoin('object_states as current_state', 'requests.current_state_id', 'current_state.id')
      .leftJoin('object_states as new_state', 'requests.new_state_id', 'new_state.id')
      .leftJoin('object_states as result_state', 'requests.result_state_id', 'result_state.id')
      .select(
        'requests.*',
        'addresses.full_address',
        'objects.number as object_number',
        'objects.id as object_id',
        'organizations.name as org_name',
        'creator.full_name as created_by_name',
        'mechanic.full_name as mechanic_name',
        'request_statuses.name as status_name',
        'current_state.name as current_state_name',
        'new_state.name as new_state_name',
        'result_state.name as result_state_name'
      )
      .where('requests.id', id)
      .first();
  },

  async getFiles(requestId) {
    return db('request_files').where('request_id', requestId).orderBy('uploaded_at', 'desc');
  },

  async getMaterials(requestId) {
    return db('material_usages').where('request_id', requestId);
  },

  async getStatuses() {
    return db('request_statuses').orderBy('id');
  },

  async getNextNumber() {
    const row = await db('requests').max('id as max_id').first();
    const next = (row.max_id || 0) + 1;
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `З-${y}${m}-${String(next).padStart(4, '0')}`;
  },

  async create(data, userId) {
    const number = await this.getNextNumber();
    const [id] = await db('requests').insert({
      number,
      date: data.date || new Date(),
      address_id: data.address_id,
      object_id: data.object_id || null,
      organization_id: data.organization_id || null,
      current_state_id: data.current_state_id || null,
      new_state_id: data.new_state_id || null,
      description: data.description,
      source: data.source || 'phone',
      mechanic_user_id: data.mechanic_user_id || null,
      created_by_user_id: userId,
      status_id: data.mechanic_user_id ? REQUEST_STATUS.ASSIGNED : REQUEST_STATUS.NEW,
      note: data.note || null
    });

    return { id, number };
  },

  async update(id, data) {
    return db('requests').where('id', id).update(pick(data, EDITABLE_FIELDS));
  },

  async assign(id, mechanicUserId) {
    return db('requests').where('id', id).update({
      mechanic_user_id: mechanicUserId,
      status_id: REQUEST_STATUS.ASSIGNED
    });
  },

  async startWork(id) {
    return db('requests').where('id', id).update({ status_id: REQUEST_STATUS.IN_WORK });
  },

  async close(id, resultStateId) {
    return db('requests').where('id', id).update({
      result_state_id: resultStateId || null,
      status_id: REQUEST_STATUS.CLOSED
    });
  },

  async addAction(requestId, action, userId, actionAt = new Date(), targetUserId = null, note = null) {
    return db('request_actions').insert({
      request_id: requestId,
      action,
      action_at: actionAt,
      user_id: userId || null,
      target_user_id: targetUserId || null,
      note
    });
  },

  async getActions(requestId) {
    return db('request_actions')
      .where('request_actions.request_id', requestId)
      .leftJoin('users as u', 'request_actions.user_id', 'u.id')
      .leftJoin('users as target', 'request_actions.target_user_id', 'target.id')
      .select(
        'request_actions.*',
        'u.full_name as user_name',
        'target.full_name as target_name'
      )
      .orderBy('action_at')
      .orderBy('request_actions.id');
  },

  async addFile(requestId, filePath, originalName) {
    return db('request_files').insert({
      request_id: requestId,
      file_path: filePath,
      original_name: originalName
    });
  },

  async addMaterial(requestId, data) {
    return db('material_usages').insert({
      request_id: requestId,
      material_name: data.material_name,
      quantity: data.quantity || null,
      unit: data.unit || null,
      price: data.price || null
    });
  },

  async deleteMaterial(id) {
    return db('material_usages').where('id', id).del();
  },

  async setMechanicWork(requestId, workDescription) {
    return db('requests').where('id', requestId).update({
      work_description: workDescription,
      status_id: REQUEST_STATUS.DONE
    });
  }
};

module.exports = RequestModel;
