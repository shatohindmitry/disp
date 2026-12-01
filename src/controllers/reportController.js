const db = require('../config/database');
const { ROLE_ID } = require('../config/constants');
const { applyDateFilter, toMs, formatMinutes } = require('../utils/dateFilter');

module.exports = {
  index(req, res) {
    const canViewReports = ['admin', 'director', 'accountant'].includes(req.session.roleName);
    res.render('reports/index', {
      canViewTime: canViewReports,
      canViewMaterials: canViewReports
    });
  },

  async requests(req, res) {
    const { date_from, date_to, object_id, organization_id, user_id } = req.query;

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

    query = applyDateFilter(query, 'requests.date', date_from, date_to, true);
    if (object_id) query = query.where('requests.object_id', object_id);
    if (organization_id) query = query.where('requests.organization_id', organization_id);
    if (user_id) {
      query = query.where(function () {
        this.where('requests.created_by_user_id', user_id)
          .orWhere('requests.mechanic_user_id', user_id);
      });
    }

    const requests = await query.orderBy('requests.date', 'desc');
    const users = await db('users').where('is_active', true).orderBy('full_name');

    res.render('reports/requests', { requests, filters: req.query, users });
  },

  async worktime(req, res) {
    const { date_from, date_to, object_id, mechanic_user_id, user_id, status_id } = req.query;

    let query = db('requests')
      .leftJoin('objects', 'requests.object_id', 'objects.id')
      .leftJoin('users as creator', 'requests.created_by_user_id', 'creator.id')
      .leftJoin('users as mechanic', 'requests.mechanic_user_id', 'mechanic.id')
      .leftJoin('request_statuses', 'requests.status_id', 'request_statuses.id')
      .select(
        'requests.*',
        'objects.number as object_number',
        'creator.full_name as created_by_name',
        'mechanic.full_name as mechanic_name',
        'request_statuses.name as status_name'
      );

    query = applyDateFilter(query, 'requests.date', date_from, date_to, true);
    if (object_id) query = query.where('requests.object_id', object_id);
    if (mechanic_user_id) query = query.where('requests.mechanic_user_id', mechanic_user_id);
    if (status_id) query = query.where('requests.status_id', status_id);
    if (user_id) {
      query = query.where(function () {
        this.where('requests.created_by_user_id', user_id)
          .orWhere('requests.mechanic_user_id', user_id);
      });
    }

    const requests = await query.orderBy('requests.date', 'desc');
    const ids = requests.map(r => r.id);
    const events = ids.length
      ? await db('object_state_history')
        .whereIn('request_id', ids)
        .select('request_id', 'changed_at', 'reason', 'old_state_id', 'new_state_id')
        .orderBy('changed_at')
      : [];

    const byRequest = new Map();
    for (const event of events) {
      if (!byRequest.has(event.request_id)) byRequest.set(event.request_id, []);
      byRequest.get(event.request_id).push(event);
    }

    const firstEvent = (list, predicate) => list.filter(predicate)
      .sort((a, b) => toMs(a.changed_at) - toMs(b.changed_at))[0] || null;

    const fmtDate = ms => (ms ? new Date(ms).toLocaleString('ru-RU') : '—');
    const records = requests.map(r => {
      const list = byRequest.get(r.id) || [];
      const startEvent = firstEvent(list, e =>
        e.reason === 'Выполнение заявки' && [5, 11].includes(Number(e.new_state_id))
      );
      const startMs = startEvent ? toMs(startEvent.changed_at) : null;
      const closeEvent = startEvent
        ? firstEvent(list, e =>
          e.reason === 'Закрытие заявки'
          && [1, 2].includes(Number(e.new_state_id))
          && toMs(e.changed_at) >= startMs
        )
        : null;
      let endMs = closeEvent ? toMs(closeEvent.changed_at) : null;
      if (!endMs && Number(r.status_id) === 4) endMs = toMs(r.updated_at);

      const workMinutes = startMs && endMs && endMs >= startMs
        ? (endMs - startMs) / 60000
        : null;
      const createdMs = toMs(r.date);
      const updatedMs = toMs(r.updated_at);
      const cycleMinutes = Number(r.status_id) >= 4 && createdMs && updatedMs && updatedMs >= createdMs
        ? (updatedMs - createdMs) / 60000
        : null;

      return {
        ...r,
        startLabel: fmtDate(startMs),
        endLabel: fmtDate(endMs),
        workMinutes,
        workLabel: formatMinutes(workMinutes),
        cycleLabel: formatMinutes(cycleMinutes)
      };
    });

    const durations = records.map(r => r.workMinutes).filter(value => value != null);
    const stats = {
      total: records.length,
      withDuration: durations.length,
      totalLabel: formatMinutes(durations.reduce((sum, value) => sum + value, 0)),
      avgLabel: durations.length
        ? formatMinutes(durations.reduce((sum, value) => sum + value, 0) / durations.length)
        : '—',
      over24h: durations.filter(value => value > 1440).length
    };

    const [users, mechanics, objects, statuses] = await Promise.all([
      db('users').where('is_active', true).orderBy('full_name'),
      db('users').where('role_id', ROLE_ID.MECHANIC).where('is_active', true).orderBy('full_name'),
      db('objects')
        .leftJoin('addresses', 'objects.address_id', 'addresses.id')
        .select('objects.id', 'objects.number', 'addresses.full_address')
        .orderBy('objects.number'),
      db('request_statuses').select('id', 'name').orderBy('id')
    ]);

    res.render('reports/worktime', {
      records, stats, users, mechanics, objects, statuses, filters: req.query
    });
  },

  async time(req, res) {
    const { date_from, date_to, object_id, mechanic_user_id } = req.query;

    let query = db('object_state_history')
      .leftJoin('objects', 'object_state_history.object_id', 'objects.id')
      .leftJoin('users', 'object_state_history.changed_by_user_id', 'users.id')
      .leftJoin('users as mechanic', 'object_state_history.mechanic_user_id', 'mechanic.id')
      .leftJoin('object_states as old', 'object_state_history.old_state_id', 'old.id')
      .leftJoin('object_states as new', 'object_state_history.new_state_id', 'new.id')
      .select(
        'object_state_history.*',
        'objects.number as object_number',
        'users.full_name as user_name',
        'mechanic.full_name as mechanic_name',
        'old.name as old_state_name',
        'new.name as new_state_name'
      );

    query = applyDateFilter(query, 'object_state_history.changed_at', date_from, date_to);
    if (object_id) query = query.where('object_state_history.object_id', object_id);
    if (mechanic_user_id) {
      query = query.where(function () {
        this.where('object_state_history.mechanic_user_id', mechanic_user_id)
          .orWhere(function () {
            // Старые записи, где исполнитель не был сохранён отдельно.
            this.where('object_state_history.changed_by_user_id', mechanic_user_id)
              .whereNull('object_state_history.mechanic_user_id');
          });
      });
    }

    const records = await query.orderBy('object_state_history.changed_at', 'desc');
    const [mechanics, objects] = await Promise.all([
      db('users').where('role_id', ROLE_ID.MECHANIC).where('is_active', true),
      db('objects')
        .leftJoin('addresses', 'objects.address_id', 'addresses.id')
        .select('objects.id', 'objects.number', 'addresses.full_address')
        .orderBy('objects.number')
    ]);

    res.render('reports/time', { records, mechanics, objects, filters: req.query });
  },

  async materials(req, res) {
    const { date_from, date_to, object_id, organization_id, material, request_id } = req.query;

    let query = db('material_usages')
      .leftJoin('requests', 'material_usages.request_id', 'requests.id')
      .leftJoin('objects', 'requests.object_id', 'objects.id')
      .leftJoin('organizations', 'requests.organization_id', 'organizations.id')
      .select(
        'material_usages.*',
        'requests.number as request_number',
        'requests.date as request_date',
        'objects.id as object_id',
        'objects.number as object_number',
        'organizations.name as org_name'
      );

    query = applyDateFilter(query, 'requests.date', date_from, date_to, true);
    if (object_id) query = query.where('requests.object_id', object_id);
    if (organization_id) query = query.where('requests.organization_id', organization_id);
    if (material) {
      const needle = String(material).trim().toLocaleLowerCase('ru-RU');
      const names = await db('material_usages').distinct('material_name').pluck('material_name');
      const matched = names.filter(name =>
        String(name).toLocaleLowerCase('ru-RU').includes(needle)
      );
      query = query.whereIn('material_usages.material_name', matched.length ? matched : ['__none__']);
    }
    if (request_id) query = query.where('material_usages.request_id', request_id);

    const materials = await query.orderBy('requests.date', 'desc');
    const [objects, organizations] = await Promise.all([
      db('objects')
        .leftJoin('addresses', 'objects.address_id', 'addresses.id')
        .select('objects.id', 'objects.number', 'addresses.full_address')
        .orderBy('objects.number'),
      db('organizations').select('id', 'name').orderBy('name')
    ]);

    res.render('reports/materials', { materials, objects, organizations, filters: req.query });
  }
};
