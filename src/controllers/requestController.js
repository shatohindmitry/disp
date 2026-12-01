const RequestModel = require('../models/Request');
const User = require('../models/User');
const ObjectModel = require('../models/Object');
const Address = require('../models/Address');
const Organization = require('../models/Organization');
const { REQUEST_STATUS } = require('../config/constants');
const { toMs, formatMinutes } = require('../utils/dateFilter');

const ACTION_LABELS = {
  received: 'Поступила заявка',
  accepted: 'Принял заявку',
  assigned: 'Назначен исполнитель',
  accepted_by_mechanic: 'Принял к исполнению',
  started: 'Начал работу',
  finished: 'Закончил работу',
  closed: 'Закрыл заявку',
  cancelled: 'Отменена'
};

const EMPTY_INT_FIELDS = [
  'address_id',
  'object_id',
  'organization_id',
  'mechanic_user_id',
  'current_state_id',
  'new_state_id'
];

function normalizeEmptyIntFields(data) {
  // В SELECT нужен NULL.
  EMPTY_INT_FIELDS.forEach((field) => {
    if (data[field] === '') data[field] = null;
  });
}

const FINAL_STATUSES = [REQUEST_STATUS.CLOSED, REQUEST_STATUS.CANCELLED];

function isOpen(request) {
  return !FINAL_STATUSES.includes(Number(request.status_id));
}

function canManage(req, request) {
  if (!isOpen(request)) return false;

  const roleName = req.session.roleName;
  if (['admin', 'dispatcher', 'director'].includes(roleName)) return true;

  return roleName === 'mechanic'
    && request.mechanic_user_id === req.session.userId;
}

function canEdit(req, request) {
  const roleName = req.session.roleName;
  if (roleName === 'admin') return true;
  if (['dispatcher', 'director'].includes(roleName)) return isOpen(request);
  return false;
}

function deny(res) {
  return res.status(403).render('error', { message: 'Доступ запрещён' });
}

function notFound(res) {
  return res.status(404).render('error', { message: 'Заявка не найдена' });
}

