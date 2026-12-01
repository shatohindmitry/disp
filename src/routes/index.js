const { Router } = require('express');
const router = Router();

const auth = require('../middleware/auth');
const role = require('../middleware/roles');
const upload = require('../middleware/upload');

const authController = require('../controllers/authController');
const dashboardController = require('../controllers/dashboardController');
const addressController = require('../controllers/addressController');
const kladrController = require('../controllers/kladrController');
const objectController = require('../controllers/objectController');
const organizationController = require('../controllers/organizationController');
const contractController = require('../controllers/contractController');
const requestController = require('../controllers/requestController');
const reportController = require('../controllers/reportController');
const userController = require('../controllers/userController');

router.get('/auth/login', auth.isNotAuthenticated, authController.loginForm);
router.post('/auth/login', auth.isNotAuthenticated, authController.login);
router.get('/auth/logout', auth.isAuthenticated, authController.logout);

router.get('/', auth.isAuthenticated, dashboardController.index);

router.get('/addresses', auth.isAuthenticated, addressController.list);
router.get('/addresses/new', auth.isAuthenticated, role('admin', 'dispatcher', 'director'), addressController.newForm);
router.post('/addresses', auth.isAuthenticated, role('admin', 'dispatcher', 'director'), addressController.create);
router.get('/addresses/:id/edit', auth.isAuthenticated, role('admin', 'dispatcher', 'director'), addressController.editForm);
router.post('/addresses/:id', auth.isAuthenticated, role('admin', 'dispatcher', 'director'), addressController.update);
router.post('/addresses/:id/delete', auth.isAuthenticated, role('admin'), addressController.delete);
router.get('/addresses/search', auth.isAuthenticated, addressController.search);

router.get('/kladr', auth.isAuthenticated, role('admin'), kladrController.index);
router.post('/kladr/upload', auth.isAuthenticated, role('admin'), upload.single('kladr_file'), kladrController.upload);
router.post('/kladr/import', auth.isAuthenticated, role('admin'), kladrController.importData);

router.get('/objects', auth.isAuthenticated, objectController.list);
router.get('/objects/new', auth.isAuthenticated, role('admin', 'dispatcher', 'director'), objectController.newForm);
router.post('/objects', auth.isAuthenticated, role('admin', 'dispatcher', 'director'), objectController.create);
router.get('/objects/:id', auth.isAuthenticated, objectController.show);
router.get('/objects/:id/edit', auth.isAuthenticated, role('admin'), objectController.editForm);
router.post('/objects/:id', auth.isAuthenticated, role('admin'), objectController.update);
router.post('/objects/:id/delete', auth.isAuthenticated, role('admin'), objectController.delete);
router.get('/objects/:id/history', auth.isAuthenticated, objectController.history);
router.get('/api/objects/:id/data', auth.isAuthenticated, objectController.apiData);

router.get('/organizations', auth.isAuthenticated, organizationController.list);
router.get('/organizations/new', auth.isAuthenticated, role('admin', 'dispatcher', 'director'), organizationController.newForm);
router.post('/organizations', auth.isAuthenticated, role('admin', 'dispatcher', 'director'), organizationController.create);
router.get('/organizations/:id/edit', auth.isAuthenticated, role('admin'), organizationController.editForm);
router.post('/organizations/:id', auth.isAuthenticated, role('admin'), organizationController.update);
router.post('/organizations/:id/delete', auth.isAuthenticated, role('admin'), organizationController.delete);

router.get('/contracts', auth.isAuthenticated, contractController.list);
router.get('/contracts/new', auth.isAuthenticated, role('admin', 'dispatcher', 'director'), contractController.newForm);
router.post('/contracts', auth.isAuthenticated, role('admin', 'dispatcher', 'director'), contractController.create);
router.get('/contracts/:id/edit', auth.isAuthenticated, role('admin'), contractController.editForm);
router.post('/contracts/:id', auth.isAuthenticated, role('admin'), contractController.update);
router.post('/contracts/:id/delete', auth.isAuthenticated, role('admin'), contractController.delete);

router.get('/requests', auth.isAuthenticated, requestController.list);
router.get('/requests/new', auth.isAuthenticated, role('admin', 'dispatcher', 'director'), requestController.newForm);
router.post('/requests', auth.isAuthenticated, role('admin', 'dispatcher', 'director'), requestController.create);
router.get('/requests/:id', auth.isAuthenticated, requestController.show);
router.get('/requests/:id/edit', auth.isAuthenticated, requestController.editForm);
router.post('/requests/:id', auth.isAuthenticated, requestController.update);
router.post('/requests/:id/assign', auth.isAuthenticated, role('admin', 'dispatcher', 'director'), requestController.assign);
router.post('/requests/:id/accept', auth.isAuthenticated, role('mechanic'), requestController.acceptWork);
router.post('/requests/:id/start', auth.isAuthenticated, role('mechanic'), requestController.startWork);
router.post('/requests/:id/close', auth.isAuthenticated, role('admin', 'dispatcher', 'director', 'mechanic'), requestController.close);
router.post('/requests/:id/add-file', auth.isAuthenticated, upload.single('file'), requestController.addFile);
router.post('/requests/:id/add-material', auth.isAuthenticated, requestController.addMaterial);

router.get('/reports', auth.isAuthenticated, role('admin', 'director', 'accountant'), reportController.index);
router.get('/reports/requests', auth.isAuthenticated, role('admin', 'director', 'accountant'), reportController.requests);
router.get('/reports/worktime', auth.isAuthenticated, role('admin', 'director', 'accountant'), reportController.worktime);
router.get('/reports/time', auth.isAuthenticated, role('admin', 'director', 'accountant'), reportController.time);
router.get('/reports/materials', auth.isAuthenticated, role('admin', 'director', 'accountant'), reportController.materials);

router.get('/users', auth.isAuthenticated, role('admin'), userController.list);
router.get('/users/new', auth.isAuthenticated, role('admin'), userController.newForm);
router.post('/users', auth.isAuthenticated, role('admin'), userController.create);
router.get('/users/:id/edit', auth.isAuthenticated, role('admin'), userController.editForm);
router.post('/users/:id', auth.isAuthenticated, role('admin'), userController.update);
router.post('/users/:id/toggle', auth.isAuthenticated, role('admin'), userController.toggleActive);

module.exports = router;
