const Address = require('../models/Address');

module.exports = {
  async list(req, res) {
    const addresses = await Address.findAll();
    res.render('addresses/list', { addresses });
  },

  newForm(req, res) {
    res.render('addresses/form', { address: {}, title: 'Новый адрес' });
  },

  async create(req, res) {
    const data = req.body;
    data.full_address = [data.region, data.city, data.street, data.building, data.building_ext]
      .filter(Boolean)
      .join(', ');
    await Address.create(data);
    res.redirect('/addresses');
  },

  async editForm(req, res) {
    const address = await Address.findById(req.params.id);
    if (!address) return res.status(404).render('error', { message: 'Адрес не найден' });
    res.render('addresses/form', { address, title: 'Редактировать адрес' });
  },

  async update(req, res) {
    const data = req.body;
    data.full_address = [data.region, data.city, data.street, data.building, data.building_ext]
      .filter(Boolean)
      .join(', ');
    await Address.update(req.params.id, data);
    res.redirect('/addresses');
  },

  async delete(req, res) {
    await Address.delete(req.params.id);
    res.redirect('/addresses');
  },

  async search(req, res) {
    const query = req.query.q || '';
    const addresses = query ? await Address.search(query) : [];
    res.json(addresses);
  }
};
