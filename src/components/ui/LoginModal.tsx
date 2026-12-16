import { useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { ShieldCheck, X, AlertTriangle, Loader2 } from 'lucide-react';
import {
  ALLOWED_ADMIN_EMAILS,
  auth,
  googleProvider,
  isEmailAllowedAdmin,
  isFirebaseConfigured,
} from '../../firebase';
import type { AdminUser } from '../../types/sarpras';

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (user: AdminUser) => void;
}

export function LoginModal({ open, onClose, onSuccess }: LoginModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  async function handleGoogleLogin() {
    setError('');

    if (!isFirebaseConfigured || !auth) {
      setError(
        'Konfigurasi Firebase belum lengkap. Pastikan Environment Variables VITE_FIREBASE_* sudah diisi.'
      );
      return;
    }

    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;

      if (!user.email || !isEmailAllowedAdmin(user.email)) {
        await signOut(auth);
        setError(
          'Akses Ditolak: Akun Gmail Anda tidak terdaftar sebagai Admin Sarpras SMKN 3 Madiun.'
        );
        return;
      }

      onSuccess({
        uid: user.uid,
        email: user.email,
        role: 'admin',
        displayName: user.displayName || 'Admin Sarpras',
        photoURL: user.photoURL || undefined,
      });
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Jendela login Google ditutup sebelum selesai.');
      } else if (code === 'auth/unauthorized-domain') {
        setError(
          'Domain aplikasi belum ditambahkan ke Authorized Domains di Firebase Authentication.'
        );
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Gagal masuk dengan Google. Silakan coba lagi.'
        );
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
    >
      <div className="w-full max-w-md rounded-[20px] bg-white shadow-2xl animate-slide-up overflow-hidden">
        <div
          className="flex items-center justify-between px-6 py-4 text-white"
          style={{
            background: 'linear-gradient(135deg, #080D1E 0%, #1E293B 100%)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#2563EB] text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 id="login-modal-title" className="text-base font-bold">
                Login Admin Sarpras
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Autentikasi Google (Gmail Terdaftar)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-blue-100 hover:bg-white/10 hover:text-white transition-colors"
            aria-label="Tutup form login"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="rounded-lg border border-[#BAE6FD] bg-[#E0F2FE]/60 p-3.5 text-xs text-[#1E3A8A] leading-relaxed">
            <p className="font-semibold">Akses Terbatas Admin Sekolah</p>
            <p className="mt-1 text-slate-700">
              Hanya akun Gmail yang terdaftar dalam daftar whitelist{' '}
              <code className="font-mono font-semibold text-[#1E3A8A]">
                ALLOWED_ADMIN_EMAILS
              </code>{' '}
              yang dapat masuk ke Dashboard Admin.
            </p>
            <p className="mt-1.5 text-[11px] text-slate-600 font-mono break-all">
              Terdaftar: {ALLOWED_ADMIN_EMAILS.join(', ')}
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-800">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-800 shadow-xs hover:bg-[#E0F2FE]/50 hover:border-[#1E3A8A] disabled:opacity-60 transition-colors"
          >
            {loading ? (
              <Loader2 className="h-5 w-5 animate-spin text-[#1E3A8A]" />
            ) : (
              <svg
                className="h-5 w-5 shrink-0"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
            )}
            <span>
              {loading
                ? 'Memverifikasi Akun Google...'
                : 'Login Admin dengan Google (Gmail)'}
            </span>
          </button>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
