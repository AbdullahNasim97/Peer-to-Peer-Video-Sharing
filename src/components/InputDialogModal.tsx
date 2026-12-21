import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';

interface InputDialogModalProps {
  isOpen: boolean;
  title: string;
  description?: string;
  placeholder?: string;
  defaultValue?: string;
  inputType?: 'text' | 'password' | 'number';
  confirmLabel?: string;
  onConfirm: (value: string) => void;
  onClose: () => void;
}

export function InputDialogModal({
  isOpen,
  title,
  description,
  placeholder = '',
  defaultValue = '',
  inputType = 'text',
  confirmLabel = 'Save',
  onConfirm,
  onClose,
}: InputDialogModalProps) {
  const [val, setVal] = useState(defaultValue);

  useEscapeKey(onClose, isOpen);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (val.trim() || inputType === 'password') {
      onConfirm(val.trim());
      onClose();
    }
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 11000 }} onClick={onClose}>
      <div className="modal-content" style={{ maxWidth: '400px' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3 style={{ margin: 0, fontSize: '1.15rem' }}>{title}</h3>
          <button className="btn btn-icon" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {description && (
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
            {description}
          </p>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <input
            type={inputType}
            className="text-input"
            value={val}
            onChange={(e) => setVal(e.target.value)}
            placeholder={placeholder}
            autoFocus
          />

          <div style={{ display: 'flex', gap: '10px', marginTop: '0.5rem' }}>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
              {confirmLabel}
            </button>
            <button type="button" className="btn" style={{ flex: 1 }} onClick={onClose}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
