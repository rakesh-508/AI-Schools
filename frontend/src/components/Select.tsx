import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  size?: 'default' | 'sm';
}

export default function Select({
  options,
  value,
  onChange,
  placeholder = 'Select...',
  className = '',
  size = 'default',
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') setOpen(false);
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setOpen((o) => !o);
    }
    if (e.key === 'ArrowDown' && open) {
      e.preventDefault();
      const idx = options.findIndex((o) => o.value === value);
      if (idx < options.length - 1) onChange(options[idx + 1].value);
    }
    if (e.key === 'ArrowUp' && open) {
      e.preventDefault();
      const idx = options.findIndex((o) => o.value === value);
      if (idx > 0) onChange(options[idx - 1].value);
    }
  };

  const sm = size === 'sm';

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        onKeyDown={handleKeyDown}
        className={`
          flex items-center justify-between w-full bg-white border
          transition-all duration-150 text-left cursor-pointer
          ${sm
            ? 'border-gray-200 rounded-lg px-2.5 py-1.5 text-xs gap-1.5'
            : 'border-gray-200 rounded-xl px-4 py-2.5 text-sm gap-2'
          }
          ${open
            ? 'ring-2 ring-indigo-500/20 border-indigo-400 shadow-sm'
            : 'hover:border-gray-300 hover:bg-gray-50/50'
          }
        `}
      >
        <span className={selected ? 'text-gray-800' : 'text-gray-400'}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`shrink-0 text-gray-400 transition-transform duration-200
            ${sm ? 'w-3 h-3' : 'w-4 h-4'}
            ${open ? 'rotate-180' : ''}
          `}
        />
      </button>

      {open && (
        <div
          className={`
            absolute z-50 mt-1.5 w-full min-w-[160px] bg-white border border-gray-200
            rounded-xl shadow-lg shadow-gray-200/50 overflow-hidden animate-in fade-in slide-in-from-top-1
            max-h-60 overflow-y-auto
            ${sm ? 'rounded-lg' : 'rounded-xl'}
          `}
        >
          <div className="py-1">
            {options.map((option) => {
              const isActive = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => { onChange(option.value); setOpen(false); }}
                  className={`
                    flex items-center justify-between w-full text-left transition-colors duration-100
                    ${sm ? 'px-2.5 py-1.5 text-xs' : 'px-4 py-2.5 text-sm'}
                    ${isActive
                      ? 'bg-indigo-50 text-indigo-700 font-medium'
                      : 'text-gray-700 hover:bg-gray-50'
                    }
                  `}
                >
                  <span>{option.label}</span>
                  {isActive && <Check className={sm ? 'w-3 h-3 text-indigo-500' : 'w-4 h-4 text-indigo-500'} />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
