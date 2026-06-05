import { useParams, useLocation, useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import ReactMarkdown from 'react-markdown';
import { useState } from 'react';
import {
  CheckCircle2, XCircle, Trophy, RotateCcw, BarChart2,
  ChevronDown, ChevronUp, Sparkles, Loader2, Flag, Home
} from 'lucide-react';
import api from '../services/api';

function TopicBar({ topic, correct, total }) {
  const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
  const color = pct >= 80 ? 'bg-green-500' : pct >= 60 ? 'bg-yellow-400' : 'bg-red-400';
  return (
    <div className="mb-3">
      <div className="flex justify-between text-sm mb-1">
        <span className="text-gray-700 font-medium">{topic}</span>
        <span className="text-gray-500">{correct}/{total} — <span className="font-semibold">{pct}%</span></span>
      </div>
      <div className="w-full bg-gray-100 rounded-full h-2">
        <div className={`${color} h-2 rounded-full transition-all`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function QuestionReview({ question, userAnswer, sessionFlagged }) {
  const [expanded, setExpanded] = useState(false);
  const [aiExplanation, setAiExplanation] = useState(null);
  const [loadingAI, setLoadingAI] = useState(false);

  const isCorrect = userAnswer === question.correctAnswer;
  const isFlagged = sessionFlagged?.includes(question.questionNumber);

  const fetchAI = async () => {
    setLoadingAI(true);
    try {
      const { data } = await api.get(`/ai/explain/${question.questionNumber}`);
      setAiExplanation(data.explanation);
    } catch (_) {}
    finally { setLoadingAI(false); }
  };

  return (
    <div className={`border rounded-xl mb-3 overflow-hidden ${isCorrect ? 'border-green-200' : 'border-red-200'}`}>
      <button
        onClick={() => setExpanded(!expanded)}
        className={`w-full text-left px-4 py-3 flex items-center gap-3 ${isCorrect ? 'bg-green-50' : 'bg-red-50'}`}
      >
        {isCorrect
          ? <CheckCircle2 size={16} className="text-green-600 shrink-0" />
          : <XCircle size={16} className="text-red-500 shrink-0" />}
        <span className="text-sm text-gray-700 flex-1 line-clamp-1">
          <span className="text-gray-400 mr-1">Q{question.questionNumber}.</span>
          {question.questionText}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          {isFlagged && <Flag size={12} className="text-yellow-500" />}
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </div>
      </button>

      {expanded && (
        <div className="px-4 py-4 bg-white">
          <p className="text-sm text-gray-800 mb-4 leading-relaxed">{question.questionText}</p>

          <div className="space-y-2 mb-4">
            {question.options?.map(opt => {
              let cls = 'px-3 py-2 rounded-lg text-sm border ';
              if (opt.key === question.correctAnswer) cls += 'border-green-400 bg-green-50 text-green-800 font-medium';
              else if (opt.key === userAnswer && !isCorrect) cls += 'border-red-300 bg-red-50 text-red-700';
              else cls += 'border-gray-100 text-gray-600';
              return (
                <div key={opt.key} className={cls}>
                  <span className="font-semibold mr-2">{opt.key}.</span>{opt.text}
                  {opt.key === question.correctAnswer && <span className="ml-2 text-xs text-green-600">✓ Correct</span>}
                  {opt.key === userAnswer && !isCorrect && <span className="ml-2 text-xs text-red-500">✗ Your answer</span>}
                </div>
              );
            })}
          </div>

          {question.storedExplanation && (
            <p className="text-sm text-gray-600 bg-gray-50 rounded-lg p-3 mb-3">
              {question.storedExplanation.slice(0, 400)}
            </p>
          )}

          {!aiExplanation ? (
            <button
              onClick={fetchAI}
              disabled={loadingAI}
              className="flex items-center gap-2 text-sm font-medium text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 px-3 py-1.5 rounded-lg transition-colors"
            >
              {loadingAI ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
              {loadingAI ? 'Generating...' : 'AI Explanation'}
            </button>
          ) : (
            <div className="prose prose-sm max-w-none text-gray-700 border-t pt-3 mt-3">
              <div className="flex items-center gap-2 mb-2">
                <Sparkles size={14} className="text-purple-600" />
                <span className="text-xs font-semibold text-purple-700">Claude AI Explanation</span>
              </div>
              <ReactMarkdown>{aiExplanation}</ReactMarkdown>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function ExamResultPage() {
  const { sessionId } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const [filter, setFilter] = useState('all'); // all | wrong | flagged

  const { data, isLoading } = useQuery({
    queryKey: ['exam-result', sessionId],
    queryFn: () => api.get(`/exam/result/${sessionId}`).then(r => r.data),
    initialData: state?.result ? undefined : undefined,
    enabled: !!sessionId,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 size={32} className="animate-spin text-aws-orange" />
      </div>
    );
  }

  if (!data) return null;

  const { session, questions, userAnswers } = data;
  const topicEntries = Object.entries(session.topicBreakdown || {});

  const filteredQuestions = questions.filter(q => {
    if (filter === 'wrong') return userAnswers[q.questionNumber] !== q.correctAnswer;
    if (filter === 'flagged') return session.flaggedQuestions?.includes(q.questionNumber);
    return true;
  });

  return (
    <div className="p-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Exam Results</h1>
        <div className="flex gap-3">
          <Link to="/exam" className="btn-secondary flex items-center gap-2">
            <RotateCcw size={16} /> Retake
          </Link>
          <Link to="/dashboard" className="btn-primary flex items-center gap-2">
            <Home size={16} /> Dashboard
          </Link>
        </div>
      </div>

      {/* Score hero */}
      <div className={`rounded-2xl p-8 mb-8 text-center ${session.passed ? 'bg-green-600' : 'bg-red-500'} text-white`}>
        <div className="flex justify-center mb-3">
          <Trophy size={48} className="opacity-90" />
        </div>
        <p className="text-5xl font-black mb-1">{session.percentage}%</p>
        <p className="text-xl font-semibold opacity-90 mb-1">
          {session.score} / {session.totalQuestions} correct
        </p>
        <p className={`text-lg font-bold ${session.passed ? 'text-green-200' : 'text-red-200'}`}>
          {session.passed ? '🎉 PASSED — Great job!' : '❌ NOT PASSED — Keep practicing!'}
        </p>
        <p className="text-sm opacity-70 mt-2">
          Time: {Math.floor(session.timeTakenSeconds / 60)}m {session.timeTakenSeconds % 60}s
          &nbsp;·&nbsp; Passing score: 72%
        </p>
      </div>

      {/* Topic Breakdown */}
      {topicEntries.length > 0 && (
        <div className="card p-6 mb-8">
          <h2 className="font-semibold text-gray-900 flex items-center gap-2 mb-5">
            <BarChart2 size={18} className="text-aws-orange" /> Topic Breakdown
          </h2>
          {topicEntries.sort((a, b) => {
            const pctA = a[1].total > 0 ? a[1].correct / a[1].total : 0;
            const pctB = b[1].total > 0 ? b[1].correct / b[1].total : 0;
            return pctA - pctB;
          }).map(([topic, stats]) => (
            <TopicBar key={topic} topic={topic} correct={stats.correct} total={stats.total} />
          ))}
        </div>
      )}

      {/* Question Review */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-semibold text-gray-900">Question Review</h2>
          <div className="flex gap-2">
            {['all', 'wrong', 'flagged'].map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium capitalize transition-all ${
                  filter === f ? 'bg-aws-orange text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {f === 'all' ? `All (${questions.length})` :
                 f === 'wrong' ? `Wrong (${questions.filter(q => userAnswers[q.questionNumber] !== q.correctAnswer).length})` :
                 `Flagged (${session.flaggedQuestions?.length || 0})`}
              </button>
            ))}
          </div>
        </div>

        <div>
          {filteredQuestions.map(q => (
            <QuestionReview
              key={q.questionNumber}
              question={q}
              userAnswer={userAnswers[q.questionNumber]}
              sessionFlagged={session.flaggedQuestions}
            />
          ))}
          {filteredQuestions.length === 0 && (
            <p className="text-gray-400 text-sm text-center py-6">No questions in this filter.</p>
          )}
        </div>
      </div>
    </div>
  );
}
