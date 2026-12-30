import { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { getSupabaseClient, getSupabaseConfig } from '../storage/supabaseSync';
import { UserMembership, UserRole } from '../types/fnb';

interface RawMembershipRow {
  id: string;
  workspace_code: string;
  user_id: string | null;
  email: string;
  full_name: string;
  role: UserRole;
  branch_ids: string[] | null;
  active: boolean;
  created_at?: string;
}

function mapRow(row: RawMembershipRow): UserMembership {
  return {
    id: row.id,
    workspaceCode: row.workspace_code,
    userId: row.user_id,
    email: row.email,
    fullName: row.full_name || row.email.split('@')[0] || 'Thành viên',
    role: row.role,
    branchIds: Array.isArray(row.branch_ids) && row.branch_ids.length > 0 ? row.branch_ids : ['all'],
    active: Boolean(row.active),
    createdAt: row.created_at,
  };
}

export async function sendEmailOtp(email: string): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: 'Chưa cấu hình kết nối Supabase Cloud.' };
  }
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, error: 'Email không hợp lệ.' };
  }
  const { error } = await client.auth.signInWithOtp({
    email: cleanEmail,
    options: {
      shouldCreateUser: true,
    },
  });
  if (error) {
    return { ok: false, error: error.message || 'Không gửi được mã OTP. Vui lòng thử lại.' };
  }
  return { ok: true };
}

export async function verifyEmailOtp(
  email: string,
  token: string
): Promise<{ ok: boolean; user?: User; error?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: 'Chưa cấu hình kết nối Supabase Cloud.' };
  }
  const cleanEmail = email.trim().toLowerCase();
  const cleanToken = token.replace(/\D/g, '').trim();
  if (cleanToken.length < 6) {
    return { ok: false, error: 'Vui lòng nhập đủ mã OTP 6 chữ số từ email.' };
  }
  const { data, error } = await client.auth.verifyOtp({
    email: cleanEmail,
    token: cleanToken,
    type: 'email',
  });
  if (error || !data.user) {
    return { ok: false, error: error?.message || 'Mã OTP không đúng hoặc đã hết hạn.' };
  }
  return { ok: true, user: data.user };
}

export async function getCurrentAuthSession(): Promise<Session | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data.session ?? null;
}

export function subscribeAuthState(
  callback: (event: AuthChangeEvent, session: Session | null) => void
): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};
  const { data } = client.auth.onAuthStateChange(callback);
  return () => data.subscription.unsubscribe();
}

export async function signOutAuth(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
}

export async function resolveOrBootstrapMembership(
  workspaceCode: string,
  user: User
): Promise<{ ok: boolean; membership?: UserMembership; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Chưa kết nối Supabase.' };
  const email = (user.email || '').trim().toLowerCase();
  if (!email) return { ok: false, error: 'Tài khoản không có email hợp lệ.' };

  const { data: existing, error: selErr } = await client
    .from('fnb_user_memberships')
    .select('*')
    .eq('workspace_code', workspaceCode)
    .ilike('email', email)
    .maybeSingle();

  if (selErr) {
    return { ok: false, error: selErr.message };
  }

  if (existing) {
    const row = existing as RawMembershipRow;
    if (!row.active) {
      return { ok: false, error: 'Tài khoản này đã bị Quản Trị tạm khóa.' };
    }
    if (!row.user_id) {
      await client
        .from('fnb_user_memberships')
        .update({ user_id: user.id, updated_at: new Date().toISOString() })
        .eq('id', row.id);
      row.user_id = user.id;
    }
    return { ok: true, membership: mapRow(row) };
  }

  // Nếu quán chưa có tài khoản nào -> tài khoản xác thực OTP đầu tiên tự trở thành Quản Trị (Chủ quán)
  const { count, error: countErr } = await client
    .from('fnb_user_memberships')
    .select('id', { count: 'exact', head: true })
    .eq('workspace_code', workspaceCode);

  if (countErr) {
    return { ok: false, error: countErr.message };
  }

  if ((count ?? 0) === 0) {
    const { data: created, error: insErr } = await client
      .from('fnb_user_memberships')
      .insert({
        workspace_code: workspaceCode,
        user_id: user.id,
        email,
        full_name: email.split('@')[0] || 'Chủ quán',
        role: 'admin',
        branch_ids: ['all'],
        active: true,
      })
      .select('*')
      .single();

    if (insErr || !created) {
      return { ok: false, error: insErr?.message || 'Không khởi tạo được quyền Quản Trị.' };
    }
    return { ok: true, membership: mapRow(created as RawMembershipRow) };
  }

  return {
    ok: false,
    error: `Email ${email} chưa được Quản Trị cấp quyền vào quán (${workspaceCode}). Hãy nhờ Chủ quán thêm email trong mục Tài khoản & Phân quyền.`,
  };
}

export async function listWorkspaceMembers(
  workspaceCode?: string
): Promise<{ ok: boolean; members: UserMembership[]; error?: string }> {
  const client = getSupabaseClient();
  const ws = workspaceCode || getSupabaseConfig()?.workspaceCode || 'quan-mac-dinh';
  if (!client) return { ok: false, members: [], error: 'Chưa kết nối Supabase.' };

  const { data, error } = await client
    .from('fnb_user_memberships')
    .select('*')
    .eq('workspace_code', ws)
    .order('created_at', { ascending: true });

  if (error) {
    return { ok: false, members: [], error: error.message };
  }
  return { ok: true, members: ((data || []) as RawMembershipRow[]).map(mapRow) };
}

export async function upsertWorkspaceMember(
  workspaceCode: string,
  payload: {
    email: string;
    fullName: string;
    role: UserRole;
    branchIds: string[];
    active: boolean;
  }
): Promise<{ ok: boolean; member?: UserMembership; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Chưa kết nối Supabase.' };
  const cleanEmail = payload.email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, error: 'Email không hợp lệ.' };
  }

  const branchIds = payload.role === 'admin' || payload.branchIds.includes('all') || payload.branchIds.length === 0
    ? ['all']
    : payload.branchIds;

  const { data, error } = await client
    .from('fnb_user_memberships')
    .upsert(
      {
        workspace_code: workspaceCode,
        email: cleanEmail,
        full_name: payload.fullName.trim() || cleanEmail.split('@')[0],
        role: payload.role,
        branch_ids: branchIds,
        active: payload.active,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'workspace_code,email' }
    )
    .select('*')
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message || 'Không lưu được tài khoản.' };
  }
  return { ok: true, member: mapRow(data as RawMembershipRow) };
}

export async function deleteWorkspaceMember(id: string): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Chưa kết nối Supabase.' };
  const { error } = await client.from('fnb_user_memberships').delete().eq('id', id);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
