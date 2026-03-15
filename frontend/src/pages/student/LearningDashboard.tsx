import { useLearningDNA } from '../../api/hooks';
import { clsx } from 'clsx';
import { Dna, TrendingUp, Map, Microscope } from 'lucide-react';

export default function LearningDashboard() {
  const { data: dna } = useLearningDNA();

  return (
    <div>
      <h1 className="page-title">My Learning Dashboard</h1>
      <p className="page-subtitle mb-6">Your personalized Learning DNA profile</p>

      {dna ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Learning Style */}
          <div className="card p-6">
            <h2 className="text-sm font-medium mb-3 inline-flex items-center gap-1.5"><Dna className="w-4 h-4" /> My Learning DNA</h2>
            <div className="space-y-3">
              <div>
                <span className="text-xs text-gray-500">Learning Style</span>
                <div className="text-lg font-semibold capitalize mt-0.5">{dna.learning_style || 'Analyzing...'}</div>
              </div>
              <div>
                <span className="text-xs text-gray-500">Preferred Format</span>
                <div className="text-sm font-medium capitalize mt-0.5">{dna.preferred_format || 'Mixed'}</div>
              </div>
              <div>
                <span className="text-xs text-gray-500">Engagement Score</span>
                <div className="flex items-center gap-2 mt-1">
                  <div className="flex-1 h-3 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-500 rounded-full" style={{ width: `${dna.engagement_score * 100}%` }} />
                  </div>
                  <span className="text-sm font-medium">{Math.round(dna.engagement_score * 100)}%</span>
                </div>
              </div>
            </div>
          </div>

          {/* Strengths & Weaknesses */}
          <div className="card p-6">
            <h2 className="text-sm font-medium mb-3 inline-flex items-center gap-1.5"><TrendingUp className="w-4 h-4" /> Strengths & Growth Areas</h2>
            <div className="mb-3">
              <span className="text-xs text-green-600 font-medium">Strengths</span>
              <div className="flex flex-wrap gap-1 mt-1">
                {dna.strengths.map((s, i) => (
                  <span key={i} className="text-xs bg-green-50 text-green-700 px-3 py-1 rounded-full font-medium">{s}</span>
                ))}
                {!dna.strengths.length && <span className="text-xs text-gray-400">Still analyzing...</span>}
              </div>
            </div>
            <div>
              <span className="text-xs text-amber-600 font-medium">Needs Work</span>
              <div className="flex flex-wrap gap-1 mt-1">
                {dna.weaknesses.map((w, i) => (
                  <span key={i} className="text-xs bg-amber-50 text-amber-700 px-3 py-1 rounded-full font-medium">{w}</span>
                ))}
                {!dna.weaknesses.length && <span className="text-xs text-gray-400">All looking good!</span>}
              </div>
            </div>
          </div>

          {/* Topic Mastery */}
          <div className="card p-6 lg:col-span-2">
            <h2 className="text-sm font-medium mb-3 inline-flex items-center gap-1.5"><Map className="w-4 h-4" /> Topic Mastery Map</h2>
            <div className="space-y-2">
              {Object.entries(dna.topic_mastery)
                .sort(([, a], [, b]) => (b as number) - (a as number))
                .map(([topic, mastery]) => (
                  <div key={topic} className="flex items-center gap-3">
                    <span className="text-sm text-gray-700 w-40 truncate">{topic}</span>
                    <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className={clsx(
                          'h-full rounded-full',
                          (mastery as number) >= 0.8 ? 'bg-green-500'
                          : (mastery as number) >= 0.6 ? 'bg-blue-500'
                          : (mastery as number) >= 0.4 ? 'bg-amber-500'
                          : 'bg-red-500'
                        )}
                        style={{ width: `${(mastery as number) * 100}%` }}
                      />
                    </div>
                    <span className="text-xs text-gray-500 w-10 text-right">{Math.round((mastery as number) * 100)}%</span>
                  </div>
                ))}
            </div>
          </div>

          {/* Career Interests */}
          {dna.career_interests.length > 0 && (
            <div className="card p-6 lg:col-span-2">
              <h2 className="text-sm font-medium mb-3 inline-flex items-center gap-1.5"><Microscope className="w-4 h-4" /> Detected Interests</h2>
              <div className="flex flex-wrap gap-2">
                {dna.career_interests.map((interest, i) => (
                  <span key={i} className="text-sm bg-purple-50 text-purple-700 px-3 py-1.5 rounded-full font-medium">{interest}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="text-center text-gray-400 py-12">
          <div className="mb-3 animate-pulse"><Dna className="w-10 h-10 mx-auto text-gray-300" /></div>
          <p>Your Learning DNA is being built...</p>
          <p className="text-xs mt-1">Complete more activities to see your profile</p>
        </div>
      )}
    </div>
  );
}