module.exports = {
  async list(req, res) {
    const roleName = req.session.roleName;
    const filters = {};

    if (req.query.status_id) filters.status_id = req.query.status_id;
    if (req.query.date_from) filters.date_from = req.query.date_from;
    if (req.query.date_to) filters.date_to = req.query.date_to;

    if (roleName === 'mechanic') {
      filters.mechanic_user_id = req.session.userId;
    }

    const requests = await RequestModel.findAll(filters);
    const statuses = await RequestModel.getStatuses();

    res.render('requests/list', { requests, statuses, filters });
  },

  async newForm(req, res) {
    const [statuses, objects, addresses, organizations, mechanics, states] = await Promise.all([
      RequestModel.getStatuses(),
      ObjectModel.findAll(),
      Address.findAll(),
      Organization.findAll(),
      User.findAvailableMechanics(),
      ObjectModel.getStates()
    ]);

    res.render('requests/form', {
      request: {}, statuses, objects, addresses, organizations, mechanics, states,
      title: 'Новая заявка'
    });
  },

  async create(req, res) {
    const data = req.body;
    normalizeEmptyIntFields(data);

    const result = await RequestModel.create(data, req.session.userId);

    await RequestModel.addAction(result.id, 'received', req.session.userId, data.date || new Date(), null, data.description);
    await RequestModel.addAction(result.id, 'accepted', req.session.userId, new Date(), null, 'Заявка зарегистрирована диспетчером');

    const newStateNum = data.new_state_id ? Number(data.new_state_id) : null;
    if (data.object_id && newStateNum) {
      await ObjectModel.updateState(
        Number(data.object_id),
        newStateNum,
        req.session.userId,
        'Заявка',
        data.description,
        null,
        result.id
      );
    }

    if (data.mechanic_user_id) {
      await RequestModel.addAction(result.id, 'assigned', req.session.userId, new Date(), Number(data.mechanic_user_id));
    }

    res.redirect(`/requests/${result.id}`);
  },

  async show(req, res) {
    const request = await RequestModel.findById(req.params.id);
    if (!request) return notFound(res);

    const [files, materials, mechanics, states, rawActions] = await Promise.all([
      RequestModel.getFiles(req.params.id),
      RequestModel.getMaterials(req.params.id),
      User.findAvailableMechanics(req.params.id),
      ObjectModel.getStates(),
      RequestModel.getActions(req.params.id)
    ]);

    const receivedAction = rawActions.find(a => a.action === 'received');
    const receivedMs = receivedAction ? toMs(receivedAction.action_at) : toMs(request.date);
    const actions = rawActions.map((a) => {
      const at = toMs(a.action_at);
      return {
        ...a,
        label: ACTION_LABELS[a.action] || a.action,
        timeLabel: at ? new Date(at).toLocaleString('ru-RU') : '—',
        offsetLabel: at && receivedMs && at >= receivedMs
          ? formatMinutes((at - receivedMs) / 60000)
          : '—'
      };
    });

    const eventAt = action => {
      const found = actions.find(a => a.action === action);
      return found ? toMs(found.action_at) : null;
    };
    const startedMs = eventAt('started');
    const finishedMs = eventAt('finished');
    const closedMs = eventAt('closed');
    const workMinutes = startedMs && finishedMs && finishedMs >= startedMs
      ? (finishedMs - startedMs) / 60000
      : null;
    const cycleMinutes = receivedMs && closedMs && closedMs >= receivedMs
      ? (closedMs - receivedMs) / 60000
      : null;

    const timeline = {
      workLabel: formatMinutes(workMinutes),
      cycleLabel: formatMinutes(cycleMinutes)
    };

    res.render('requests/show', {
      request, files, materials, mechanics, states, actions, timeline,
      actionLabels: ACTION_LABELS,
      canEdit: canEdit(req, request),
      canManage: canManage(req, request)
    });
  },

  async editForm(req, res) {
    const request = await RequestModel.findById(req.params.id);
    if (!request) return notFound(res);
    if (!canEdit(req, request)) return deny(res);

    const [statuses, objects, addresses, organizations, mechanics, states] = await Promise.all([
      RequestModel.getStatuses(),
      ObjectModel.findAll(),
      Address.findAll(),
      Organization.findAll(),
      User.findAvailableMechanics(req.params.id),
      ObjectModel.getStates()
    ]);

    res.render('requests/form', {
      request, statuses, objects, addresses, organizations, mechanics, states,
      title: 'Редактировать заявку'
    });
  },

  async update(req, res) {
    const request = await RequestModel.findById(req.params.id);
    if (!request) return notFound(res);
    if (!canEdit(req, request)) return deny(res);

    const data = req.body;
    normalizeEmptyIntFields(data);

    const newStateNum = data.new_state_id ? Number(data.new_state_id) : null;
    if (data.object_id && newStateNum && Number(request.new_state_id) !== newStateNum) {
      await ObjectModel.updateState(
        Number(data.object_id),
        newStateNum,
        req.session.userId,
        'Редактирование заявки',
        data.description || request.description,
        null,
        Number(req.params.id)
      );
    }

    await RequestModel.update(req.params.id, data);
    res.redirect(`/requests/${req.params.id}`);
  },

  async assign(req, res) {
    const request = await RequestModel.findById(req.params.id);
    if (!request) return notFound(res);
    if (!isOpen(request)) return deny(res);

    const { mechanic_user_id } = req.body;
    await RequestModel.assign(req.params.id, mechanic_user_id);
    await RequestModel.addAction(req.params.id, 'assigned', req.session.userId, new Date(), Number(mechanic_user_id));
    res.redirect(`/requests/${req.params.id}`);
  },

  async acceptWork(req, res) {
    const request = await RequestModel.findById(req.params.id);
    if (!request) return notFound(res);
    if (!isOpen(request)) return deny(res);
    if (req.session.roleName !== 'mechanic'
      || Number(request.mechanic_user_id) !== Number(req.session.userId)) {
      return deny(res);
    }

    const actions = await RequestModel.getActions(req.params.id);
    if (!actions.some(a => a.action === 'accepted_by_mechanic')) {
      await RequestModel.addAction(req.params.id, 'accepted_by_mechanic', req.session.userId);
    }
    res.redirect(`/requests/${req.params.id}`);
  },

  async startWork(req, res) {
    const request = await RequestModel.findById(req.params.id);
    if (!request) return notFound(res);
    if (!isOpen(request)) return deny(res);
    if (req.session.roleName !== 'mechanic'
      || Number(request.mechanic_user_id) !== Number(req.session.userId)) {
      return deny(res);
    }

    const actions = await RequestModel.getActions(req.params.id);
    if (!actions.some(a => a.action === 'accepted_by_mechanic')) {
      await RequestModel.addAction(req.params.id, 'accepted_by_mechanic', req.session.userId);
    }
    await RequestModel.startWork(req.params.id);
    if (!actions.some(a => a.action === 'started')) {
      await RequestModel.addAction(req.params.id, 'started', req.session.userId);
    }
    res.redirect(`/requests/${req.params.id}`);
  },

  async close(req, res) {
    const request = await RequestModel.findById(req.params.id);
    if (!request) return notFound(res);
    if (!canManage(req, request)) return deny(res);

    const workDescription = req.body.work_description;

    if (req.session.roleName === 'mechanic') {
      if (workDescription) {
        await RequestModel.setMechanicWork(req.params.id, workDescription);
      }
      const actions = await RequestModel.getActions(req.params.id);
      if (!actions.some(a => a.action === 'accepted_by_mechanic')) {
        await RequestModel.addAction(req.params.id, 'accepted_by_mechanic', req.session.userId);
      }
      if (!actions.some(a => a.action === 'started')) {
        await RequestModel.addAction(req.params.id, 'started', req.session.userId);
      }
      await RequestModel.addAction(req.params.id, 'finished', req.session.userId, new Date(), null, workDescription || null);
      return res.redirect(`/requests/${req.params.id}`);
    }

    const resultStateId = req.body.result_state_id;
    if (request.object_id && !resultStateId) {
      return res.status(400).render('error', { message: 'Укажите новое состояние объекта' });
    }

    if (workDescription) {
      await RequestModel.setMechanicWork(req.params.id, workDescription);
    }

    const closeAt = new Date();
    await RequestModel.close(req.params.id, resultStateId || null);
    await RequestModel.addAction(req.params.id, 'closed', req.session.userId, closeAt, request.mechanic_user_id || null, workDescription || null);

    if (request.object_id && resultStateId) {
      await ObjectModel.updateState(
        request.object_id,
        Number(resultStateId),
        req.session.userId,
        'Закрытие заявки',
        workDescription || request.description,
        request.mechanic_user_id,
        request.id
      );
    }

    res.redirect(`/requests/${req.params.id}`);
  },

  async addFile(req, res) {
    const request = await RequestModel.findById(req.params.id);
    if (!request) return notFound(res);
    if (!canManage(req, request)) return deny(res);
    if (!req.file) return res.redirect(`/requests/${req.params.id}`);

    await RequestModel.addFile(req.params.id, req.file.path, req.file.originalname);
    res.redirect(`/requests/${req.params.id}`);
  },

  async addMaterial(req, res) {
    const request = await RequestModel.findById(req.params.id);
    if (!request) return notFound(res);
    if (!canManage(req, request)) return deny(res);

    await RequestModel.addMaterial(req.params.id, req.body);
    res.redirect(`/requests/${req.params.id}`);
  }
};
