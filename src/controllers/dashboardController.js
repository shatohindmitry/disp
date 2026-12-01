const db = require('../config/database');
const { ACTIVE_REQUEST_STATUSES, ROLE_ID } = require('../config/constants');
const { applyDateFilter } = require('../utils/dateFilter');

module.exports = {
  async index(req, res) {
    const { date_from, date_to, mechanic_user_id, status_id } = req.query;

    let requestsQuery = db('requests')
      .leftJoin('request_statuses', 'requests.status_id', 'request_statuses.id')
      .leftJoin('users as mechanic', 'requests.mechanic_user_id', 'mechanic.id')
      .leftJoin('objects', 'requests.object_id', 'objects.id')
      .select(
        'requests.*',
        'request_statuses.name as status_name',
        'mechanic.full_name as mechanic_name',
        'objects.id as object_id',
        'objects.number as object_number'
      );

    requestsQuery = applyDateFilter(requestsQuery, 'requests.date', date_from, date_to, true);
    if (mechanic_user_id) requestsQuery = requestsQuery.where('requests.mechanic_user_id', mechanic_user_id);
    if (status_id) requestsQuery = requestsQuery.where('requests.status_id', status_id);

    const [
      activeRequestsCount,
      mechanicsCount,
      objectsCount,
      requests,
      mechanicUsers,
      statuses
    ] = await Promise.all([
      db('requests').whereIn('status_id', ACTIVE_REQUEST_STATUSES).count('* as count').first(),
      db('users').where('role_id', ROLE_ID.MECHANIC).where('is_active', true).count('* as count').first(),
      db('objects').count('* as count').first(),
      requestsQuery.orderBy('requests.date', 'desc'),
      db('users').where('role_id', ROLE_ID.MECHANIC).where('is_active', true).orderBy('full_name'),
      db('request_statuses').orderBy('id')
    ]);

    res.render('dashboard/index', {
      activeRequests: activeRequestsCount.count,
      mechanics: mechanicsCount.count,
      objects: objectsCount.count,
      requests,
      mechanicUsers,
      statuses,
      filters: req.query
    });
  }
};
