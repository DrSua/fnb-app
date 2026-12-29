import React from 'react';
import { MenuItem } from '../../types/fnb';

interface MenuItemThumbProps {
  item: Pick<MenuItem, 'name' | 'imageEmoji' | 'imageUrl'>;
  className?: string;
}

/**
 * Hiển thị ảnh món đã tải lên (nếu có) hoặc emoji mặc định trong khung bo góc.
 */
export const MenuItemThumb: React.FC<MenuItemThumbProps> = ({ item, className = '' }) => {
  return (
    <span className={`overflow-hidden flex items-center justify-center shrink-0 ${className}`}>
      {item.imageUrl ? (
        <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
      ) : (
        item.imageEmoji
      )}
    </span>
  );
};
