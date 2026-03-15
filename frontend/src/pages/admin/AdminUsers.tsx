import { useState } from 'react';
import { useAdminUsers, useAdminCreateUser, useAdminUpdateUser, useAdminDeleteUser } from '../../api/hooks';
import { useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import type { AdminUser } from '../../types';
import { useToast } from '../../components/Toast';
import Select from '../../components/Select';

export default function AdminUsers() {
  const queryClient = useQueryClient();
  const [roleFilter, setRoleFilter] = useState<string>('');
  const { data: users, isLoading } = useAdminUsers(roleFilter || undefined);
  const createUser = useAdminCreateUser();
  const updateUser = useAdminUpdateUser();
  const deleteUser = useAdminDeleteUser();
  const { toast } = useToast();

  const [showCreate, setShowCreate] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);

  // Create form state
  const [form, setForm] = useState({
    email: '', password: '', full_name: '', role: 'student',
    grade: '7', section: 'A', subject: '', classes: '',
  });

  // Edit form state
  const [editForm, setEditForm] = useState({
    full_name: '', email: '', grade: '', section: '', subject: '', classes: '',
  });

  const handleCreate = async () => {
    const data: Record<string, unknown> = {
      email: form.email,
      password: form.password,
      full_name: form.full_name,
      role: form.role,
    };
    if (form.role === 'student') {
      data.grade = form.grade;
      data.section = form.section;
    } else if (form.role === 'teacher') {
      data.subject = form.subject;
      data.classes = form.classes.split(',').map(c => c.trim()).filter(Boolean);
    }
    await createUser.mutateAsync(data as never);
    queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    toast('User created successfully!');
    setShowCreate(false);
    setForm({ email: '', password: '', full_name: '', role: 'student', grade: '7', section: 'A', subject: '', classes: '' });
  };

  const handleEdit = async () => {
    if (!editingUser) return;
    const data: Record<string, unknown> = {};
    if (editForm.full_name) data.full_name = editForm.full_name;
    if (editForm.email) data.email = editForm.email;
    if (editingUser.role === 'student') {
      if (editForm.grade) data.grade = editForm.grade;
      if (editForm.section) data.section = editForm.section;
    }
    if (editingUser.role === 'teacher') {
      if (editForm.subject) data.subject = editForm.subject;
      if (editForm.classes) data.classes = editForm.classes.split(',').map(c => c.trim()).filter(Boolean);
    }
    await updateUser.mutateAsync({ userId: editingUser.id, data: data as never });
    queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    toast('User updated successfully!');
    setEditingUser(null);
  };

  const handleDeactivate = async (userId: string) => {
    await deleteUser.mutateAsync(userId);
    queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    toast('User deactivated successfully!');
  };

  const handleActivate = async (userId: string) => {
    await updateUser.mutateAsync({ userId, data: { is_active: true } as never });
    queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    toast('User activated successfully!', 'success');
  };

  const startEdit = (u: AdminUser) => {
    setEditingUser(u);
    setEditForm({
      full_name: u.full_name,
      email: u.email,
      grade: u.grade || '',
      section: u.section || '',
      subject: u.subject || '',
      classes: (u.classes || []).join(', '),
    });
  };

  const roleBadge = (role: string) => {
    switch (role) {
      case 'teacher': return 'bg-blue-50 text-blue-700';
      case 'student': return 'bg-green-50 text-green-700';
      case 'parent': return 'bg-purple-50 text-purple-700';
      case 'admin': return 'bg-red-50 text-red-700';
      default: return 'bg-gray-100 text-gray-600';
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="page-title">Manage Users</h1>
          <p className="page-subtitle">Add, edit, and manage teacher, student, and parent profiles</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-primary">
          + Add User
        </button>
      </div>

      {/* Role Filter */}
      <div className="flex gap-2 mb-4">
        {['', 'teacher', 'student', 'parent', 'admin'].map(r => (
          <button
            key={r}
            onClick={() => setRoleFilter(r)}
            className={clsx('px-3 py-1.5 rounded-lg text-sm border transition-colors',
              roleFilter === r ? 'bg-indigo-600 text-white border-indigo-600' : 'border-gray-200 text-gray-500 hover:bg-gray-50'
            )}
          >
            {r ? r.charAt(0).toUpperCase() + r.slice(1) + 's' : 'All'}
          </button>
        ))}
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
          <div className="card-flat p-8 w-full max-w-md shadow-2xl">
            <h2 className="text-lg font-semibold mb-4">Create New User</h2>
            <div className="space-y-3">
              <input className="input w-full" placeholder="Full Name"
                value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} />
              <input className="input w-full" placeholder="Email" type="email"
                value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
              <input className="input w-full" placeholder="Password" type="password"
                value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
              <Select
                value={form.role}
                onChange={(v) => setForm({ ...form, role: v })}
                options={[
                  { value: 'student', label: 'Student' },
                  { value: 'teacher', label: 'Teacher' },
                  { value: 'parent', label: 'Parent' },
                  { value: 'admin', label: 'Admin' },
                ]}
              />
              {form.role === 'student' && (
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label className="text-xs text-gray-500">Grade/Class</label>
                    <input className="input w-full" placeholder="e.g. 7"
                      value={form.grade} onChange={e => setForm({ ...form, grade: e.target.value })} />
                  </div>
                  <div className="flex-1">
                    <label className="text-xs text-gray-500">Section</label>
                    <input className="input w-full" placeholder="e.g. A"
                      value={form.section} onChange={e => setForm({ ...form, section: e.target.value })} />
                  </div>
                </div>
              )}
              {form.role === 'teacher' && (
                <>
                  <input className="input w-full" placeholder="Subject"
                    value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} />
                  <input className="input w-full" placeholder="Classes (comma-separated, e.g. 7A, 7B)"
                    value={form.classes} onChange={e => setForm({ ...form, classes: e.target.value })} />
                </>
              )}
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => setShowCreate(false)} className="btn-secondary">Cancel</button>
              <button onClick={handleCreate} disabled={createUser.isPending}
                className="btn-primary disabled:opacity-50">
                {createUser.isPending ? 'Creating...' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingUser && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
          <div className="card-flat p-8 w-full max-w-md shadow-2xl">
            <h2 className="text-lg font-semibold mb-4">Edit User</h2>
            <div className="space-y-3">
              <input className="input w-full" placeholder="Full Name"
                value={editForm.full_name} onChange={e => setEditForm({ ...editForm, full_name: e.target.value })} />
              <input className="input w-full" placeholder="Email" type="email"
                value={editForm.email} onChange={e => setEditForm({ ...editForm, email: e.target.value })} />
              {editingUser.role === 'student' && (
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label className="text-xs text-gray-500">Grade/Class</label>
                    <input className="input w-full"
                      value={editForm.grade} onChange={e => setEditForm({ ...editForm, grade: e.target.value })} />
                  </div>
                  <div className="flex-1">
                    <label className="text-xs text-gray-500">Section</label>
                    <input className="input w-full"
                      value={editForm.section} onChange={e => setEditForm({ ...editForm, section: e.target.value })} />
                  </div>
                </div>
              )}
              {editingUser.role === 'teacher' && (
                <>
                  <input className="input w-full" placeholder="Subject"
                    value={editForm.subject} onChange={e => setEditForm({ ...editForm, subject: e.target.value })} />
                  <input className="input w-full" placeholder="Classes (e.g. 7A, 7B)"
                    value={editForm.classes} onChange={e => setEditForm({ ...editForm, classes: e.target.value })} />
                </>
              )}
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => setEditingUser(null)} className="btn-secondary">Cancel</button>
              <button onClick={handleEdit} disabled={updateUser.isPending}
                className="btn-primary disabled:opacity-50">
                {updateUser.isPending ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Users Table */}
      {isLoading ? (
        <div className="text-center text-gray-400 py-12">Loading users...</div>
      ) : (
        <div className="card-flat overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gradient-to-r from-gray-50 to-slate-50">
                <th className="text-left px-4 py-3 font-medium text-gray-600">Name</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Email</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Role</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Details</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                <th className="text-right px-4 py-3 font-medium text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users?.map((u) => (
                <tr key={u.id} className="border-b border-gray-50 hover:bg-indigo-50/30 transition-colors">
                  <td className="px-4 py-3 font-medium">{u.full_name}</td>
                  <td className="px-4 py-3 text-gray-500">{u.email}</td>
                  <td className="px-4 py-3">
                    <span className={clsx('text-xs px-2 py-0.5 rounded-full', roleBadge(u.role))}>
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 text-xs">
                    {u.role === 'student' && `Class ${u.grade}${u.section}`}
                    {u.role === 'teacher' && `${u.subject} · ${(u.classes || []).join(', ')}`}
                  </td>
                  <td className="px-4 py-3">
                    <span className={clsx('text-xs px-2 py-0.5 rounded-full',
                      u.is_active ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
                    )}>
                      {u.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => startEdit(u)} className="btn-ghost text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 mr-2">Edit</button>
                    {u.is_active && u.role !== 'admin' && (
                      <button onClick={() => handleDeactivate(u.id)} className="btn-ghost text-red-500 hover:text-red-700 hover:bg-red-50">Deactivate</button>
                    )}
                    {!u.is_active && (
                      <button onClick={() => handleActivate(u.id)} className="btn-ghost text-green-600 hover:text-green-800 hover:bg-green-50">Activate</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!users?.length && <div className="text-center text-gray-400 py-12 text-sm">No users found</div>}
        </div>
      )}
    </div>
  );
}
