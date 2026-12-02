import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

/**
 * Accessible shadcn-style Select dropdown.
 * Renders the menu via a portal with an explicit 8px gap so it never covers the trigger or clips inside modals.
 */
export function Select({
  value,
  onChange,
  options = [],
  placeholder = 'Select an option',
  disabled = false,
  className = '',
  menuMinWidth,
  ariaLabel,
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const listboxId = useId();

  const selectedOption = options.find((opt) => opt.value === value) || null;

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const gap = 8;
    const estimatedHeight = Math.min(options.length * 38 + 14, 260);
    const spaceBelow = window.innerHeight - rect.bottom - gap;
    const spaceAbove = rect.top - gap;
    const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;

    const width = Math.max(rect.width, menuMinWidth || 0);
    const maxLeft = Math.max(8, window.innerWidth - width - 8);
    const left = Math.min(rect.left, maxLeft);

    setCoords({
      left,
      width,
      top: openUpward ? undefined : rect.bottom + gap,
      bottom: openUpward ? window.innerHeight - rect.top + gap : undefined,
      maxHeight: Math.max(140, Math.min(260, openUpward ? spaceAbove - 8 : spaceBelow - 8)),
    });
  }, [menuMinWidth, options.length]);

  useLayoutEffect(() => {
    if (!open) return undefined;
    updatePosition();

    const idx = options.findIndex((o) => o.value === value);
    setHighlightedIndex(idx >= 0 ? idx : 0);

    const handleReposition = () => updatePosition();
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, options, updatePosition, value]);

  useEffect(() => {
    if (!open) return undefined;

    function handlePointerDown(e) {
      if (
        triggerRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    }

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex((prev) => (prev + 1) % Math.max(1, options.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex((prev) =>
          prev <= 0 ? Math.max(0, options.length - 1) : prev - 1
        );
      } else if (e.key === 'Enter' || e.key === ' ') {
        if (highlightedIndex >= 0 && options[highlightedIndex]) {
          e.preventDefault();
          const opt = options[highlightedIndex];
          if (!opt.disabled) {
            onChange?.(opt.value);
            setOpen(false);
            triggerRef.current?.focus();
          }
        }
      }
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [highlightedIndex, onChange, open, options]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={`inline-flex items-center justify-between gap-3 rounded-md border bg-white px-3.5 py-2 text-left text-sm font-medium transition-colors focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
          open
            ? 'border-[#0F172A] text-[#18181B]'
            : 'border-[#E4E4E7] text-[#18181B] hover:border-[#D4D4D8] hover:bg-[#FAFAFA]'
        } ${className}`}
      >
        <span className={`truncate ${selectedOption ? 'text-[#18181B]' : 'text-[#A1A1AA]'}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#52525B] transition-transform duration-150 ${
            open ? 'rotate-180 text-[#18181B]' : ''
          }`}
        />
      </button>

      {open &&
        coords &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            style={{
              position: 'fixed',
              left: `${coords.left}px`,
              top: coords.top !== undefined ? `${coords.top}px` : undefined,
              bottom: coords.bottom !== undefined ? `${coords.bottom}px` : undefined,
              width: `${coords.width}px`,
              maxHeight: `${coords.maxHeight}px`,
              zIndex: 100,
            }}
            className="overflow-y-auto rounded-md border border-[#E4E4E7] bg-white p-1.5 animate-fadeIn"
          >
            {options.length === 0 ? (
              <div className="px-3 py-2 text-xs text-[#52525B]">No options available</div>
            ) : (
              <div className="space-y-0.5">
                {options.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === highlightedIndex;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => {
                        if (opt.disabled) return;
                        onChange?.(opt.value);
                        setOpen(false);
                        triggerRef.current?.focus();
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded px-3 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                        isSelected
                          ? 'bg-[#F4F4F5] font-semibold text-[#0F172A]'
                          : isHighlighted
                            ? 'bg-[#FAFAFA] text-[#18181B]'
                            : 'text-[#52525B] hover:bg-[#FAFAFA] hover:text-[#18181B]'
                      }`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{opt.label}</span>
                        {opt.description && (
                          <span className="mt-0.5 block truncate font-mono text-[11px] text-[#52525B]">
                            {opt.description}
                          </span>
                        )}
                      </span>
                      {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-[#0F172A]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
}
