import React, { useRef, useState } from 'react';
import { formatMoneyInput, parseMoneyInputDigits } from '../../utils/format';

export interface MoneyInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}

/**
 * Ô nhập số tiền VNĐ tự động thêm dấu chấm phân cách hàng nghìn (VD: 8.500.000).
 * Cho phép xóa hết số khi đang gõ và giữ đúng vị trí con trỏ.
 */
export const MoneyInput: React.FC<MoneyInputProps> = ({
  value,
  onChange,
  min = 0,
  max,
  className = '',
  onFocus,
  onBlur,
  ...rest
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isEmpty, setIsEmpty] = useState(false);

  const displayValue = isEmpty ? '' : formatMoneyInput(value);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const caret = e.target.selectionStart ?? raw.length;
    const digitsBeforeCaret = raw.slice(0, caret).replace(/\D/g, '').length;
    const rawDigits = raw.replace(/\D/g, '');

    if (rawDigits === '') {
      setIsEmpty(true);
      onChange(min);
      return;
    }

    setIsEmpty(false);
    let next = parseMoneyInputDigits(raw);
    if (next < min) next = min;
    if (max !== undefined && next > max) next = max;
    onChange(next);

    const formatted = formatMoneyInput(next);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el || document.activeElement !== el) return;
      if (digitsBeforeCaret === 0) {
        el.setSelectionRange(0, 0);
        return;
      }
      let seen = 0;
      let nextPos = formatted.length;
      for (let i = 0; i < formatted.length; i++) {
        if (/\d/.test(formatted[i])) {
          seen++;
          if (seen === digitsBeforeCaret) {
            nextPos = i + 1;
            break;
          }
        }
      }
      el.setSelectionRange(nextPos, nextPos);
    });
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    onFocus?.(e);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    setIsEmpty(false);
    onBlur?.(e);
  };

  const mergedClassName = className.includes('tabular-nums')
    ? className
    : `${className} tabular-nums`.trim();

  return (
    <input
      {...rest}
      ref={inputRef}
      type="text"
      inputMode="numeric"
      value={displayValue}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      className={mergedClassName}
    />
  );
};
