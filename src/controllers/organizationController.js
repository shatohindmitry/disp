const Organization = require('../models/Organization');

module.exports = {
  async list(req, res) {
    const organizations = await Organization.findAll();
    res.render('organizations/list', { organizations });
  },

  newForm(req, res) {
    res.render('organizations/form', { org: {}, title: 'Новая организация' });
  },

  async create(req, res) {
    await Organization.create(req.body);
    res.redirect('/organizations');
  },

  async editForm(req, res) {
    const org = await Organization.findById(req.params.id);
    if (!org) return res.status(404).render('error', { message: 'Организация не найдена' });
    res.render('organizations/form', { org, title: 'Редактировать организацию' });
  },

  async update(req, res) {
    await Organization.update(req.params.id, req.body);
    res.redirect('/organizations');
  },

  async delete(req, res) {
    await Organization.delete(req.params.id);
    res.redirect('/organizations');
  }
};
