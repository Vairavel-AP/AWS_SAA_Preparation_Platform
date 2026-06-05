const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/postgres');

// Tracks every individual question attempt (for progress analytics)
const QuestionAttempt = sequelize.define('QuestionAttempt', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  questionNumber: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  sessionId: {
    type: DataTypes.UUID,
  },
  selectedAnswer: {
    type: DataTypes.STRING(1),
  },
  correctAnswer: {
    type: DataTypes.STRING(1),
    allowNull: false,
  },
  isCorrect: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
  },
  topic: {
    type: DataTypes.STRING(100),
  },
  mode: {
    type: DataTypes.ENUM('practice', 'exam'),
    defaultValue: 'practice',
  },
  timeSpentSeconds: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
}, {
  tableName: 'question_attempts',
  indexes: [
    { fields: ['user_id', 'question_number'] },
    { fields: ['user_id', 'topic'] },
  ],
});

// Reports for incorrect/erroneous questions
const QuestionReport = sequelize.define('QuestionReport', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  questionNumber: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  reason: {
    type: DataTypes.ENUM(
      'wrong_answer',
      'unclear_question',
      'outdated_content',
      'typo',
      'other'
    ),
    allowNull: false,
  },
  description: {
    type: DataTypes.TEXT,
  },
  status: {
    type: DataTypes.ENUM('open', 'reviewed', 'resolved', 'rejected'),
    defaultValue: 'open',
  },
}, {
  tableName: 'question_reports',
});

module.exports = { QuestionAttempt, QuestionReport };
