// Caret helpers for the password visibility toggle.

export interface SavedSelection {
  start: number | null;
  end: number | null;
  hadFocus: boolean;
}

export interface SelectableInput {
  selectionStart: number | null;
  selectionEnd: number | null;
  value: string;
  focus: () => void;
  setSelectionRange: (start: number, end: number) => void;
}

export function saveSelection(el: SelectableInput, hadFocus: boolean): SavedSelection {
  return { start: el.selectionStart, end: el.selectionEnd, hadFocus };
}

// Puts the caret back (clamped to the value length) and returns focus if the input had it.
export function restoreSelection(el: SelectableInput, saved: SavedSelection): void {
  if (saved.hadFocus) el.focus();
  if (saved.start === null || saved.end === null) return;
  const max = el.value.length;
  el.setSelectionRange(Math.min(saved.start, max), Math.min(saved.end, max));
}
