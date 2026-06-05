const express = require('express');
const router = express.Router();
const questionController = require('../controllers/question.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.use(authenticate);

router.get('/', questionController.getQuestions);
router.get('/topics', questionController.getTopics);
router.get('/stats', questionController.getStats);
router.get('/:id', questionController.getQuestionById);

module.exports = router;
