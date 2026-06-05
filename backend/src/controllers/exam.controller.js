const Question = require('../models/question.model');
const ExamSession = require('../models/examSession.model');
const { QuestionAttempt } = require('../models/questionAttempt.model');
const { sequelize } = require('../config/postgres');

const EXAM_QUESTION_COUNT = 65;
const EXAM_DURATION_SECONDS = 130 * 60; // 130 minutes

// Start a new exam session — randomly pick 65 questions
exports.startExam = async (req, res, next) => {
  try {
    const { topicFilter, difficulty } = req.body;

    const filter = { isActive: true };
    if (topicFilter && topicFilter.length > 0) filter.topic = { $in: topicFilter };
    if (difficulty) filter.difficulty = difficulty;

    // Random sample of 65 questions
    const questions = await Question.aggregate([
      { $match: filter },
      { $sample: { size: EXAM_QUESTION_COUNT } },
      { $project: { questionText: 1, options: 1, questionNumber: 1, topic: 1, difficulty: 1 } },
    ]);

    if (questions.length < EXAM_QUESTION_COUNT) {
      return res.status(400).json({
        error: `Not enough questions available. Found ${questions.length}, need ${EXAM_QUESTION_COUNT}.`,
      });
    }

    const session = await ExamSession.create({
      userId: req.userId,
      mode: 'exam',
      questionIds: questions.map(q => q.questionNumber),
      totalQuestions: EXAM_QUESTION_COUNT,
      status: 'in_progress',
    });

    res.status(201).json({
      sessionId: session.id,
      questions,
      durationSeconds: EXAM_DURATION_SECONDS,
      totalQuestions: EXAM_QUESTION_COUNT,
    });
  } catch (err) {
    next(err);
  }
};

// Submit exam — calculate score, save attempts
exports.submitExam = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const { sessionId, answers, flaggedQuestions = [], timeTakenSeconds } = req.body;

    const session = await ExamSession.findOne({
      where: { id: sessionId, userId: req.userId, status: 'in_progress' },
      transaction: t,
    });
    if (!session) {
      await t.rollback();
      return res.status(404).json({ error: 'Session not found or already completed' });
    }

    // Fetch correct answers for all questions in this session
    const questions = await Question.find({
      questionNumber: { $in: session.questionIds },
    }).select('questionNumber correctAnswer topic').lean();

    const questionMap = {};
    questions.forEach(q => { questionMap[q.questionNumber] = q; });

    let score = 0;
    const attempts = [];
    const topicBreakdown = {};

    for (const qNum of session.questionIds) {
      const question = questionMap[qNum];
      if (!question) continue;

      const userAnswer = answers[qNum];
      const isCorrect = userAnswer === question.correctAnswer;
      if (isCorrect) score++;

      attempts.push({
        userId: req.userId,
        questionNumber: qNum,
        sessionId: session.id,
        selectedAnswer: userAnswer || null,
        correctAnswer: question.correctAnswer,
        isCorrect,
        topic: question.topic,
        mode: 'exam',
      });

      // Topic breakdown
      const topic = question.topic || 'General';
      if (!topicBreakdown[topic]) topicBreakdown[topic] = { correct: 0, total: 0 };
      topicBreakdown[topic].total++;
      if (isCorrect) topicBreakdown[topic].correct++;
    }

    const percentage = Math.round((score / EXAM_QUESTION_COUNT) * 100);
    const passed = percentage >= 72; // AWS passing score ~72%

    await session.update({
      answers,
      flaggedQuestions,
      score,
      timeTakenSeconds,
      status: 'completed',
      completedAt: new Date(),
      topicBreakdown,
    }, { transaction: t });

    await QuestionAttempt.bulkCreate(attempts, { transaction: t });

    await t.commit();

    res.json({
      sessionId: session.id,
      score,
      totalQuestions: EXAM_QUESTION_COUNT,
      percentage,
      passed,
      topicBreakdown,
      answers,
      timeTakenSeconds,
    });
  } catch (err) {
    await t.rollback();
    next(err);
  }
};

// Get exam result with correct answers + explanations
exports.getExamResult = async (req, res, next) => {
  try {
    const { sessionId } = req.params;

    const session = await ExamSession.findOne({
      where: { id: sessionId, userId: req.userId },
    });
    if (!session) return res.status(404).json({ error: 'Session not found' });

    const questions = await Question.find({
      questionNumber: { $in: session.questionIds },
    }).select('questionNumber questionText options correctAnswer storedExplanation topic difficulty').lean();

    res.json({
      session: {
        id: session.id,
        score: session.score,
        totalQuestions: session.totalQuestions,
        percentage: Math.round((session.score / session.totalQuestions) * 100),
        passed: Math.round((session.score / session.totalQuestions) * 100) >= 72,
        timeTakenSeconds: session.timeTakenSeconds,
        topicBreakdown: session.topicBreakdown,
        flaggedQuestions: session.flaggedQuestions,
        completedAt: session.completedAt,
      },
      questions,
      userAnswers: session.answers,
    });
  } catch (err) {
    next(err);
  }
};

// Flag/unflag a question during exam
exports.toggleFlag = async (req, res, next) => {
  try {
    const { sessionId, questionNumber } = req.body;

    const session = await ExamSession.findOne({
      where: { id: sessionId, userId: req.userId, status: 'in_progress' },
    });
    if (!session) return res.status(404).json({ error: 'Active session not found' });

    let flags = session.flaggedQuestions || [];
    const qNum = parseInt(questionNumber);
    const idx = flags.indexOf(qNum);

    if (idx === -1) {
      flags.push(qNum);
    } else {
      flags.splice(idx, 1);
    }

    await session.update({ flaggedQuestions: flags });

    res.json({ flaggedQuestions: flags, flagged: idx === -1 });
  } catch (err) {
    next(err);
  }
};

exports.getMyExams = async (req, res, next) => {
  try {
    const sessions = await ExamSession.findAll({
      where: { userId: req.userId, mode: 'exam', status: 'completed' },
      order: [['completedAt', 'DESC']],
      limit: 20,
      attributes: ['id', 'score', 'totalQuestions', 'timeTakenSeconds', 'topicBreakdown', 'completedAt'],
    });

    res.json({
      sessions: sessions.map(s => ({
        ...s.toJSON(),
        percentage: Math.round((s.score / s.totalQuestions) * 100),
        passed: Math.round((s.score / s.totalQuestions) * 100) >= 72,
      })),
    });
  } catch (err) {
    next(err);
  }
};
