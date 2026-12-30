import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { User } from '@supabase/supabase-js';
import { UserMembership } from '../../types/fnb';
import { formatBranchAccessLabel, ROLE_META } from '../../auth/permissions';
import { sendEmailOtp, verifyEmailOtp } from '../../auth/authService';

interface AuthOtpModalProps {
  open: boolean;
  user: User | null;
  membership: UserMembership | null;
  workspaceCode: string;
  allBranches: { id: string; name: string }[];
  authError?: string | null;
  onVerified: (user: User) => void;
  onSignOut: () => void;
  onOpenAccountsRoles: () => void;
  onClose: () => void;
}

export const AuthOtpModal: React.FC<AuthOtpModalProps> = ({
  open,
  user,
  membership,
  workspaceCode,
  allBranches,
  authError,
  onVerified,
  onSignOut,
  onOpenAccountsRoles,
  onClose,
}) => {
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (open) {
      setError(null);
      setNotice(null);
      if (!user) {
        setStep('email');
        setOtp('');
      }
    }
  }, [open, user]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  if (!open) return null;

  const handleSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);
    const res = await sendEmailOtp(email);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Không gửi được mã OTP.');
      return;
    }
    setStep('otp');
    setCooldown(60);
    setNotice(`Đã gửi mã xác thực OTP 6 số tới ${email.trim().toLowerCase()}. Vui lòng kiểm tra hộp thư (hoặc Spam).`);
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await verifyEmailOtp(email, otp);
    setLoading(false);
    if (!res.ok || !res.user) {
      setError(res.error || 'Mã OTP không chính xác.');
      return;
    }
    onVerified(res.user);
  };

  const roleMeta = membership ? ROLE_META[membership.role] : null;

  return (
    <div className="fixed inset-0 z-[78] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-1.5 sm:p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden my-auto">
        <div className="px-4 py-3 sm:px-6 sm:py-4 bg-[#14110E] text-white flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/45 text-[#F3CF6B] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[16px] sm:text-lg font-semibold text-[#F3CF6B] leading-snug">
                {user ? 'Tài khoản & Phân quyền' : 'Đăng nhập / Tạo tài khoản OTP'}
              </h2>
              <p className="text-[11.5px] text-[#C8C0B4]">
                Mã quán: <span className="font-medium text-white">{workspaceCode}</span>
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          {user && membership ? (
            <>
              <div className="rounded-2xl bg-[#FAF8F5] border border-[#E5E0D7] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-[15px] text-[#1E1B18] truncate">
                      {membership.fullName}
                    </div>
                    <div className="text-[12px] text-[#665E55] truncate">{membership.email}</div>
                  </div>
                  {roleMeta && (
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border shrink-0 ${roleMeta.badgeCls}`}>
                      {roleMeta.shortLabel}
                    </span>
                  )}
                </div>
                <div className="text-[12px] text-[#4A433C] pt-2 border-t border-[#E5E0D7] space-y-1">
                  <div>
                    <span className="text-[#8C8276]">Chi nhánh được phép: </span>
                    <strong className="text-[#1E1B18]">
                      {formatBranchAccessLabel(membership.branchIds, allBranches)}
                    </strong>
                  </div>
                  {roleMeta && <div className="text-[11px] text-[#665E55]">{roleMeta.description}</div>}
                </div>
              </div>

              {membership.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAccountsRoles();
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#14110E] hover:bg-[#2A2319] text-[#F3CF6B] text-[13px] font-medium flex items-center justify-center gap-2 transition-colors"
                >
                  <Users className="w-4 h-4" />
                  Quản lý tài khoản &amp; Phân quyền chi nhánh
                </button>
              )}

              <button
                type="button"
                onClick={onSignOut}
                className="w-full py-2.5 px-4 rounded-xl border border-[#C93B3B]/35 bg-[#FDEAEA] text-[#C93B3B] text-[13px] font-medium flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                Đăng xuất
              </button>
            </>
          ) : user && authError ? (
            <div className="space-y-3">
              <div className="rounded-xl bg-[#FDEAEA] border border-[#C93B3B]/35 p-3.5 text-[12.5px] text-[#991B1B] leading-relaxed">
                {authError}
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="w-full py-2.5 rounded-xl bg-[#14110E] text-[#F3CF6B] text-[13px] font-medium flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" /> Đăng nhập bằng email khác
              </button>
            </div>
          ) : step === 'email' ? (
            <form onSubmit={handleSendOtp} className="space-y-3.5">
              <div className="rounded-xl bg-[#FCF5DE] border border-[#D4AF37]/45 p-3 text-[12px] text-[#7D4D06] leading-relaxed">
                Xác thực bằng <strong>mã OTP 6 số gửi qua Email (miễn phí 0đ)</strong>. Tài khoản đăng ký đầu tiên của quán sẽ tự động làm <strong>Quản Trị (Chủ quán)</strong>.
              </div>

              <label className="block space-y-1">
                <span className="text-[12px] font-medium text-[#1E1B18]">Email đăng nhập</span>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#8C8276] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    autoFocus
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="VD: chuquan@gmail.com"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F7F5F0] border border-[#E5E0D7] text-[13.5px] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                  />
                </div>
              </label>

              {error && (
                <div className="rounded-xl bg-[#FDEAEA] border border-[#C93B3B]/35 px-3 py-2 text-[12px] text-[#C93B3B]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-[#14110E] hover:bg-[#2A2319] disabled:opacity-60 text-[#F3CF6B] text-[13.5px] font-medium flex items-center justify-center gap-2 transition-colors"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                Gửi mã OTP 6 số
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-3.5">
              {notice && (
                <div className="rounded-xl bg-[#E6F4EE] border border-[#1F7A5A]/30 px-3 py-2 text-[12px] text-[#1F7A5A] flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{notice}</span>
                </div>
              )}

              <label className="block space-y-1">
                <span className="text-[12px] font-medium text-[#1E1B18]">Nhập mã OTP 6 chữ số</span>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#8C8276] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    required
                    autoFocus
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••••"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F7F5F0] border border-[#E5E0D7] text-[18px] tracking-[0.35em] font-semibold text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                  />
                </div>
              </label>

              {error && (
                <div className="rounded-xl bg-[#FDEAEA] border border-[#C93B3B]/35 px-3 py-2 text-[12px] text-[#C93B3B]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-[#1F7A5A] hover:bg-[#176147] disabled:opacity-60 text-white text-[13.5px] font-medium flex items-center justify-center gap-2 transition-colors"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                Xác nhận đăng nhập
              </button>

              <div className="flex items-center justify-between text-[12px]">
                <button
                  type="button"
                  onClick={() => {
                    setStep('email');
                    setOtp('');
                    setError(null);
                  }}
                  className="text-[#665E55] hover:text-[#1E1B18]"
                >
                  ← Đổi email
                </button>
                <button
                  type="button"
                  disabled={cooldown > 0 || loading}
                  onClick={() => void handleSendOtp()}
                  className="text-[#B5891B] font-medium disabled:text-[#B8AFA2]"
                >
                  {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : 'Gửi lại mã OTP'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
