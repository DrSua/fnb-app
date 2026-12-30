import React, { useEffect, useState } from 'react';
import { Building2, Loader2, Plus, Save, Trash2, UserPlus, Users, X } from 'lucide-react';
import { UserMembership, UserRole } from '../../types/fnb';
import { formatBranchAccessLabel, ROLE_META } from '../../auth/permissions';
import {
  deleteWorkspaceMember,
  listWorkspaceMembers,
  upsertWorkspaceMember,
} from '../../auth/authService';
import { generateId } from '../../utils/format';

interface AccountsRolesModalProps {
  open: boolean;
  workspaceCode: string;
  currentEmail?: string;
  branches: { id: string; name: string }[];
  onSaveBranches: (branches: { id: string; name: string }[]) => void;
  onClose: () => void;
}

export const AccountsRolesModal: React.FC<AccountsRolesModalProps> = ({
  open,
  workspaceCode,
  currentEmail,
  branches,
  onSaveBranches,
  onClose,
}) => {
  const [members, setMembers] = useState<UserMembership[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Branch draft
  const [draftBranches, setDraftBranches] = useState<{ id: string; name: string }[]>(branches);
  const [newBranchName, setNewBranchName] = useState('');

  // Member form
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<UserRole>('staff');
  const [branchIds, setBranchIds] = useState<string[]>(['all']);
  const [active, setActive] = useState(true);

  const loadMembers = async () => {
    setLoading(true);
    setError(null);
    const res = await listWorkspaceMembers(workspaceCode);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Không tải được danh sách tài khoản.');
      return;
    }
    setMembers(res.members);
  };

  useEffect(() => {
    if (open) {
      setDraftBranches(branches.length > 0 ? branches : [{ id: 'cn1', name: 'Chi nhánh chính' }]);
      setMessage(null);
      setError(null);
      void loadMembers();
    }
  }, [open, workspaceCode, branches]);

  if (!open) return null;

  const toggleBranch = (id: string) => {
    if (id === 'all') {
      setBranchIds(['all']);
      return;
    }
    setBranchIds((prev) => {
      const cleaned = prev.filter((x) => x !== 'all');
      if (cleaned.includes(id)) {
        const next = cleaned.filter((x) => x !== id);
        return next.length > 0 ? next : [id];
      }
      return [...cleaned, id];
    });
  };

  const handleAddBranch = () => {
    const clean = newBranchName.trim();
    if (!clean) return;
    const next = [...draftBranches, { id: generateId('cn'), name: clean }];
    setDraftBranches(next);
    onSaveBranches(next);
    setNewBranchName('');
    setMessage(`Đã thêm chi nhánh "${clean}".`);
  };

  const handleRenameBranch = (idx: number, name: string) => {
    setDraftBranches((prev) => prev.map((b, i) => (i === idx ? { ...b, name } : b)));
  };

  const handleSaveBranchesClick = () => {
    const cleaned = draftBranches.map((b, i) => ({
      id: b.id,
      name: b.name.trim() || `Chi nhánh ${i + 1}`,
    }));
    onSaveBranches(cleaned);
    setMessage('Đã lưu danh sách chi nhánh.');
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    const res = await upsertWorkspaceMember(workspaceCode, {
      email,
      fullName,
      role,
      branchIds: role === 'admin' ? ['all'] : branchIds,
      active,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error || 'Không lưu được tài khoản.');
      return;
    }
    setMessage(`Đã lưu phân quyền cho ${res.member?.email}. Người dùng đăng nhập bằng Email OTP để vào quán.`);
    setEmail('');
    setFullName('');
    setRole('staff');
    setBranchIds(draftBranches[0] ? [draftBranches[0].id] : ['all']);
    setActive(true);
    await loadMembers();
  };

  const handleEditMember = (m: UserMembership) => {
    setEmail(m.email);
    setFullName(m.fullName);
    setRole(m.role);
    setBranchIds(m.branchIds.length > 0 ? m.branchIds : ['all']);
    setActive(m.active);
    setMessage(null);
    setError(null);
  };

  const handleDeleteMember = async (m: UserMembership) => {
    if (m.email.toLowerCase() === (currentEmail || '').toLowerCase()) {
      setError('Không thể tự xóa tài khoản Quản Trị đang đăng nhập.');
      return;
    }
    const res = await deleteWorkspaceMember(m.id);
    if (!res.ok) {
      setError(res.error || 'Không xóa được tài khoản.');
      return;
    }
    setMessage(`Đã gỡ tài khoản ${m.email}.`);
    await loadMembers();
  };

  return (
    <div className="fixed inset-0 z-[79] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-1.5 sm:p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-[#E5E0D7] overflow-hidden my-auto max-h-[94vh] flex flex-col">
        <div className="px-4 py-3 sm:px-6 sm:py-4 bg-[#14110E] text-white flex items-start justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/45 text-[#F3CF6B] flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[16px] sm:text-lg font-semibold text-[#F3CF6B] leading-snug">
                Tài khoản &amp; Phân quyền chi nhánh
              </h2>
              <p className="text-[11.5px] text-[#C8C0B4]">
                Quản Trị • Quản Lý • Nhân Viên — giới hạn quyền &amp; dữ liệu theo từng chi nhánh
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {message && (
            <div className="rounded-xl bg-[#E6F4EE] border border-[#1F7A5A]/30 px-3 py-2 text-[12px] text-[#1F7A5A]">
              {message}
            </div>
          )}
          {error && (
            <div className="rounded-xl bg-[#FDEAEA] border border-[#C93B3B]/35 px-3 py-2 text-[12px] text-[#C93B3B]">
              {error}
            </div>
          )}

          {/* 1. Danh sách chi nhánh */}
          <div className="rounded-2xl border border-[#E5E0D7] bg-[#FAF8F5] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#1E1B18]">
                <Building2 className="w-4 h-4 text-[#1F7A5A]" />
                Chi nhánh cửa hàng ({draftBranches.length})
              </div>
              <button
                type="button"
                onClick={handleSaveBranchesClick}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1F7A5A] text-white text-[11px] font-medium"
              >
                <Save className="w-3 h-3" /> Lưu tên CN
              </button>
            </div>

            <div className="space-y-1.5">
              {draftBranches.map((b, idx) => (
                <div key={b.id} className="flex items-center gap-2">
                  <span className="text-[11px] text-[#8C8276] w-10 shrink-0">{b.id}</span>
                  <input
                    type="text"
                    value={b.name}
                    onChange={(e) => handleRenameBranch(idx, e.target.value)}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white border border-[#E5E0D7] text-[12.5px]"
                  />
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={newBranchName}
                onChange={(e) => setNewBranchName(e.target.value)}
                placeholder="Tên chi nhánh mới (VD: Chi nhánh 2 - Gò Vấp)..."
                className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-white border border-[#E5E0D7] text-[12.5px]"
              />
              <button
                type="button"
                onClick={handleAddBranch}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#14110E] text-[#F3CF6B] text-[12px] font-medium shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm
              </button>
            </div>
          </div>

          {/* 2. Form thêm / sửa tài khoản & phân quyền chi nhánh */}
          <form onSubmit={handleSaveMember} className="rounded-2xl border border-[#D4AF37]/45 bg-[#FCF5DE]/50 p-3.5 space-y-3">
            <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#1E1B18]">
              <UserPlus className="w-4 h-4 text-[#B5891B]" />
              Thêm / Cập nhật tài khoản &amp; Phân quyền
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[12.5px]">
              <label className="space-y-1">
                <span className="text-[11.5px] text-[#665E55]">Email (đăng nhập bằng OTP)</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nhanvien@gmail.com"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5E0D7]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11.5px] text-[#665E55]">Họ tên hiển thị</span>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="VD: Nguyễn Văn A"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5E0D7]"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11.5px] text-[#665E55]">Vai trò (3 cấp quyền)</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['admin', 'manager', 'staff'] as UserRole[]).map((r) => {
                  const selected = role === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        setRole(r);
                        if (r === 'admin') setBranchIds(['all']);
                      }}
                      className={`py-2 px-2 rounded-xl border text-[12px] font-medium transition-colors ${
                        selected
                          ? 'bg-[#14110E] text-[#F3CF6B] border-[#14110E]'
                          : 'bg-white text-[#665E55] border-[#E5E0D7]'
                      }`}
                    >
                      {ROLE_META[r].shortLabel}
                    </button>
                  );
                })}
              </div>
              <div className="text-[11px] text-[#665E55]">{ROLE_META[role].description}</div>
            </div>

            {role !== 'admin' && (
              <div className="space-y-1.5">
                <div className="text-[11.5px] text-[#665E55]">Phạm vi chi nhánh được phép truy cập</div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleBranch('all')}
                    className={`px-2.5 py-1.5 rounded-xl border text-[11.5px] font-medium ${
                      branchIds.includes('all')
                        ? 'bg-[#1F7A5A] text-white border-[#1F7A5A]'
                        : 'bg-white text-[#665E55] border-[#E5E0D7]'
                    }`}
                  >
                    Tất cả chi nhánh
                  </button>
                  {draftBranches.map((b) => {
                    const checked = !branchIds.includes('all') && branchIds.includes(b.id);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => toggleBranch(b.id)}
                        className={`px-2.5 py-1.5 rounded-xl border text-[11.5px] font-medium ${
                          checked
                            ? 'bg-[#D95D39] text-white border-[#D95D39]'
                            : 'bg-white text-[#665E55] border-[#E5E0D7]'
                        }`}
                      >
                        {b.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-2 text-[12px] text-[#1E1B18] cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="accent-[#1F7A5A]"
                />
                <span>Cho phép đăng nhập</span>
              </label>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#14110E] hover:bg-[#2A2319] disabled:opacity-60 text-[#F3CF6B] text-[12.5px] font-medium"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Lưu tài khoản
              </button>
            </div>
          </form>

          {/* 3. Danh sách tài khoản hiện có */}
          <div className="space-y-2">
            <div className="text-[13px] font-semibold text-[#1E1B18]">
              Thành viên đã cấp quyền ({members.length})
            </div>

            {loading ? (
              <div className="py-6 text-center text-[12px] text-[#8C8276] flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" /> Đang tải...
              </div>
            ) : members.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E5E0D7] py-5 text-center text-[12px] text-[#8C8276]">
                Chưa có thành viên nào.
              </div>
            ) : (
              <div className="divide-y divide-[#F2EFE9] rounded-xl border border-[#E5E0D7] overflow-hidden">
                {members.map((m) => {
                  const meta = ROLE_META[m.role];
                  return (
                    <div key={m.id} className="px-3 py-2.5 bg-white flex items-center justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center flex-wrap gap-1.5">
                          <span className="font-semibold text-[13px] text-[#1E1B18]">{m.fullName}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${meta.badgeCls}`}>
                            {meta.shortLabel}
                          </span>
                          {!m.active && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FDEAEA] text-[#C93B3B]">
                              Đã khóa
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#665E55] truncate">{m.email}</div>
                        <div className="text-[10.5px] text-[#8C8276]">
                          Chi nhánh: <strong>{formatBranchAccessLabel(m.branchIds, draftBranches)}</strong>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEditMember(m)}
                          className="px-2.5 py-1 rounded-lg bg-[#F7F5F0] border border-[#E5E0D7] text-[11px] font-medium text-[#1E1B18]"
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteMember(m)}
                          className="w-7 h-7 rounded-lg hover:bg-[#FDEAEA] text-[#C93B3B] flex items-center justify-center"
                          aria-label={`Xóa ${m.email}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
