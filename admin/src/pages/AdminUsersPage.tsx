import { useState, useEffect } from 'react';
import { Search, Edit2, Trash2, LogIn, ChevronLeft, ChevronRight, Users } from 'lucide-react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Modal from '../components/ui/Modal';
import { useAuthStore } from '../store/auth';
import { toast } from '../store/toast';
import { listUsers, updateUser, deleteUser, impersonateUser } from '../api/superadmin';
import { isValidEmail } from '../utils/validation';
import type { AdminUser, UserRole } from '../types';

// ---- DUMMY DATA (remove when backend is connected) ----
const USE_DUMMY_DATA = true;

function generateDummyUsers(): AdminUser[] {
  const firstNames = ['Maria', 'Carlos', 'Sofia', 'Juan', 'Elena', 'Pedro', 'Ana', 'Luis', 'Laura', 'Diego', 'Marta', 'Pablo', 'Lucia', 'Andres', 'Claudia', 'Fernando', 'Isabel', 'Ricardo', 'Carmen', 'Miguel'];
  const lastNames = ['Garcia', 'Rodriguez', 'Martinez', 'Lopez', 'Fernandez', 'Gonzalez', 'Sanchez', 'Perez', 'Romero', 'Torres', 'Ruiz', 'Diaz', 'Moreno', 'Alvarez', 'Jimenez', 'Serrano', 'Molina', 'Blanco', 'Castro', 'Vega'];
  const roles: UserRole[] = ['USER', 'USER', 'USER', 'USER', 'USER', 'USER', 'USER', 'CLUB_OWNER', 'CLUB_OWNER', 'ADMIN'];

  return Array.from({ length: 87 }, (_, i) => {
    const first = firstNames[i % firstNames.length];
    const last = lastNames[Math.floor(i / firstNames.length) % lastNames.length];
    const role = i === 0 ? 'ADMIN' : roles[i % roles.length];
    const created = new Date();
    created.setDate(created.getDate() - Math.floor(Math.random() * 365));

    return {
      id: `user-${i + 1}`,
      first_name: first,
      last_name: last,
      email: `${first.toLowerCase()}.${last.toLowerCase()}@email.com`,
      phone: `+34 6${Math.floor(10000000 + Math.random() * 90000000)}`,
      gender: i % 3 === 0 ? 'female' : i % 3 === 1 ? 'male' : null,
      role,
      level: role === 'USER' ? Math.floor(Math.random() * 8) + 1 : null,
      points: Math.floor(Math.random() * 500),
      trust_score: Math.round((6 + Math.random() * 4) * 10) / 10,
      bookings_count: Math.floor(Math.random() * 50),
      events_count: Math.floor(Math.random() * 20),
      created_at: created.toISOString(),
      updated_at: created.toISOString(),
    };
  });
}

const ALL_DUMMY_USERS = generateDummyUsers();
// ---- END DUMMY DATA ----

const ROLE_OPTIONS = [
  { value: '', label: 'All Roles' },
  { value: 'USER', label: 'User' },
  { value: 'CLUB_OWNER', label: 'Club Owner' },
  { value: 'ADMIN', label: 'Admin' },
];

const ROLE_EDIT_OPTIONS = [
  { value: 'USER', label: 'User' },
  { value: 'CLUB_OWNER', label: 'Club Owner' },
  { value: 'ADMIN', label: 'Admin' },
];

const PAGE_SIZE = 50;

