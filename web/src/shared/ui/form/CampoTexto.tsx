import { Input } from 'antd';
import { useId } from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { Campo } from './Campo';
import styles from './form-read-only.module.css';

interface CampoTextoProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  label: string;
  required?: boolean;
  help?: string;
  type?: 'text' | 'password';
  autoComplete?: string;
  maxLength?: number;
  autoFocus?: boolean;
  readOnly?: boolean;
  /** Format example only (e.g. dd/mm/aaaa), never the name of the field. */
  placeholder?: string;
  /** Mask applied while typing (e.g. formatearRut). */
  format?: (value: string) => string;
  /** Runs after the field loses focus, with its value (e.g. fill the PPU check digit). */
  onBlur?: (value: string) => void;
}

/** Text field connected to React Hook Form. */
export function CampoTexto<T extends FieldValues>({
  control,
  name,
  label,
  required,
  help,
  type = 'text',
  autoComplete,
  maxLength,
  autoFocus,
  readOnly,
  placeholder,
  format,
  onBlur,
}: CampoTextoProps<T>) {
  const id = `${useId()}-${name}`;
  const Control = type === 'password' ? Input.Password : Input;

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Campo
          id={id}
          label={label}
          required={required ?? false}
          error={fieldState.error?.message}
          {...(help ? { help } : {})}
        >
          {(aria) => (
            <Control
              {...aria}
              ref={field.ref}
              name={field.name}
              value={field.value ?? ''}
              onChange={(event) => {
                field.onChange(format ? format(event.target.value) : event.target.value);
              }}
              onBlur={(event) => {
                field.onBlur();
                onBlur?.(event.target.value);
              }}
              autoComplete={autoComplete}
              maxLength={maxLength}
              autoFocus={autoFocus}
              readOnly={readOnly}
              className={readOnly ? styles.soloLectura : undefined}
              placeholder={placeholder}
              status={fieldState.error ? 'error' : undefined}
            />
          )}
        </Campo>
      )}
    />
  );
}
