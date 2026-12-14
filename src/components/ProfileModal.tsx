import React, { useEffect, useState } from 'react';
import { X, KeyRound, LogOut, Shield, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiGet, apiSend } from '../lib/api';
import type { AuthUser } from '../../shared/types';

interface ProfileModalProps {
  user: AuthUser;
  onClose: () => void;
  onLogout: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ user, onClose, onLogout }) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [usersList, setUsersList] = useState<AuthUser[]>([]);
  const [resetEmail, setResetEmail] = useState('');
  const [issuedToken, setIssuedToken] = useState<string | null>(null);

  useEffect(() => {
    apiGet<AuthUser[]>('/api/auth/users')
      .then(setUsersList)
      .catch(() => {});
  }, []);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const res = await apiSend<{ message: string }>('/api/auth/change-password', 'POST', {
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccess(res.message);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleIssueToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIssuedToken(null);
    try {
      const res = await apiSend<{ reset_token: string; email: string }>(
        '/api/auth/issue-reset-token',
        'POST',
        { email: resetEmail }
      );
      setIssuedToken(res.reset_token);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">User Profile &amp; Security</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Authenticated session details and account password controls
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close profile modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Account Details */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs">
          <div>
            <div className="text-slate-500">User ID</div>
            <div className="font-mono-tabular font-semibold text-slate-900 mt-0.5">#{user.id}</div>
          </div>
          <div>
            <div className="text-slate-500">Full Name</div>
            <div className="font-semibold text-slate-900 mt-0.5">{user.full_name}</div>
          </div>
          <div>
            <div className="text-slate-500">Email</div>
            <div className="text-slate-800 mt-0.5 truncate">{user.email}</div>
          </div>
          <div>
            <div className="text-slate-500">Role &amp; Team</div>
            <div className="text-slate-800 mt-0.5">
              {user.role} · {user.team_id}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Account Status</div>
            <div className="font-semibold text-emerald-700 mt-0.5">{user.account_status}</div>
          </div>
          <div>
            <div className="text-slate-500">Created At</div>
            <div className="font-mono-tabular text-slate-700 mt-0.5">{user.created_at}</div>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Change Password */}
        <form onSubmit={handleChangePassword} className="space-y-3 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <KeyRound className="w-4 h-4 text-sky-600" />
            <span>Change Account Password</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input
              type="password"
              required
              placeholder="Current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-lg"
            />
            <input
              type="password"
              required
              placeholder="New password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-lg"
            />
            <input
              type="password"
              required
              placeholder="Confirm new"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg disabled:opacity-50"
          >
            {saving ? 'Updating...' : 'Update Password'}
          </button>
        </form>

        {/* Manager One-Time Reset Token Utility (for offline/no-SMTP reset workflows) */}
        {user.role === 'MANAGER' && (
          <div className="space-y-3 border-t border-slate-100 pt-4 text-xs">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Shield className="w-4 h-4 text-sky-600" />
              <span>Manager Reset Token Issuance (15-Min Expiry)</span>
            </div>
            <p className="text-slate-500">
              Issue a one-time password reset token when external SMTP email delivery is unconfigured.
            </p>
            <form onSubmit={handleIssueToken} className="flex gap-2">
              <select
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                className="flex-1 px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="">Select registered user email...</option>
                {usersList.map((u) => (
                  <option key={u.id} value={u.email}>
                    {u.full_name} ({u.email})
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="px-4 py-2 font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap"
              >
                Issue Token
              </button>
            </form>
            {issuedToken && (
              <div className="p-3 bg-slate-900 text-cyan-300 font-mono rounded-lg break-all">
                One-time reset token: {issuedToken}
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
          >
            Close
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </div>
  );
};
