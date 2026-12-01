const db = require('../config/database');
const bcrypt = require('bcryptjs');
const { ROLE_ID, ACTIVE_REQUEST_STATUSES } = require('../config/constants');

const User = {
  async findAll() {
    return db('users')
      .leftJoin('roles', 'users.role_id', 'roles.id')
      .select('users.*', 'roles.name as role_name')
      .orderBy('users.full_name');
  },

  async findById(id) {
    return db('users')
      .leftJoin('roles', 'users.role_id', 'roles.id')
      .select('users.*', 'roles.name as role_name')
      .where('users.id', id)
      .first();
  },

  async findByUsername(username) {
    return db('users').where('username', username).first();
  },

  async findAvailableMechanics(excludeRequestId = null) {
    return db('users')
      .leftJoin('roles', 'users.role_id', 'roles.id')
      .select('users.*', 'roles.name as role_name')
      .where('users.role_id', ROLE_ID.MECHANIC)
      .where('users.is_active', true)
      .whereNotIn('users.id', function () {
        this.select('requests.mechanic_user_id')
          .from('requests')
          .whereIn('requests.status_id', ACTIVE_REQUEST_STATUSES)
          .whereNotNull('requests.mechanic_user_id');

        if (excludeRequestId) {
          this.where('requests.id', '!=', excludeRequestId);
        }
      })
      .orderBy('users.full_name');
  },

  async create(data) {
    const hash = await bcrypt.hash(data.password, 10);
    return db('users').insert({
      username: data.username,
      password_hash: hash,
      role_id: data.role_id,
      full_name: data.full_name,
      phone: data.phone || null,
      is_active: true
    });
  },

  async update(id, data) {
    const updateData = {};
    if (data.username) updateData.username = data.username;
    if (data.role_id) updateData.role_id = data.role_id;
    if (data.full_name) updateData.full_name = data.full_name;
    if (data.phone !== undefined) updateData.phone = data.phone;
    if (data.password) {
      updateData.password_hash = await bcrypt.hash(data.password, 10);
    }
    return db('users').where('id', id).update(updateData);
  },

  async toggleActive(id) {
    const user = await db('users').where('id', id).first();
    return db('users').where('id', id).update({ is_active: !user.is_active });
  },

  async verifyPassword(user, password) {
    return bcrypt.compare(password, user.password_hash);
  },

  async getRoles() {
    return db('roles').orderBy('id');
  }
};

module.exports = User;
