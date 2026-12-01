const User = require('../models/User');

module.exports = {
  loginForm(req, res) {
    res.render('auth/login', { layout: false, error: null });
  },

  async login(req, res) {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.render('auth/login', { layout: false, error: 'Введите имя пользователя и пароль' });
    }

    const user = await User.findByUsername(username);
    if (!user) {
      return res.render('auth/login', { layout: false, error: 'Неверное имя пользователя или пароль' });
    }

    if (!user.is_active) {
      return res.render('auth/login', { layout: false, error: 'Учётная запись заблокирована' });
    }

    const valid = await User.verifyPassword(user, password);
    if (!valid) {
      return res.render('auth/login', { layout: false, error: 'Неверное имя пользователя или пароль' });
    }

    const role = await User.getRoles().then(roles =>
      roles.find(r => r.id === user.role_id)
    );

    req.session.userId = user.id;
    req.session.user = { id: user.id, username: user.username, full_name: user.full_name, role_id: user.role_id };
    req.session.roleName = role ? role.name : null;

    res.redirect('/');
  },

  logout(req, res) {
    req.session.destroy(() => {
      res.redirect('/auth/login');
    });
  }
};
