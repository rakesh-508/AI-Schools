import { useNavigate } from 'react-router-dom';
import { useStudentAssignments } from '../../api/hooks';
import { clsx } from 'clsx';
import { Clock, FileEdit, ClipboardList } from 'lucide-react';

export default function StudentAssignments() {
  const { data: assignments, isLoading } = useStudentAssignments();
  const navigate = useNavigate();

  return (
    <div>
      <h1 className="page-title">My Exams</h1>
      <p className="page-subtitle mb-6">View and take your assigned exams</p>

      {isLoading ? (
        <div className="text-center text-gray-400 py-12">Loading assignments...</div>
      ) : assignments?.length ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {assignments.map((a) => {
            const deadline = new Date(a.deadline);
            const isExpired = deadline < new Date();
            const isUrgent = !isExpired && deadline.getTime() - Date.now() < 24 * 60 * 60 * 1000;

            return (
              <div key={a.id} className="card p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className={clsx(
                    'text-xs px-2 py-1 rounded-full font-medium',
                    isExpired ? 'bg-gray-100 text-gray-500'
                    : isUrgent ? 'bg-red-50 text-red-700'
                    : 'bg-green-50 text-green-700'
                  )}>
                    {isExpired ? 'Expired' : isUrgent ? 'Due soon' : 'Active'}
                  </span>
                  <span className="text-xs text-gray-400">
                    {a.is_timed ? <span className="inline-flex items-center gap-0.5"><Clock className="w-3 h-3" /> Timed</span> : 'Open'}
                  </span>
                </div>

                <h3 className="text-sm font-medium text-gray-800">
                  {a.title || 'Untitled Test'}
                </h3>
                <p className="text-xs text-gray-400">Classes: {a.class_ids.join(', ')}</p>
                <p className="text-xs text-gray-500 mt-1">
                  Deadline: {deadline.toLocaleDateString()} {deadline.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
                <div className="flex flex-wrap gap-1 mt-2">
                  {a.is_graded && <span className="text-xs bg-blue-50/60 text-blue-500 px-2 py-0.5 rounded-lg">Graded</span>}
                  {a.is_timed && <span className="text-xs bg-purple-50/60 text-purple-500 px-2 py-0.5 rounded-lg inline-flex items-center gap-0.5"><Clock className="w-3 h-3" /> {a.time_limit_min}m</span>}
                  {a.allow_reattempt && <span className="text-xs bg-amber-50/60 text-amber-500 px-2 py-0.5 rounded-lg">Re-attempt OK</span>}
                  {!a.allow_reattempt && <span className="text-xs bg-gray-50 text-gray-400 px-2 py-0.5 rounded-lg">Single Attempt</span>}
                  {a.show_answers_after && <span className="text-xs bg-green-50/60 text-green-500 px-2 py-0.5 rounded-lg">Answers Shown</span>}
                </div>

                <button
                  onClick={() => navigate(`/student/exam/${a.id}`)}
                  disabled={isExpired}
                  className="btn-primary w-full mt-4 disabled:cursor-not-allowed"
                >
                  {isExpired ? 'Deadline Passed' : <><FileEdit className="w-4 h-4 inline -mt-0.5 mr-1" />Start Exam</>}
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center text-gray-400 py-12">
          <div className="mb-3 animate-bounce"><ClipboardList className="w-10 h-10 mx-auto text-gray-300" /></div>
          <p>No exams assigned yet</p>
          <p className="text-xs mt-1">Check back later for new assignments</p>
        </div>
      )}
    </div>
  );
}
