const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/postgres');

const ExamSession = sequelize.define('ExamSession', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'users', key: 'id' },
  },
  mode: {
    type: DataTypes.ENUM('practice', 'exam'),
    allowNull: false,
  },
  // Array of question numbers used in this session
  questionIds: {
    type: DataTypes.ARRAY(DataTypes.INTEGER),
    defaultValue: [],
  },
  // User's answers: { "1": "A", "2": "C", ... }
  answers: {
    type: DataTypes.JSONB,
    defaultValue: {},
  },
  // Flagged question numbers
  flaggedQuestions: {
    type: DataTypes.ARRAY(DataTypes.INTEGER),
    defaultValue: [],
  },
  score: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  totalQuestions: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  timeTakenSeconds: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  status: {
    type: DataTypes.ENUM('in_progress', 'completed', 'abandoned'),
    defaultValue: 'in_progress',
  },
  startedAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
  completedAt: {
    type: DataTypes.DATE,
  },
  // Topic-wise breakdown: { "S3 / Storage": { correct: 3, total: 5 }, ... }
  topicBreakdown: {
    type: DataTypes.JSONB,
    defaultValue: {},
  },
}, {
  tableName: 'exam_sessions',
});

module.exports = ExamSession;
