const express = require('express');
const { authenticate } = require('../middleware/auth.middleware');

// ── Exam Routes ──
const examRouter = express.Router();
const examController = require('../controllers/exam.controller');
examRouter.use(authenticate);
examRouter.post('/start', examController.startExam);
examRouter.post('/submit', examController.submitExam);
examRouter.post('/flag', examController.toggleFlag);
examRouter.get('/history', examController.getMyExams);
examRouter.get('/result/:sessionId', examController.getExamResult);

// ── Practice Routes ──
const practiceRouter = express.Router();
const practiceController = require('../controllers/practice.controller');
practiceRouter.use(authenticate);
practiceRouter.post('/start', practiceController.startPractice);
practiceRouter.post('/answer', practiceController.submitAnswer);
practiceRouter.post('/complete', practiceController.completePractice);

// ── Progress Routes ──
const progressRouter = express.Router();
const progressController = require('../controllers/progress.controller');
progressRouter.use(authenticate);
progressRouter.get('/overview', progressController.getOverallProgress);
progressRouter.get('/topics', progressController.getTopicProgress);
progressRouter.get('/weak-topics', progressController.getWeakTopics);
progressRouter.get('/question/:questionNumber', progressController.getQuestionHistory);

// ── AI Routes ──
const aiRouter = express.Router();
const aiController = require('../controllers/ai.controller');
aiRouter.use(authenticate);
aiRouter.get('/explain/:questionNumber', aiController.getExplanation);

// ── Report Routes ──
const reportRouter = express.Router();
const reportController = require('../controllers/report.controller');
reportRouter.use(authenticate);
reportRouter.post('/', reportController.reportQuestion);
reportRouter.get('/my', reportController.getMyReports);

module.exports = { examRouter, practiceRouter, progressRouter, aiRouter, reportRouter };
