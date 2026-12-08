import { useLayoutEffect, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { toggleState } from '../auth/rules';
import { saveSelection, restoreSelection, type SavedSelection } from '../auth/selection';

interface PasswordFieldProps {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  id?: string;
  autoComplete?: string;
  placeholder?: string;
  required?: boolean;
  className?: string;
}

export default function PasswordField({
  value, onChange, id, autoComplete, placeholder, required, className = '',
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const saved = useRef<SavedSelection | null>(null);
  const state = toggleState(visible);

  // After the type changes, put the caret (and focus) back where they were.
  useLayoutEffect(() => {
    if (saved.current && inputRef.current) {
      restoreSelection(inputRef.current, saved.current);
    }
    saved.current = null;
  }, [visible]);

  function toggle() {
    const el = inputRef.current;
    if (el) saved.current = saveSelection(el, document.activeElement === el);
    setVisible(v => !v);
  }

  return (
    <div className="relative">
      <input
        ref={inputRef}
        id={id}
        type={state.type}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        placeholder={placeholder}
        required={required}
        className={`${className} pr-12`}
      />
      <button
        type="button"
        onClick={toggle}
        // Keep focus on the input when the button is pressed with a mouse or finger.
        onMouseDown={e => e.preventDefault()}
        aria-label={state.label}
        aria-pressed={visible}
        className="absolute right-0 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center text-[#a0a0a0] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7b2ff7] rounded-lg transition-colors"
      >
        {state.icon === 'eye' ? <Eye size={18} aria-hidden="true" /> : <EyeOff size={18} aria-hidden="true" />}
      </button>
    </div>
  );
}
