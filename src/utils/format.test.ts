import { describe, expect, it } from 'vitest';
import {
  formatCompactVnd,
  formatLiveVietnameseMoneyText,
  formatMoneyInput,
  matchesSmartSearch,
  parseMoneyInputDigits,
  parseVietnameseMoneyInput,
} from './format';

describe('formatCompactVnd', () => {
  it('hiển thị tiền gọn đúng chuẩn K / Tr / Tỷ', () => {
    expect(formatCompactVnd(305500)).toBe('305K');
    expect(formatCompactVnd(69000)).toBe('69K');
    expect(formatCompactVnd(1553500)).toBe('1.55Tr');
    expect(formatCompactVnd(8500000)).toBe('8.5Tr');
    expect(formatCompactVnd(2000000)).toBe('2Tr');
    expect(formatCompactVnd(1250000000)).toBe('1.25Tỷ');
    expect(formatCompactVnd(0)).toBe('0đ');
  });
});

describe('formatMoneyInput & parseMoneyInputDigits', () => {
  it('định dạng và tách đúng dấu chấm phân cách hàng nghìn', () => {
    expect(formatMoneyInput(0)).toBe('0');
    expect(formatMoneyInput(69000)).toBe('69.000');
    expect(formatMoneyInput(8500000)).toBe('8.500.000');
    expect(parseMoneyInputDigits('8.500.000')).toBe(8500000);
    expect(parseMoneyInputDigits('')).toBe(0);
    expect(formatLiveVietnameseMoneyText('8500000')).toBe('8.500.000');
    expect(formatLiveVietnameseMoneyText('8.5tr')).toBe('8.5tr');
    expect(formatLiveVietnameseMoneyText('8.5')).toBe('8.5');
    expect(formatLiveVietnameseMoneyText('69k')).toBe('69k');
  });
});

describe('parseVietnameseMoneyInput', () => {
  it('đọc đúng chuỗi điền tay tiếng Việt', () => {
    expect(parseVietnameseMoneyInput('8.5tr')).toBe(8500000);
    expect(parseVietnameseMoneyInput('8,5 Tr')).toBe(8500000);
    expect(parseVietnameseMoneyInput('305k')).toBe(305000);
    expect(parseVietnameseMoneyInput('1.2 tỷ')).toBe(1200000000);
    expect(parseVietnameseMoneyInput('69.000')).toBe(69000);
    expect(parseVietnameseMoneyInput('8.500.000')).toBe(8500000);
    expect(parseVietnameseMoneyInput('1.200.000đ')).toBe(1200000);
    expect(parseVietnameseMoneyInput('8500000')).toBe(8500000);
    expect(parseVietnameseMoneyInput('')).toBeNull();
  });
});

describe('matchesSmartSearch', () => {
  it('tìm thông minh theo số giá và từ khóa không dấu', () => {
    const buffet = { name: 'Vé Buffet Viên Chiên 69K', category: 'Combo Buffet', price: 69000 };
    const lau = { name: 'Lẩu khổ qua rừng', category: 'Món lẩu', price: 189000 };

    expect(matchesSmartSearch(buffet, '69')).toBe(true);
    expect(matchesSmartSearch(buffet, '69k')).toBe(true);
    expect(matchesSmartSearch(lau, 'kho')).toBe(true);
    expect(matchesSmartSearch(lau, '189')).toBe(true);
    expect(matchesSmartSearch(lau, 'kho 189')).toBe(true);
    expect(matchesSmartSearch(buffet, '189')).toBe(false);
  });
});
