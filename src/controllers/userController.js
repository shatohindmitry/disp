const User = require('../models/User');

module.exports = {
  async list(req, res) {
    const users = await User.findAll();
    res.render('users/list', { users });
  },

  async newForm(req, res) {
    const roles = await User.getRoles();
    res.render('users/form', { user: {}, roles, title: 'Новый пользователь' });
  },

  async create(req, res) {
    await User.create(req.body);
    res.redirect('/users');
  },

  async editForm(req, res) {
    const [user, roles] = await Promise.all([
      User.findById(req.params.id),
      User.getRoles()
    ]);
    if (!user) return res.status(404).render('error', { message: 'Пользователь не найден' });
    res.render('users/form', { user, roles, title: 'Редактировать пользователя' });
  },

  async update(req, res) {
    await User.update(req.params.id, req.body);
    res.redirect('/users');
  },

  async toggleActive(req, res) {
    await User.toggleActive(req.params.id);
    res.redirect('/users');
  }
};
