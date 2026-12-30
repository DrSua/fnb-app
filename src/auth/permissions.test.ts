import { describe, expect, it } from 'vitest';
import {
  filterOrdersByMembership,
  getAllowedBranches,
  getRolePermissions,
} from './permissions';
import { Order, UserMembership } from '../types/fnb';

const branches = [
  { id: 'cn1', name: 'Chi nhánh 1' },
  { id: 'cn2', name: 'Chi nhánh 2' },
];

const sampleOrders: Order[] = [
  {
    id: 'o1',
    orderCode: 'HD01',
    createdAt: '2026-12-30T10:00:00.000Z',
    modelId: 'buffet_skewer',
    orderType: 'dine_in',
    channelId: 'dine_in',
    channelName: 'Tại quán',
    branchId: 'cn1',
    pax: 2,
    items: [],
    subtotal: 138000,
    discountAmount: 0,
    finalTotal: 138000,
    commissionPercent: 0,
    commissionAmount: 0,
    totalCogs: 50000,
    grossProfit: 88000,
    netContribution: 88000,
    paymentMethod: 'cash',
    status: 'completed',
    deductions: [],
  },
  {
    id: 'o2',
    orderCode: 'HD02',
    createdAt: '2026-12-30T11:00:00.000Z',
    modelId: 'buffet_skewer',
    orderType: 'dine_in',
    channelId: 'dine_in',
    channelName: 'Tại quán',
    branchId: 'cn2',
    pax: 2,
    items: [],
    subtotal: 158000,
    discountAmount: 0,
    finalTotal: 158000,
    commissionPercent: 0,
    commissionAmount: 0,
    totalCogs: 60000,
    grossProfit: 98000,
    netContribution: 98000,
    paymentMethod: 'vietqr',
    status: 'completed',
    deductions: [],
  },
];

describe('RBAC permissions & branch scoping', () => {
  it('phân quyền đúng cho Quản Trị, Quản Lý và Nhân Viên', () => {
    const admin = getRolePermissions('admin');
    expect(admin.canViewProfit).toBe(true);
    expect(admin.canManageSettings).toBe(true);
    expect(admin.canManageAccounts).toBe(true);
    expect(admin.allowedTabs).toContain('analytics');

    const manager = getRolePermissions('manager');
    expect(manager.canViewProfit).toBe(false);
    expect(manager.canViewCost).toBe(true);
    expect(manager.canManageSettings).toBe(false);
    expect(manager.canManageAccounts).toBe(false);
    expect(manager.allowedTabs).toContain('inventory');

    const staff = getRolePermissions('staff');
    expect(staff.allowedTabs).toEqual(['pos']);
    expect(staff.canViewProfit).toBe(false);
    expect(staff.canViewCost).toBe(false);
    expect(staff.canVoidOrder).toBe(false);
  });

  it('lọc đúng chi nhánh và đơn hàng theo phân quyền chi nhánh', () => {
    const adminMember: UserMembership = {
      id: 'm1',
      workspaceCode: 'quan-mac-dinh',
      email: 'admin@shop.vn',
      fullName: 'Chủ quán',
      role: 'admin',
      branchIds: ['all'],
      active: true,
    };
    const mgrCn2: UserMembership = {
      id: 'm2',
      workspaceCode: 'quan-mac-dinh',
      email: 'ql2@shop.vn',
      fullName: 'Quản lý CN2',
      role: 'manager',
      branchIds: ['cn2'],
      active: true,
    };

    expect(getAllowedBranches(branches, adminMember)).toHaveLength(2);
    expect(filterOrdersByMembership(sampleOrders, adminMember)).toHaveLength(2);

    expect(getAllowedBranches(branches, mgrCn2).map((b) => b.id)).toEqual(['cn2']);
    expect(filterOrdersByMembership(sampleOrders, mgrCn2).map((o) => o.id)).toEqual(['o2']);
  });
});
