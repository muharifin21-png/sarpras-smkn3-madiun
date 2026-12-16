import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, PlusCircle, Search, X } from 'lucide-react';

export interface SearchableSelectOption {
  value: string;
  label: string;
  description?: string;
  badge?: string;
  badgeTone?: 'success' | 'warning' | 'danger' | 'neutral';
  disabled?: boolean;
  keywords?: string;
}

interface SearchableSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SearchableSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
  required?: boolean;
  compact?: boolean;
  ariaLabel?: string;
  className?: string;
  customOptionPrefix?: string;
  onSelectCustom?: (customLabel: string) => void;
  customSelectedLabel?: string;
}

const BADGE_CLASSES: Record<
  NonNullable<SearchableSelectOption['badgeTone']>,
  string
> = {
  success: 'bg-[#DCFCE7] text-[#15803D]',
  warning: 'bg-amber-100 text-amber-800',
  danger: 'bg-rose-100 text-rose-700',
  neutral: 'bg-slate-100 text-slate-600',
};

export function SearchableSelect({
  id,
  value,
  onChange,
  options,
  placeholder = '— Pilih opsi —',
  searchPlaceholder = 'Ketik untuk mencari...',
  emptyMessage = 'Data tidak ditemukan',
  disabled = false,
  required = false,
  compact = false,
  ariaLabel,
  className = '',
  customOptionPrefix = 'Gunakan barang baru:',
  onSelectCustom,
  customSelectedLabel,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => {
      const haystack = `${opt.label} ${opt.description || ''} ${opt.badge || ''} ${opt.keywords || ''}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [options, query]);

  const showCustomCreate = useMemo(() => {
    if (!onSelectCustom) return false;
    const trimmed = query.trim();
    if (!trimmed) return false;
    const exactExists = options.some(
      (opt) => opt.label.trim().toLowerCase() === trimmed.toLowerCase()
    );
    return !exactExists;
  }, [onSelectCustom, query, options]);

  const updateMenuPosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;

    const minWidth = compact ? Math.max(rect.width, 200) : Math.max(rect.width, 240);
    const maxWidth = Math.min(viewportW - 16, Math.max(minWidth, 380));

    let left = rect.left;
    if (left + minWidth > viewportW - 8) {
      left = Math.max(8, viewportW - minWidth - 8);
    }

    const spaceBelow = viewportH - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < 220 && spaceAbove > spaceBelow;
    const maxListHeight = Math.max(
      160,
      Math.min(300, (openUpward ? spaceAbove : spaceBelow) - 56)
    );

    if (openUpward) {
      setMenuStyle({
        position: 'fixed',
        left: `${left}px`,
        bottom: `${viewportH - rect.top + 6}px`,
        minWidth: `${minWidth}px`,
        maxWidth: `${maxWidth}px`,
        width: compact ? `${minWidth}px` : `${rect.width}px`,
        zIndex: 9999,
        ['--ss-max-h' as string]: `${maxListHeight}px`,
      });
    } else {
      setMenuStyle({
        position: 'fixed',
        left: `${left}px`,
        top: `${rect.bottom + 6}px`,
        minWidth: `${minWidth}px`,
        maxWidth: `${maxWidth}px`,
        width: compact ? `${minWidth}px` : `${rect.width}px`,
        zIndex: 9999,
        ['--ss-max-h' as string]: `${maxListHeight}px`,
      });
    }
  }, [compact]);

  useEffect(() => {
    if (!open) return;

    updateMenuPosition();
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 10);

    function handleOutside(e: MouseEvent | TouchEvent) {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }

    function handleReposition() {
      updateMenuPosition();
    }

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updateMenuPosition]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  function handleSelectOption(opt: SearchableSelectOption) {
    if (opt.disabled) return;
    onChange(opt.value);
    setOpen(false);
    setQuery('');
  }

  function handleTriggerCustom() {
    if (!onSelectCustom) return;
    const trimmed = query.trim();
    if (!trimmed) return;
    onSelectCustom(trimmed);
    setOpen(false);
    setQuery('');
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredOptions.length > 0) {
        setActiveIndex((prev) => (prev + 1) % filteredOptions.length);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredOptions.length > 0) {
        setActiveIndex(
          (prev) => (prev - 1 + filteredOptions.length) % filteredOptions.length
        );
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      const targetOpt = filteredOptions[activeIndex];
      if (targetOpt && !targetOpt.disabled) {
        handleSelectOption(targetOpt);
      } else if (showCustomCreate) {
        handleTriggerCustom();
      }
    }
  }

  const displayLabel = selectedOption
    ? selectedOption.label
    : customSelectedLabel || '';

  return (
    <div className={`relative ${className}`}>
      {/* Hidden native input for HTML form required validation if needed */}
      {required && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          value={displayLabel}
          onChange={() => {}}
          required
          className="sr-only"
        />
      )}

      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => {
          if (disabled) return;
          setOpen((prev) => !prev);
        }}
        className={`w-full flex items-center justify-between gap-2 text-left transition-colors ${
          compact
            ? 'rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:border-[#2563EB]'
            : 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 hover:border-slate-400'
        } ${
          open ? 'border-[#2563EB] ring-2 ring-[#BAE6FD]' : ''
        } disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed`}
      >
        <span
          className={`truncate ${
            displayLabel ? 'text-slate-900' : 'text-slate-400 font-normal'
          }`}
        >
          {displayLabel || placeholder}
        </span>

        <span className="flex items-center gap-1.5 shrink-0">
          {selectedOption?.badge && !compact && (
            <span
              className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold font-mono tabular-nums ${
                BADGE_CLASSES[selectedOption.badgeTone || 'neutral']
              }`}
            >
              {selectedOption.badge}
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 text-slate-400 transition-transform ${
              open ? 'rotate-180 text-[#2563EB]' : ''
            }`}
          />
        </span>
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            style={menuStyle}
            onKeyDown={handleKeyDown}
            className="rounded-xl border border-slate-200 bg-white shadow-[0_14px_34px_-6px_rgba(15,23,42,0.18)] overflow-hidden animate-fade-in"
          >
            {/* Search Input */}
            <div className="p-2 border-b border-slate-100 bg-[#F8FAFC]">
              <div className="relative flex items-center">
                <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-7 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#BAE6FD]"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      inputRef.current?.focus();
                    }}
                    aria-label="Hapus pencarian"
                    className="absolute right-2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Option List */}
            <div
              role="listbox"
              style={{ maxHeight: 'var(--ss-max-h, 260px)' }}
              className="overflow-y-auto p-1.5 space-y-0.5"
            >
              {filteredOptions.length === 0 && !showCustomCreate ? (
                <div className="px-3 py-6 text-center text-xs text-slate-500">
                  {emptyMessage}
                </div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelectOption(opt)}
                      className={`w-full flex items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                        opt.disabled
                          ? 'opacity-55 cursor-not-allowed bg-slate-50/70 text-slate-400'
                          : isSelected
                            ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                            : isActive
                              ? 'bg-[#F1F5F9] text-[#0F172A]'
                              : 'text-slate-800 hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {isSelected && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                          )}
                          <span className="text-xs sm:text-sm font-semibold truncate">
                            {opt.label}
                          </span>
                        </div>
                        {opt.description && (
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {opt.description}
                          </p>
                        )}
                      </div>

                      {opt.badge && (
                        <span
                          className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold font-mono tabular-nums ${
                            BADGE_CLASSES[opt.badgeTone || 'neutral']
                          }`}
                        >
                          {opt.badge}
                        </span>
                      )}
                    </button>
                  );
                })
              )}

              {showCustomCreate && (
                <button
                  type="button"
                  onClick={handleTriggerCustom}
                  className="w-full flex items-center gap-2 rounded-lg border border-dashed border-[#93C5FD] bg-[#EFF6FF] px-2.5 py-2 text-left text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] transition-colors mt-1"
                >
                  <PlusCircle className="h-4 w-4 shrink-0" />
                  <span className="truncate">
                    {customOptionPrefix} &ldquo;{query.trim()}&rdquo;
                  </span>
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
