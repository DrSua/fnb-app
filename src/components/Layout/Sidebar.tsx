import React from 'react';
import {
  BarChart3,
  LayoutDashboard,
  Package,
  RefreshCw,
  Settings,
  ShoppingBag,
  UtensilsCrossed,
} from 'lucide-react';
import { AppTab, BusinessModelMeta } from '../../types/fnb';

interface SidebarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  model: BusinessModelMeta;
  storeName: string;
  storeLogoUrl?: string;
  lowStockCount: number;
  allowedTabs?: AppTab[];
  canManageSettings?: boolean;
  isMobileLayout: boolean;
  isPcPreviewFrame: boolean; // true khi đang xem khung điện thoại trên màn hình máy tính
  onOpenModelSwitcher: () => void;
  onOpenSettings: () => void;
}

const NAV_ITEMS: { id: AppTab; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Tổng Quan', shortLabel: 'Tổng Quan', icon: LayoutDashboard },
  { id: 'pos', label: 'Bán Hàng', shortLabel: 'Bán Hàng', icon: ShoppingBag },
  { id: 'inventory', label: 'Hàng Hóa', shortLabel: 'Hàng Hóa', icon: Package },
  { id: 'menu', label: 'Menu', shortLabel: 'Menu', icon: UtensilsCrossed },
  { id: 'analytics', label: 'Báo cáo', shortLabel: 'Báo cáo', icon: BarChart3 },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  model,
  storeName,
  storeLogoUrl,
  lowStockCount,
  allowedTabs,
  canManageSettings = true,
  isMobileLayout,
  isPcPreviewFrame,
  onOpenModelSwitcher,
  onOpenSettings,
}) => {
  const visibleNavItems = allowedTabs
    ? NAV_ITEMS.filter((it) => allowedTabs.includes(it.id))
    : NAV_ITEMS;
  if (!isMobileLayout) {
    // Thanh điều hướng bên trái cho chế độ Máy tính (Desktop)
    return (
      <aside className="flex w-[224px] xl:w-[244px] shrink-0 flex-col bg-[#1E1B18] text-[#F7F5F0] h-screen sticky top-0 border-r border-black/10 select-none">
        <div className="px-5 pt-5 pb-4 flex items-center gap-3">
          <img
            src={storeLogoUrl || './icon-192.png'}
            alt={storeName}
            className="w-10 h-10 rounded-xl shadow-lg shadow-[#D4AF37]/25 ring-1 ring-[#D4AF37]/45 shrink-0 object-cover bg-[#14110E]"
          />
          <div className="min-w-0">
            <div className="font-black text-[17px] tracking-tight leading-tight text-white">
              <span className="text-[#F3CF6B]">FnB</span> App
            </div>
            <div className="text-[11px] text-[#B8AFA2] truncate">{storeName}</div>
          </div>
        </div>

        <div className="px-4 pb-4">
          <button
            type="button"
            onClick={onOpenModelSwitcher}
            className="w-full text-left rounded-xl bg-white/8 hover:bg-white/14 transition-colors p-3 border border-white/10 group"
            title="Bấm để chuyển đổi mô hình kinh doanh"
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#B8AFA2]">
                Mô hình đang bán
              </span>
              <RefreshCw className="w-3.5 h-3.5 text-[#D95D39] group-hover:rotate-180 transition-transform duration-300" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-lg leading-none">{model.emoji}</span>
              <span className="text-[13px] font-semibold text-white truncate">{model.shortName}</span>
            </div>
            <div className="mt-1.5 text-[10px] text-[#D8D1C5] leading-snug line-clamp-2">
              {model.costingBadge}
            </div>
          </button>
        </div>

        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-all ${
                  isActive
                    ? 'bg-[#D95D39] text-white font-black shadow-md shadow-[#D95D39]/25'
                    : 'text-[#D6CFC3] font-bold hover:bg-white/8 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'inventory' && lowStockCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 text-[11px] font-bold rounded-full tabular-nums ${
                      isActive ? 'bg-white text-[#C93B3B]' : 'bg-[#C93B3B] text-white'
                    }`}
                  >
                    {lowStockCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2">
          {canManageSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium text-[#D6CFC3] hover:bg-white/8 hover:text-white transition-colors"
            >
              <Settings className="w-[17px] h-[17px]" />
              <span>Cài đặt &amp; Sao lưu</span>
            </button>
          )}
          <div className="px-3.5 py-2 rounded-xl bg-[#1F7A5A]/20 border border-[#1F7A5A]/40">
            <div className="text-[11px] font-semibold text-[#6EE7B7]">Bản thử nghiệm 0đ</div>
            <div className="text-[10px] text-[#B8AFA2] leading-snug mt-0.5">
              Lưu cục bộ an toàn trên máy. Có thể xuất Excel / JSON bất cứ lúc nào.
            </div>
          </div>
        </div>
      </aside>
    );
  }

  // Thanh tab đáy chuẩn Mobile App (dùng sticky trong khung preview PC và fixed trên điện thoại thật)
  const navPosition = isPcPreviewFrame ? 'sticky bottom-0 shrink-0' : 'fixed bottom-0 left-0 right-0';

  return (
    <nav
      className={`${navPosition} z-40 bg-[#1E1B18] border-t border-white/10 px-1 pt-2 pb-safe flex items-center justify-around select-none`}
    >
      {visibleNavItems.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTab(item.id)}
            className={`relative flex-1 min-w-0 flex flex-col items-center gap-0.5 py-1.5 rounded-xl text-[11.5px] leading-tight transition-all ${
              isActive ? 'text-[#F3CF6B] font-bold' : 'text-[#C8C0B4] font-medium'
            }`}
          >
            <span
              className={`px-3.5 py-1 rounded-2xl transition-colors ${
                isActive ? 'bg-[#D95D39] text-white' : ''
              }`}
            >
              <Icon className="w-[22px] h-[22px]" />
            </span>
            <span className="whitespace-nowrap tracking-tight">{item.shortLabel}</span>
            {item.id === 'inventory' && lowStockCount > 0 && (
              <span className="absolute top-0.5 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#C93B3B] text-white text-[9.5px] font-semibold flex items-center justify-center tabular-nums">
                {lowStockCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
};