function RoleBadge({ role }: { role: UserRole }) {
  const styles = {
    USER: 'bg-gray-100 text-gray-700',
    CLUB_OWNER: 'bg-blue-100 text-blue-700',
    ADMIN: 'bg-red-100 text-red-700',
  };
  const labels = {
    USER: 'User',
    CLUB_OWNER: 'Club Owner',
    ADMIN: 'Admin',
  };
  return (
    <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${styles[role]}`}>
      {labels[role]}
    </span>
  );
}

export default function AdminUsersPage() {
  const { setAuth } = useAuthStore();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  // Edit modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editUser, setEditUser] = useState<AdminUser | null>(null);
  const [editForm, setEditForm] = useState({ first_name: '', last_name: '', email: '', role: '' as UserRole, level: '', trust_score: '' });
  const [saving, setSaving] = useState(false);

  // Delete modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<AdminUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Impersonate
  const [impersonating, setImpersonating] = useState<string | null>(null);

  useEffect(() => {
    loadUsers();
  }, [page, search, roleFilter]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      if (USE_DUMMY_DATA) {
        await new Promise((r) => setTimeout(r, 300));
        let filtered = ALL_DUMMY_USERS;
        if (search) {
          const q = search.toLowerCase();
          filtered = filtered.filter(
            (u) =>
              u.first_name.toLowerCase().includes(q) ||
              u.last_name.toLowerCase().includes(q) ||
              u.email?.toLowerCase().includes(q)
          );
        }
        if (roleFilter) {
          filtered = filtered.filter((u) => u.role === roleFilter);
        }
        const start = (page - 1) * PAGE_SIZE;
        setUsers(filtered.slice(start, start + PAGE_SIZE));
        setTotal(filtered.length);
      } else {
        const result = await listUsers({ page, limit: PAGE_SIZE, search, role: roleFilter as UserRole | '' });
        setUsers(result.data);
        setTotal(result.total);
      }
    } catch {
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  const totalPages = Math.ceil(total / PAGE_SIZE);

  const openEdit = (user: AdminUser) => {
    setEditUser(user);
    setEditForm({
      first_name: user.first_name,
      last_name: user.last_name,
      email: user.email || '',
      role: user.role,
      level: user.level?.toString() || '',
      trust_score: user.trust_score.toString(),
    });
    setEditModalOpen(true);
  };

  const handleSave = async () => {
    if (!editUser) return;

    if (editForm.email && !isValidEmail(editForm.email)) {
      toast.error('Please enter a valid email address');
      return;
    }

    setSaving(true);
    try {
      if (USE_DUMMY_DATA) {
        await new Promise((r) => setTimeout(r, 300));
        toast.success('User updated successfully');
      } else {
        await updateUser(editUser.id, {
          first_name: editForm.first_name,
          last_name: editForm.last_name,
          email: editForm.email || null,
          role: editForm.role,
          level: editForm.level ? parseInt(editForm.level) : null,
          trust_score: parseFloat(editForm.trust_score),
        });
        toast.success('User updated successfully');
      }
      setEditModalOpen(false);
      loadUsers();
    } catch {
      toast.error('Failed to update user');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!userToDelete) return;
    setDeleting(true);
    try {
      if (USE_DUMMY_DATA) {
        await new Promise((r) => setTimeout(r, 300));
        toast.success('User deleted');
      } else {
        await deleteUser(userToDelete.id);
        toast.success('User deleted');
      }
      setDeleteModalOpen(false);
      setUserToDelete(null);
      loadUsers();
    } catch {
      toast.error('Failed to delete user');
    } finally {
      setDeleting(false);
    }
  };

  const handleImpersonate = async (user: AdminUser) => {
    setImpersonating(user.id);
    try {
      if (USE_DUMMY_DATA) {
        await new Promise((r) => setTimeout(r, 300));
        toast.info(`Would impersonate ${user.first_name} ${user.last_name}`);
        return;
      }
      const result = await impersonateUser(user.id);
      setAuth(
        {
          id: result.user.id,
          email: result.user.email || '',
          full_name: `${result.user.first_name} ${result.user.last_name}`,
          role: result.user.role,
          created_at: result.user.created_at,
        },
        result.token
      );
      window.location.href = '/';
    } catch {
      toast.error('Failed to impersonate user');
    } finally {
      setImpersonating(null);
    }
  };

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  return (
    <div className="h-full overflow-auto">
      <header className="h-16 bg-white border-b border-border px-6 flex items-center">
        <h1 className="text-xl font-semibold text-text">Users</h1>
      </header>

      <div className="p-6 max-w-7xl">
        {/* Filters */}
        <div className="flex items-center gap-4 mb-6">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary" />
            <input
              type="text"
              placeholder="Search by name or email..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-full pl-10 pr-4 py-2 bg-background-secondary border border-border rounded-md text-text placeholder:text-text-tertiary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
            />
          </div>
          <div className="w-48">
            <Select
              options={ROLE_OPTIONS}
              value={roleFilter}
              onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
            />
          </div>
          <span className="text-sm text-text-secondary">{total} users</span>
        </div>

        {/* Table */}
        <Card className="overflow-hidden p-0">
          {loading ? (
            <div className="text-center py-12 text-text-secondary">Loading users...</div>
          ) : users.length === 0 ? (
            <div className="text-center py-12">
              <Users className="w-10 h-10 text-text-tertiary mx-auto mb-3" />
              <p className="text-text-secondary font-medium">No users found</p>
              <p className="text-sm text-text-tertiary mt-1">Try adjusting your search or filters</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-background-secondary">
                    <th className="text-left py-3 px-4 text-sm font-medium text-text-secondary">Name</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-text-secondary">Email</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-text-secondary">Role</th>
                    <th className="text-center py-3 px-4 text-sm font-medium text-text-secondary">Level</th>
                    <th className="text-center py-3 px-4 text-sm font-medium text-text-secondary">Trust</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-text-secondary">Created</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-text-secondary">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id} className="border-b border-border last:border-0 hover:bg-background-secondary/50">
                      <td className="py-3 px-4">
                        <span className="text-sm font-medium text-text">
                          {user.first_name} {user.last_name}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-sm text-text-secondary">{user.email || '-'}</span>
                      </td>
                      <td className="py-3 px-4">
                        <RoleBadge role={user.role} />
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="text-sm text-text">{user.level ?? '-'}</span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="text-sm text-text">{user.trust_score}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-sm text-text-secondary">{formatDate(user.created_at)}</span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openEdit(user)} title="Edit">
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleImpersonate(user)}
                            loading={impersonating === user.id}
                            disabled={impersonating !== null && impersonating !== user.id}
                            title="Impersonate"
                            className="text-warning hover:bg-warning/10"
                          >
                            <LogIn className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => { setUserToDelete(user); setDeleteModalOpen(true); }}
                            title="Delete"
                            className="text-error hover:bg-error/10"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4">
            <span className="text-sm text-text-secondary">
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page - 1)}
                disabled={page === 1}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page + 1)}
                disabled={page === totalPages}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      <Modal isOpen={editModalOpen} onClose={() => setEditModalOpen(false)} title="Edit User">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="First Name"
              value={editForm.first_name}
              onChange={(e) => setEditForm({ ...editForm, first_name: e.target.value })}
            />
            <Input
              label="Last Name"
              value={editForm.last_name}
              onChange={(e) => setEditForm({ ...editForm, last_name: e.target.value })}
            />
          </div>
          <Input
            label="Email"
            type="email"
            value={editForm.email}
            onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
          />
          <Select
            label="Role"
            options={ROLE_EDIT_OPTIONS}
            value={editForm.role}
            onChange={(e) => setEditForm({ ...editForm, role: e.target.value as UserRole })}
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Level"
              type="number"
              value={editForm.level}
              onChange={(e) => setEditForm({ ...editForm, level: e.target.value })}
              placeholder="1-10"
            />
            <Input
              label="Trust Score"
              type="number"
              value={editForm.trust_score}
              onChange={(e) => setEditForm({ ...editForm, trust_score: e.target.value })}
              placeholder="0-10"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setEditModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} loading={saving}>Save Changes</Button>
          </div>
        </div>
      </Modal>

      {/* Delete Modal */}
      <Modal isOpen={deleteModalOpen} onClose={() => { setDeleteModalOpen(false); setUserToDelete(null); }} title="Delete User">
        <div className="space-y-4">
          <p className="text-text-secondary">
            Are you sure you want to delete{' '}
            <span className="font-semibold text-text">
              {userToDelete?.first_name} {userToDelete?.last_name}
            </span>
            ? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => { setDeleteModalOpen(false); setUserToDelete(null); }}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete} loading={deleting}>
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
