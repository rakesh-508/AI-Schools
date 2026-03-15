import { useState } from 'react';
import { Upload, BookOpen } from 'lucide-react';
import { useUploadContent, useContentList } from '../../api/hooks';
import { useToast } from '../../components/Toast';
import Select from '../../components/Select';

export default function ContentUpload() {
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [grade, setGrade] = useState('');
  const [fileType, setFileType] = useState('pdf');
  const [topicText, setTopicText] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const upload = useUploadContent();
  const { data: contentList, refetch } = useContentList();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('title', title);
    formData.append('subject', subject);
    formData.append('grade', grade);
    formData.append('file_type', fileType);
    if (topicText) formData.append('topic_text', topicText);
    if (file) formData.append('file', file);

    try {
      await upload.mutateAsync(formData);
      refetch();
      toast('Content uploaded and parsed successfully!');
    } catch {
      toast('Failed to upload content', 'error');
      return;
    }
    setTitle('');
  };

  return (
    <div>
      <h1 className="page-title">Upload Content</h1>
      <p className="page-subtitle mb-6">Upload any material — AI will parse and extract key concepts</p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upload Form */}
        <div className="card p-6">
          <h2 className="text-sm font-semibold text-gray-700 mb-4 inline-flex items-center gap-1.5"><Upload className="w-4 h-4" /> New Upload</h2>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <input
              className="input"
              placeholder="Title (e.g., Photosynthesis Chapter 3)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                className="input"
                placeholder="Subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                required
              />
              <input
                className="input"
                placeholder="Grade (e.g., 7)"
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                required
              />
            </div>
            <Select
              value={fileType}
              onChange={setFileType}
              options={[
                { value: 'pdf', label: 'PDF Document' },
                { value: 'docx', label: 'Word Document (DOCX)' },
                { value: 'pptx', label: 'PowerPoint (PPTX)' },
                { value: 'image', label: 'Image (OCR)' },
                { value: 'youtube', label: 'YouTube Video' },
                { value: 'text', label: 'Type Topic Directly' },
              ]}
            />

            {fileType === 'text' ? (
              <textarea
                className="input min-h-[120px]"
                placeholder="Type or paste your content here..."
                value={topicText}
                onChange={(e) => setTopicText(e.target.value)}
              />
            ) : (
              <input
                type="file"
                className="input"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            )}

            <button
              type="submit"
              disabled={upload.isPending}
              className="btn-primary w-full"
            >
              {upload.isPending ? 'Processing with AI...' : <><Upload className="w-4 h-4 inline -mt-0.5 mr-1" />Upload &amp; Parse with AI</>}
            </button>
          </form>
        </div>

        {/* Content List */}
        <div className="card p-6">
          <h2 className="text-sm font-semibold text-gray-700 mb-4 inline-flex items-center gap-1.5"><BookOpen className="w-4 h-4" /> Uploaded Content</h2>
          <div className="flex flex-col gap-3">
            {contentList?.map((c) => (
              <div key={c.id} className="border border-gray-100 rounded-xl p-4 hover:bg-indigo-50/30 hover:border-indigo-100 transition-all cursor-default">
                <div className="text-sm font-medium">{c.title}</div>
                <div className="text-xs text-gray-500 mt-1">{c.subject} · Grade {c.grade} · {c.file_type.toUpperCase()}</div>
                {c.concepts.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {c.concepts.slice(0, 5).map((concept, i) => (
                      <span key={i} className="badge bg-indigo-50 text-indigo-700">{concept}</span>
                    ))}
                    {c.concepts.length > 5 && (
                      <span className="text-xs text-gray-400">+{c.concepts.length - 5} more</span>
                    )}
                  </div>
                )}
              </div>
            ))}
            {!contentList?.length && (
              <p className="text-sm text-gray-400 italic py-4">No content uploaded yet — upload to start creating papers</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
