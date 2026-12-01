require('dotenv').config();

const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const path = require('path');
const fs = require('fs');
const expressLayouts = require('express-ejs-layouts');
const routes = require('./routes');
const { REQUEST_STATUS, OBJECT_STATE } = require('./config/constants');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(expressLayouts);
app.set('layout', 'layouts/main');

app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

const sessionDir = process.env.SESSION_DIR || path.join(__dirname, '..', 'database');
fs.mkdirSync(sessionDir, { recursive: true });

app.use(session({
  store: new SQLiteStore({ db: 'sessions.db', dir: sessionDir }),
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  res.locals.roleName = req.session.roleName || null;
  res.locals.hasRole = (...roles) => roles.includes(req.session.roleName);
  next();
});

app.locals.REQUEST_STATUS = REQUEST_STATUS;
app.locals.OBJECT_STATE = OBJECT_STATE;

app.use('/', routes);

app.use((req, res) => {
  res.status(404).render('error', { message: 'Страница не найдена' });
});

module.exports = app;
