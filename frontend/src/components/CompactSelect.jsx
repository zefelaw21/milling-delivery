import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

/**
 * Compact in-app dropdown menu replacing oversized native mobile <select> sheets
 * for crisp, responsive filtering inside the system UI.
 */
export default function CompactSelect({
  value,
  onChange,
  options = [],
  className = '',
  align = 'left',
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const activeOption = options.find((opt) => opt.value === value) || options[0];

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-left text-[11px] font-semibold text-espresso transition hover:border-stone-300 focus:border-wheat-600 focus:outline-none focus:ring-2 focus:ring-wheat-200/60 sm:py-2 sm:text-xs"
      >
        <span className="truncate">{activeOption?.label || ''}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-stone-400 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={`absolute ${
            align === 'right' ? 'right-0' : 'left-0'
          } z-50 mt-1 max-h-56 w-full min-w-[165px] overflow-y-auto rounded-xl border border-stone-200 bg-white p-1 shadow-elevated`}
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange?.(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] transition sm:text-xs ${
                  selected
                    ? 'bg-espresso font-bold text-white'
                    : 'font-medium text-stone-700 hover:bg-stone-100'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {selected && <Check className="h-3 w-3 shrink-0 text-wheat-400" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
