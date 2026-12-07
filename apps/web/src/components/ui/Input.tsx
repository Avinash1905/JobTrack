import { useId, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

interface BaseFieldProps {
  label?: string;
  error?: string;
  helperText?: string;
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement>, BaseFieldProps {}

export function Input({ label, error, helperText, id, className = '', ...rest }: InputProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const errId = `${fieldId}-error`;
  return (
    <div className="jt-field">
      {label && (
        <label htmlFor={fieldId} className="jt-label">
          {label}
        </label>
      )}
      <input
        id={fieldId}
        className={`jt-input ${className}`.trim()}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errId : undefined}
        {...rest}
      />
      {error && (
        <span id={errId} role="alert" className="jt-error-text">
          {error}
        </span>
      )}
      {!error && helperText && (
        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{helperText}</span>
      )}
    </div>
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement>, BaseFieldProps {}

export function Textarea({ label, error, helperText, id, className = '', ...rest }: TextareaProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const errId = `${fieldId}-error`;
  return (
    <div className="jt-field">
      {label && (
        <label htmlFor={fieldId} className="jt-label">
          {label}
        </label>
      )}
      <textarea
        id={fieldId}
        className={`jt-textarea ${className}`.trim()}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errId : undefined}
        {...rest}
      />
      {error && (
        <span id={errId} role="alert" className="jt-error-text">
          {error}
        </span>
      )}
      {!error && helperText && (
        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{helperText}</span>
      )}
    </div>
  );
}

export interface SelectOption {
  label: string;
  value: string;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement>, BaseFieldProps {
  options: readonly SelectOption[];
}

export function Select({ label, error, options, id, className = '', ...rest }: SelectProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const errId = `${fieldId}-error`;
  return (
    <div className="jt-field">
      {label && (
        <label htmlFor={fieldId} className="jt-label">
          {label}
        </label>
      )}
      <select
        id={fieldId}
        className={`jt-select ${className}`.trim()}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errId : undefined}
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && (
        <span id={errId} role="alert" className="jt-error-text">
          {error}
        </span>
      )}
    </div>
  );
}
