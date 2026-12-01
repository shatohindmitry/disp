const ObjectModel = require('../models/Object');
const Address = require('../models/Address');
const Organization = require('../models/Organization');
const { OBJECT_STATE } = require('../config/constants');

module.exports = {
  async list(req, res) {
    const objects = await ObjectModel.findAll();
    res.render('objects/list', { objects });
  },

  async newForm(req, res) {
    const [types, states, addresses, organizations] = await Promise.all([
      ObjectModel.getTypes(),
      ObjectModel.getStates(),
      Address.findAll(),
      Organization.findAll()
    ]);
    res.render('objects/form', { object: {}, types, states, addresses, organizations, title: 'Новый объект' });
  },

  async create(req, res) {
    const data = req.body;
    const [id] = await ObjectModel.create(data);

    await ObjectModel.updateState(
      id, data.state_id || OBJECT_STATE.OK,
      req.session.userId,
      'Создание объекта',
      'Начальное состояние'
    );

    res.redirect('/objects');
  },

  async show(req, res) {
    const object = await ObjectModel.findById(req.params.id);
    if (!object) return res.status(404).render('error', { message: 'Объект не найден' });
    const [history, requests] = await Promise.all([
      ObjectModel.getHistory(req.params.id, req.query),
      require('../config/database')('requests')
        .where('object_id', req.params.id)
        .select('id', 'number')
        .orderBy('date', 'desc')
    ]);
    res.render('objects/show', { object, history, requests, filters: req.query });
  },

  async editForm(req, res) {
    const [object, types, states, addresses, organizations] = await Promise.all([
      ObjectModel.findById(req.params.id),
      ObjectModel.getTypes(),
      ObjectModel.getStates(),
      Address.findAll(),
      Organization.findAll()
    ]);
    if (!object) return res.status(404).render('error', { message: 'Объект не найден' });
    res.render('objects/form', { object, types, states, addresses, organizations, title: 'Редактировать объект' });
  },

  async update(req, res) {
    const data = req.body;
    const object = await ObjectModel.findById(req.params.id);

    if (data.state_id && data.state_id !== object.state_id) {
      await ObjectModel.updateState(
        req.params.id,
        data.state_id,
        req.session.userId,
        data.state_reason || null,
        data.state_comment || null
      );
    }

    await ObjectModel.update(req.params.id, data);
    res.redirect('/objects');
  },

  async delete(req, res) {
    await ObjectModel.delete(req.params.id);
    res.redirect('/objects');
  },

  async history(req, res) {
    const object = await ObjectModel.findById(req.params.id);
    if (!object) return res.status(404).render('error', { message: 'Объект не найден' });
    const [history, requests] = await Promise.all([
      ObjectModel.getHistory(req.params.id, req.query),
      require('../config/database')('requests')
        .where('object_id', req.params.id)
        .select('id', 'number')
        .orderBy('date', 'desc')
    ]);
    res.render('objects/history', { object, history, requests, filters: req.query });
  },

  async apiData(req, res) {
    const object = await ObjectModel.findById(req.params.id);
    if (!object) return res.status(404).json({ error: 'Object not found' });
    res.json({
      id: object.id,
      address_id: object.address_id,
      organization_id: object.organization_id,
      state_id: object.state_id,
      state_name: object.state_name,
      full_address: object.full_address,
      org_name: object.org_name
    });
  }
};
