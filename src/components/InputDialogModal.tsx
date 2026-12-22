import { useId, useState, type FormEvent } from 'react';
import { Dialog } from './Dialog';

interface InputDialogModalProps {
  isOpen: boolean;
  title: string;
  description?: string;
  placeholder?: string;
  defaultValue?: string;
  inputType?: 'text' | 'password' | 'number';
  maxLength?: number;
  confirmLabel?: string;
  onConfirm: (value: string) => void;
  onClose: () => void;
}

export function InputDialogModal({ isOpen, ...props }: InputDialogModalProps) {
  // Mounted only while open, so the field always starts from the current value.
  return isOpen ? <InputDialog {...props} /> : null;
}

function InputDialog({
  title,
  description,
  placeholder = '',
  defaultValue = '',
  inputType = 'text',
  maxLength,
  confirmLabel = 'Save',
  onConfirm,
  onClose,
}: Omit<InputDialogModalProps, 'isOpen'>) {
  const [val, setVal] = useState(defaultValue);
  const formId = useId();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!val.trim()) return;
    onConfirm(val.trim());
    onClose();
  };

  return (
    <Dialog
      title={title}
      top
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" form={formId} className="btn btn-primary" disabled={!val.trim()}>{confirmLabel}</button>
        </>
      )}
    >
      <form id={formId} onSubmit={handleSubmit}>
        {description && <p className="dialog-text">{description}</p>}
        <input
          type={inputType}
          className="text-input"
          value={val}
          onChange={(e) => setVal(e.target.value)}
          placeholder={placeholder}
          aria-label={title}
          maxLength={maxLength}
          autoFocus
        />
      </form>
    </Dialog>
  );
}
