const Contract = require('../models/Contract');
const Organization = require('../models/Organization');

module.exports = {
  async list(req, res) {
    const contracts = await Contract.findAll();
    res.render('contracts/list', { contracts });
  },

  async newForm(req, res) {
    const organizations = await Organization.findAll();
    res.render('contracts/form', { contract: {}, organizations, title: 'Новый договор' });
  },

  async create(req, res) {
    await Contract.create(req.body);
    res.redirect('/contracts');
  },

  async editForm(req, res) {
    const [contract, organizations] = await Promise.all([
      Contract.findById(req.params.id),
      Organization.findAll()
    ]);
    if (!contract) return res.status(404).render('error', { message: 'Договор не найден' });
    res.render('contracts/form', { contract, organizations, title: 'Редактировать договор' });
  },

  async update(req, res) {
    await Contract.update(req.params.id, req.body);
    res.redirect('/contracts');
  },

  async delete(req, res) {
    await Contract.delete(req.params.id);
    res.redirect('/contracts');
  }
};
