module.exports = function (...allowedRoles) {
  return (req, res, next) => {
    if (!req.session || !req.session.roleName) {
      return res.status(403).render('error', { message: 'Доступ запрещён' });
    }
    if (!allowedRoles.includes(req.session.roleName)) {
      return res.status(403).render('error', { message: 'Недостаточно прав' });
    }
    next();
  };
};
