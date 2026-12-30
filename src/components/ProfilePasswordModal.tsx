import React, { useState } from 'react';
import { KeyRound, X } from 'lucide-react';
import { AuthUser } from '../types';

interface ProfilePasswordModalProps {
  user: AuthUser;
  roleLabel: string;
  currentStoredPassword: string;
  onClose: () => void;
  onChangePassword: (newPassword: string) => void;
}

export const ProfilePasswordModal: React.FC<ProfilePasswordModalProps> = ({
  user,
  roleLabel,
  currentStoredPassword,
  onClose,
  onChangePassword,
}) => {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (oldPassword !== currentStoredPassword) {
      setError('Password lama tidak sesuai.');
      return;
    }
    if (newPassword.trim().length < 4) {
      setError('Password baru minimal 4 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi password baru tidak cocok.');
      return;
    }
    onChangePassword(newPassword.trim());
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Profil dan Ganti Password"
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 w-full max-w-md overflow-hidden shadow-xl"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-school-900" />
            <h2 className="text-base font-bold text-slate-900">Profil &amp; Ganti Password</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Profile Summary */}
          <div className="flex items-center gap-3.5 p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="w-11 h-11 rounded-full bg-school-900 text-white font-bold text-sm flex items-center justify-center shrink-0">
              {user.avatarInitials}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate">{user.name}</p>
              <p className="text-xs text-slate-600 mt-0.5">{roleLabel}</p>
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                Username: {user.username} · {user.nipOrNisn}
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Password Lama
            </label>
            <input
              type="password"
              required
              value={oldPassword}
              onChange={(e) => {
                setOldPassword(e.target.value);
                setError('');
              }}
              placeholder="Masukkan password saat ini"
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm outline-none focus:border-school-700"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Password Baru
            </label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                setError('');
              }}
              placeholder="Minimal 4 karakter"
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm outline-none focus:border-school-700"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Konfirmasi Password Baru
            </label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setError('');
              }}
              placeholder="Ulangi password baru"
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm outline-none focus:border-school-700"
            />
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </div>

        <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            className="h-9 px-4 bg-school-900 hover:bg-school-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
          >
            Simpan Password Baru
          </button>
        </div>
      </form>
    </div>
  );
};
