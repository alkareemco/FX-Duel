import { useEffect, useState, type ChangeEvent, type KeyboardEvent } from 'react';

interface NumericInputProps {
  id?: string;
  'data-testid'?: string;
  'aria-label'?: string;
  value: number;
  onChangeValue: (val: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}

function formatNumberToDraft(val: number): string {
  if (!Number.isFinite(val)) return '0';
  // Prevent floating point artifacts while preserving exact typed decimals
  return String(val);
}

/**
 * Clean decimal numeric input that eliminates the browser/React "0500" leading-zero bug.
 * Users can freely clear the field to empty while editing and type numbers without a sticky leading 0.
 */
export function NumericInput({
  id,
  'data-testid': testId,
  'aria-label': ariaLabel,
  value,
  onChangeValue,
  min = 0,
  max,
  step = 1,
  disabled = false,
  placeholder,
  className = '',
}: NumericInputProps) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState<string>(() => formatNumberToDraft(value));

  useEffect(() => {
    if (!focused) {
      setDraft(formatNumberToDraft(value));
    }
  }, [value, focused]);

  const applySanitizedValue = (rawStr: string, commitToEmpty: boolean) => {
    // Allow only digits and a single dot
    let cleaned = rawStr.replace(/,/g, '.').replace(/[^0-9.]/g, '');
    const firstDot = cleaned.indexOf('.');
    if (firstDot !== -1) {
      cleaned =
        cleaned.slice(0, firstDot + 1) +
        cleaned.slice(firstDot + 1).replace(/\./g, '');
    }

    // Strip redundant leading zeros before non-zero integers: "05" -> "5", "00" -> "0", keep "0." and "0.5"
    if (/^0[0-9]/.test(cleaned)) {
      cleaned = cleaned.replace(/^0+(?=[0-9])/, '');
    }

    setDraft(cleaned);

    if (cleaned === '' || cleaned === '.') {
      if (commitToEmpty) {
        onChangeValue(Math.max(min, 0));
      }
      return;
    }

    let num = Number(cleaned);
    if (!Number.isFinite(num)) return;
    if (min !== undefined) num = Math.max(min, num);
    if (max !== undefined) num = Math.min(max, num);
    onChangeValue(num);
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    applySanitizedValue(e.target.value, true);
  };

  const handleBlur = () => {
    setFocused(false);
    if (draft.trim() === '' || draft.trim() === '.') {
      const fallback = Math.max(min, 0);
      setDraft(formatNumberToDraft(fallback));
      onChangeValue(fallback);
      return;
    }
    let parsed = Number(draft);
    if (!Number.isFinite(parsed)) parsed = Math.max(min, 0);
    if (min !== undefined) parsed = Math.max(min, parsed);
    if (max !== undefined) parsed = Math.min(max, parsed);
    setDraft(formatNumberToDraft(parsed));
    onChangeValue(parsed);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const base = Number(draft);
      const current = Number.isFinite(base) ? base : value;
      const delta = e.key === 'ArrowUp' ? step : -step;
      let next = Number((current + delta).toFixed(6));
      if (min !== undefined) next = Math.max(min, next);
      if (max !== undefined) next = Math.min(max, next);
      setDraft(formatNumberToDraft(next));
      onChangeValue(next);
    }
  };

  return (
    <input
      id={id}
      data-testid={testId}
      aria-label={ariaLabel}
      type="text"
      inputMode="decimal"
      disabled={disabled}
      placeholder={placeholder}
      value={draft}
      onFocus={() => setFocused(true)}
      onBlur={handleBlur}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      className={className}
    />
  );
}
