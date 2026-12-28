import React from 'react';
import {
  BarChart3,
  BookOpen,
  ChefHat,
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
  lowStockCount: number;
  onOpenModelSwitcher: () => void;
  onOpenSettings: () => void;
}

const NAV_ITEMS: { id: AppTab; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'pos', label: 'Bán hàng (POS)', shortLabel: 'POS', icon: ShoppingBag },
  { id: 'inventory', label: 'Kho & Nhập hàng', shortLabel: 'Kho', icon: Package },
  { id: 'menu', label: 'Thực đơn & Giá vốn', shortLabel: 'Menu', icon: UtensilsCrossed },
  { id: 'analytics', label: 'Báo cáo & Lãi lỗ', shortLabel: 'Báo cáo', icon: BarChart3 },
  { id: 'playbook', label: 'Cẩm nang F&B & 0đ', shortLabel: 'Cẩm nang', icon: BookOpen },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  model,
  storeName,
  lowStockCount,
  onOpenModelSwitcher,
  onOpenSettings,
}) => {
  return (
    <>
      {/* Thanh điều hướng bên trái cho Desktop & Tablet ngang */}
      <aside className="hidden md:flex md:w-[216px] xl:w-[244px] md:shrink-0 md:flex-col bg-[#1E1B18] text-[#F7F5F0] h-screen sticky top-0 border-r border-black/10 select-none">
        {/* Logo thương hiệu */}
        <div className="px-5 pt-5 pb-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#D95D39] flex items-center justify-center shadow-lg shadow-[#D95D39]/25 shrink-0">
            <ChefHat className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-[17px] tracking-tight leading-tight text-white">
              F&amp;B App
            </div>
            <div className="text-[11px] text-[#B8AFA2] truncate">{storeName}</div>
          </div>
        </div>

        {/* Thẻ mô hình đang chạy */}
        <div className="px-4 pb-4">
          <button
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

        {/* Menu chính */}
        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium transition-all ${
                  isActive
                    ? 'bg-[#D95D39] text-white shadow-md shadow-[#D95D39]/25'
                    : 'text-[#D6CFC3] hover:bg-white/8 hover:text-white'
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

        {/* Nút cài đặt & thông tin bản miễn phí */}
        <div className="p-3 border-t border-white/10 space-y-2">
          <button
            onClick={onOpenSettings}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium text-[#D6CFC3] hover:bg-white/8 hover:text-white transition-colors"
          >
            <Settings className="w-[17px] h-[17px]" />
            <span>Cài đặt &amp; Sao lưu</span>
          </button>
          <div className="px-3.5 py-2 rounded-xl bg-[#1F7A5A]/20 border border-[#1F7A5A]/40">
            <div className="text-[11px] font-semibold text-[#6EE7B7]">Bản thử nghiệm 0đ</div>
            <div className="text-[10px] text-[#B8AFA2] leading-snug mt-0.5">
              Lưu cục bộ an toàn trên máy. Có thể xuất Excel / JSON bất cứ lúc nào.
            </div>
          </div>
        </div>
      </aside>

      {/* Thanh điều hướng dưới cùng cho màn hình nhỏ / điện thoại */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#1E1B18] border-t border-white/10 px-1 py-1.5 flex items-center justify-around">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`relative flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-lg text-[10px] font-medium transition-colors ${
                isActive ? 'text-[#FF8A65]' : 'text-[#C8C0B4]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.shortLabel}</span>
              {item.id === 'inventory' && lowStockCount > 0 && (
                <span className="absolute top-0.5 right-1 w-4 h-4 rounded-full bg-[#C93B3B] text-white text-[9px] font-bold flex items-center justify-center">
                  {lowStockCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </>
  );
};
