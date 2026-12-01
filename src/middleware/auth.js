module.exports = {
  isAuthenticated(req, res, next) {
    if (req.session && req.session.userId) {
      return next();
    }
    res.redirect('/auth/login');
  },

  isNotAuthenticated(req, res, next) {
    if (req.session && req.session.userId) {
      return res.redirect('/');
    }
    next();
  }
};
