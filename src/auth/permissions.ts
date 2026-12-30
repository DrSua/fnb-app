import { AppTab, Order, UserMembership, UserRole } from '../types/fnb';

export interface RoleMeta {
  label: string;
  shortLabel: string;
  description: string;
  badgeCls: string;
}

export const ROLE_META: Record<UserRole, RoleMeta> = {
  admin: {
    label: 'Quản Trị (Chủ quán)',
    shortLabel: 'Quản Trị',
    description: 'Toàn quyền: xem lợi nhuận, giá vốn, cài đặt quán, đổi mô hình và phân quyền tài khoản/chi nhánh.',
    badgeCls: 'bg-[#14110E] text-[#F3CF6B] border-[#D4AF37]/50',
  },
  manager: {
    label: 'Quản Lý',
    shortLabel: 'Quản Lý',
    description: 'Dùng Tổng Quan (ẩn lợi nhuận ròng), Bán Hàng, Hàng Hóa, Menu, Báo cáo trong chi nhánh được giao.',
    badgeCls: 'bg-[#E6F4EE] text-[#1F7A5A] border-[#1F7A5A]/30',
  },
  staff: {
    label: 'Nhân Viên (Thu ngân)',
    shortLabel: 'Nhân Viên',
    description: 'Chỉ bán hàng ở chi nhánh được giao. Ẩn Tổng Quan, Báo cáo, Lợi nhuận, Giá vốn và Cài đặt.',
    badgeCls: 'bg-[#FDEEE9] text-[#D95D39] border-[#D95D39]/30',
  },
};

export interface RolePermissions {
  allowedTabs: AppTab[];
  canViewProfit: boolean;
  canViewCost: boolean;
  canManageSettings: boolean;
  canManageAccounts: boolean;
  canManageMenu: boolean;
  canManageInventory: boolean;
  canVoidOrder: boolean;
  canAccessAllBranches: boolean;
}

const ALL_TABS: AppTab[] = ['overview', 'pos', 'inventory', 'menu', 'analytics'];

export function getRolePermissions(role?: UserRole | null): RolePermissions {
  // Chế độ dùng thử khi chưa đăng nhập tài khoản: giữ đầy đủ tính năng để test nhanh
  if (!role || role === 'admin') {
    return {
      allowedTabs: ALL_TABS,
      canViewProfit: true,
      canViewCost: true,
      canManageSettings: true,
      canManageAccounts: role === 'admin',
      canManageMenu: true,
      canManageInventory: true,
      canVoidOrder: true,
      canAccessAllBranches: true,
    };
  }

  if (role === 'manager') {
    return {
      allowedTabs: ALL_TABS,
      canViewProfit: false,
      canViewCost: true,
      canManageSettings: false,
      canManageAccounts: false,
      canManageMenu: true,
      canManageInventory: true,
      canVoidOrder: true,
      canAccessAllBranches: false,
    };
  }

  return {
    allowedTabs: ['pos'],
    canViewProfit: false,
    canViewCost: false,
    canManageSettings: false,
    canManageAccounts: false,
    canManageMenu: false,
    canManageInventory: false,
    canVoidOrder: false,
    canAccessAllBranches: false,
  };
}

export function getAllowedBranchIds(membership?: UserMembership | null): string[] | null {
  if (!membership) return null;
  if (membership.role === 'admin' || membership.branchIds.includes('all')) return null;
  return membership.branchIds.length > 0 ? membership.branchIds : ['__none__'];
}

export function getAllowedBranches(
  allBranches: { id: string; name: string }[],
  membership?: UserMembership | null
): { id: string; name: string }[] {
  const allowedIds = getAllowedBranchIds(membership);
  if (allowedIds === null) return allBranches;
  return allBranches.filter((b) => allowedIds.includes(b.id));
}

export function filterOrdersByMembership(
  orders: Order[],
  membership?: UserMembership | null
): Order[] {
  const allowedIds = getAllowedBranchIds(membership);
  if (allowedIds === null) return orders;
  return orders.filter((o) => allowedIds.includes(o.branchId || 'cn1'));
}

export function formatBranchAccessLabel(
  branchIds: string[],
  allBranches: { id: string; name: string }[]
): string {
  if (!branchIds || branchIds.length === 0 || branchIds.includes('all')) {
    return 'Tất cả chi nhánh';
  }
  const map = new Map(allBranches.map((b) => [b.id, b.name]));
  return branchIds.map((id) => map.get(id) || id).join(', ');
}
