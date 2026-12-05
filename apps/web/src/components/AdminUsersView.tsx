import { UserPlus, UsersThree } from '@phosphor-icons/react';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import type { UserProfile, UserRole } from '../types/api';
import { DoubleBezelCard } from './DoubleBezelCard';
import { MotionButton } from './MotionButton';

export function AdminUsersView() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('FOREST_RESEARCHER');
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadUsers() {
    const list = await api.listUsers();
    setUsers(list);
  }

  useEffect(() => {
    void loadUsers();
  }, []);

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    setError(null);
    try {
      await api.createUser({ name, email, password, role });
      setName('');
      setEmail('');
      setPassword('');
      setMsg('User account created');
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user');
    }
  }

  async function handleToggleStatus(user: UserProfile) {
    await api.updateUser(user.user_id, {
      status: user.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE',
    });
    await loadUsers();
  }

  async function handleChangeRole(user: UserProfile, newRole: UserRole) {
    await api.updateUser(user.user_id, { role: newRole });
    await loadUsers();
  }

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <div className="xl:col-span-4">
        <DoubleBezelCard innerClassName="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <UserPlus size={18} className="text-[#10B981]" />
            <h2 className="text-sm font-semibold text-[#F3F6F1]">
              Provision Platform User
            </h2>
          </div>

          <form onSubmit={handleCreateUser} className="space-y-3.5">
            <div>
              <label className="block text-xs text-[#F3F6F1]/75 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl bg-[#0B1410] px-3 py-2 text-xs text-[#F3F6F1] ring-1 ring-[#F3F6F1]/14"
              />
            </div>

            <div>
              <label className="block text-xs text-[#F3F6F1]/75 mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl bg-[#0B1410] px-3 py-2 text-xs text-[#F3F6F1] ring-1 ring-[#F3F6F1]/14"
              />
            </div>

            <div>
              <label className="block text-xs text-[#F3F6F1]/75 mb-1">
                Initial Password (min 8 chars)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl bg-[#0B1410] px-3 py-2 text-xs text-[#F3F6F1] ring-1 ring-[#F3F6F1]/14"
              />
            </div>

            <div>
              <label className="block text-xs text-[#F3F6F1]/75 mb-1">
                Assigned Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full rounded-xl bg-[#0B1410] px-3 py-2 text-xs text-[#F3F6F1] ring-1 ring-[#F3F6F1]/14"
              >
                <option value="ADMINISTRATOR">Administrator</option>
                <option value="FOREST_RESEARCHER">Forest Researcher</option>
                <option value="MONITORING_OFFICER">Monitoring Officer</option>
              </select>
            </div>

            {msg && (
              <div className="rounded-xl bg-[#10B981]/12 p-2.5 text-xs text-[#10B981]">
                {msg}
              </div>
            )}
            {error && (
              <div className="rounded-xl bg-rose-500/10 p-2.5 text-xs text-rose-300">
                {error}
              </div>
            )}

            <MotionButton type="submit" className="w-full">
              Create User Account
            </MotionButton>
          </form>
        </DoubleBezelCard>
      </div>

      <div className="xl:col-span-8">
        <DoubleBezelCard innerClassName="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <UsersThree size={18} className="text-[#10B981]" />
            <h2 className="text-base font-semibold text-[#F3F6F1]">
              Role-Based Access Directory
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#F3F6F1]/10 font-mono text-[10px] uppercase tracking-wider text-[#F3F6F1]/55">
                  <th className="py-2.5 pr-4">Name</th>
                  <th className="py-2.5 pr-4">Email</th>
                  <th className="py-2.5 pr-4">Role</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F6F1]/8">
                {users.map((u) => (
                  <tr key={u.user_id}>
                    <td className="py-3 pr-4 font-semibold text-[#F3F6F1]">
                      {u.name}
                    </td>
                    <td className="py-3 pr-4 font-mono text-[#F3F6F1]/70">
                      {u.email}
                    </td>
                    <td className="py-3 pr-4">
                      <select
                        value={u.role}
                        onChange={(e) =>
                          handleChangeRole(u, e.target.value as UserRole)
                        }
                        className="rounded-lg bg-[#0B1410] px-2.5 py-1 text-[11px] text-[#F3F6F1] ring-1 ring-[#F3F6F1]/12"
                      >
                        <option value="ADMINISTRATOR">Administrator</option>
                        <option value="FOREST_RESEARCHER">Forest Researcher</option>
                        <option value="MONITORING_OFFICER">Monitoring Officer</option>
                      </select>
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] ${
                          u.status === 'ACTIVE'
                            ? 'bg-[#10B981]/15 text-[#10B981]'
                            : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="py-3">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(u)}
                        className="rounded-full bg-[#F3F6F1]/[0.07] px-3 py-1 text-[11px] text-[#F3F6F1] hover:bg-[#10B981] hover:text-[#0B1410] transition-colors cursor-pointer"
                      >
                        {u.status === 'ACTIVE' ? 'Disable' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DoubleBezelCard>
      </div>
    </div>
  );
}
