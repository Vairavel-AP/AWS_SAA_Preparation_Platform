const Question = require('../models/question.model');
const ExamSession = require('../models/examSession.model');
const { QuestionAttempt } = require('../models/questionAttempt.model');

// Start a practice session with filters
exports.startPractice = async (req, res, next) => {
  try {
    const { topic, difficulty, count = 20, onlyWrong = false } = req.body;

    const filter = { isActive: true };
    if (topic) filter.topic = topic;
    if (difficulty) filter.difficulty = difficulty;

    // If onlyWrong: fetch question numbers the user got wrong
    if (onlyWrong) {
      const wrongAttempts = await QuestionAttempt.findAll({
        where: { userId: req.userId, isCorrect: false },
        attributes: ['questionNumber'],
        group: ['questionNumber'],
      });
      const wrongNums = wrongAttempts.map(a => a.questionNumber);
      if (wrongNums.length > 0) {
        filter.questionNumber = { $in: wrongNums };
      }
    }

    const questions = await Question.aggregate([
      { $match: filter },
      { $sample: { size: parseInt(count) } },
      { $project: { questionText: 1, options: 1, questionNumber: 1, topic: 1, difficulty: 1 } },
    ]);

    const session = await ExamSession.create({
      userId: req.userId,
      mode: 'practice',
      questionIds: questions.map(q => q.questionNumber),
      totalQuestions: questions.length,
      status: 'in_progress',
    });

    res.status(201).json({
      sessionId: session.id,
      questions,
      totalQuestions: questions.length,
    });
  } catch (err) {
    next(err);
  }
};

// Submit a single practice answer and get immediate feedback
exports.submitAnswer = async (req, res, next) => {
  try {
    const { sessionId, questionNumber, selectedAnswer } = req.body;

    const question = await Question.findOne({
      questionNumber: parseInt(questionNumber),
      isActive: true,
    }).lean();

    if (!question) return res.status(404).json({ error: 'Question not found' });

    const isCorrect = selectedAnswer === question.correctAnswer;

    // Record attempt
    await QuestionAttempt.create({
      userId: req.userId,
      questionNumber: parseInt(questionNumber),
      sessionId,
      selectedAnswer,
      correctAnswer: question.correctAnswer,
      isCorrect,
      topic: question.topic,
      mode: 'practice',
    });

    // Update session answers
    const session = await ExamSession.findOne({
      where: { id: sessionId, userId: req.userId },
    });
    if (session) {
      const answers = session.answers || {};
      answers[questionNumber] = selectedAnswer;
      const score = Object.values(answers).filter((ans, idx) => {
        // We'll recalculate on submit, this is approximate
        return ans !== null;
      }).length;
      await session.update({ answers });
    }

    res.json({
      isCorrect,
      correctAnswer: question.correctAnswer,
      correctAnswerText: question.options.find(o => o.key === question.correctAnswer)?.text,
      storedExplanation: question.storedExplanation,
      hasAiExplanation: !!question.aiExplanation,
    });
  } catch (err) {
    next(err);
  }
};

// Complete practice session
exports.completePractice = async (req, res, next) => {
  try {
    const { sessionId } = req.body;

    const session = await ExamSession.findOne({
      where: { id: sessionId, userId: req.userId, mode: 'practice' },
    });
    if (!session) return res.status(404).json({ error: 'Session not found' });

    // Calculate final score from attempts
    const attempts = await QuestionAttempt.findAll({
      where: { sessionId, userId: req.userId },
    });

    const score = attempts.filter(a => a.isCorrect).length;

    await session.update({
      score,
      status: 'completed',
      completedAt: new Date(),
    });

    res.json({
      score,
      totalQuestions: session.totalQuestions,
      percentage: Math.round((score / session.totalQuestions) * 100),
    });
  } catch (err) {
    next(err);
  }
};
