import { useQuery } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Target, CheckCircle, TrendingUp, BookOpen, AlertCircle, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';

function StatCard({ icon: Icon, label, value, sub, color = 'orange' }) {
  const colorMap = {
    orange: 'bg-orange-50 text-aws-orange',
    green: 'bg-green-50 text-green-600',
    blue: 'bg-blue-50 text-blue-600',
    purple: 'bg-purple-50 text-purple-600',
  };
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-gray-500 mb-1">{label}</p>
          <p className="text-3xl font-bold text-gray-900">{value}</p>
          {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
        </div>
        <div className={`p-2.5 rounded-lg ${colorMap[color]}`}>
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuthStore();

  const { data: overview } = useQuery({
    queryKey: ['progress-overview'],
    queryFn: () => api.get('/progress/overview').then(r => r.data),
  });

  const { data: topicData } = useQuery({
    queryKey: ['topic-progress'],
    queryFn: () => api.get('/progress/topics').then(r => r.data),
  });

  const { data: weakTopics } = useQuery({
    queryKey: ['weak-topics'],
    queryFn: () => api.get('/progress/weak-topics').then(r => r.data),
  });

  const { data: questionStats } = useQuery({
    queryKey: ['question-stats'],
    queryFn: () => api.get('/questions/stats').then(r => r.data),
  });

  const chartData = (topicData?.topics || []).map(t => ({
    topic: t.topic.replace(' / ', '/').replace('High Availability / DR', 'HA/DR'),
    accuracy: parseFloat(t.accuracy) || 0,
    total: parseInt(t.total),
  }));

  const examHistory = overview?.examHistory || [];
  const latestExam = examHistory[0];

  return (
    <div className="p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Welcome back, {user?.name?.split(' ')[0]} 👋</h1>
        <p className="text-gray-500 mt-1">Track your SAA-C03 preparation progress</p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          icon={Target}
          label="Questions Attempted"
          value={overview?.totalAttempted?.toLocaleString() || '0'}
          color="orange"
        />
        <StatCard
          icon={CheckCircle}
          label="Overall Accuracy"
          value={`${overview?.overallAccuracy || 0}%`}
          sub={`${overview?.totalCorrect || 0} correct answers`}
          color="green"
        />
        <StatCard
          icon={TrendingUp}
          label="Latest Exam Score"
          value={latestExam ? `${latestExam.percentage}%` : '—'}
          sub={latestExam ? (latestExam.passed ? '✅ Passed' : '❌ Not passed') : 'No exam yet'}
          color="blue"
        />
        <StatCard
          icon={BookOpen}
          label="Total Questions"
          value={questionStats?.total?.toLocaleString() || '684'}
          sub="Available to practice"
          color="purple"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* Topic Accuracy Chart */}
        <div className="card p-6 lg:col-span-2">
          <h2 className="font-semibold text-gray-900 mb-4">Accuracy by Topic</h2>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 60 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis
                  dataKey="topic"
                  tick={{ fontSize: 11 }}
                  angle={-35}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis tick={{ fontSize: 11 }} domain={[0, 100]} unit="%" />
                <Tooltip formatter={(v) => [`${v}%`, 'Accuracy']} />
                <Bar dataKey="accuracy" fill="#FF9900" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-48 flex items-center justify-center text-gray-400 text-sm">
              Start practicing to see topic performance
            </div>
          )}
        </div>

        {/* Weak Topics */}
        <div className="card p-6">
          <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <AlertCircle size={16} className="text-orange-500" />
            Weak Topics
          </h2>
          {(weakTopics?.weakTopics || []).length > 0 ? (
            <div className="space-y-3">
              {weakTopics.weakTopics.map((t) => (
                <div key={t.topic}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-700 font-medium truncate">{t.topic}</span>
                    <span className="text-red-500 font-semibold ml-2">{t.accuracy}%</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-1.5">
                    <div
                      className="bg-red-400 h-1.5 rounded-full"
                      style={{ width: `${t.accuracy}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-400 text-sm">Practice more questions to identify weak areas</p>
          )}
        </div>
      </div>

      {/* Exam History */}
      {examHistory.length > 0 && (
        <div className="card p-6 mb-8">
          <h2 className="font-semibold text-gray-900 mb-4">Recent Exam History</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-100">
                  <th className="pb-2 font-medium">Date</th>
                  <th className="pb-2 font-medium">Score</th>
                  <th className="pb-2 font-medium">Percentage</th>
                  <th className="pb-2 font-medium">Result</th>
                </tr>
              </thead>
              <tbody>
                {examHistory.map((exam, i) => (
                  <tr key={i} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="py-2.5 text-gray-600">
                      {new Date(exam.completedAt).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 font-medium">{exam.score}/65</td>
                    <td className="py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="w-24 bg-gray-100 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full ${exam.passed ? 'bg-green-500' : 'bg-red-400'}`}
                            style={{ width: `${exam.percentage}%` }}
                          />
                        </div>
                        <span className="font-medium">{exam.percentage}%</span>
                      </div>
                    </td>
                    <td className="py-2.5">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                        exam.passed ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                      }`}>
                        {exam.passed ? 'PASS' : 'FAIL'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link to="/practice" className="card p-5 hover:shadow-md transition-shadow flex items-center gap-4 group">
          <div className="p-3 bg-orange-50 rounded-xl">
            <BookOpen size={22} className="text-aws-orange" />
          </div>
          <div className="flex-1">
            <p className="font-semibold text-gray-900">Practice Mode</p>
            <p className="text-sm text-gray-500">Study with instant AI explanations</p>
          </div>
          <ArrowRight size={18} className="text-gray-400 group-hover:text-aws-orange transition-colors" />
        </Link>

        <Link to="/exam" className="card p-5 hover:shadow-md transition-shadow flex items-center gap-4 group">
          <div className="p-3 bg-blue-50 rounded-xl">
            <Target size={22} className="text-blue-600" />
          </div>
          <div className="flex-1">
            <p className="font-semibold text-gray-900">Exam Simulation</p>
            <p className="text-sm text-gray-500">65 questions · 130 minutes</p>
          </div>
          <ArrowRight size={18} className="text-gray-400 group-hover:text-blue-600 transition-colors" />
        </Link>
      </div>
    </div>
  );
}
