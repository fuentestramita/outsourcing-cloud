import { Input } from 'antd';
import { useId } from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import styles from './form.module.css';

interface CeldaTextoProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  /** Accessible name, e.g. "AP Cod91, ID 125": a grid cell has no visible label of its own. */
  label: string;
  maxLength?: number;
  /** Wider cell for free text (e.g. a note). */
  ancho?: boolean;
  /** Mask applied while typing (e.g. formatearFecha for dd/mm/aaaa). */
  format?: (value: string) => string;
  /** Format example only (e.g. dd/mm/aaaa). */
  placeholder?: string;
}

/**
 * Short text inside an editable grid (a table of inputs). The row and column headers are its
 * visible label; `label` gives it the same name for screen readers.
 */
export function CeldaTexto<T extends FieldValues>({
  control,
  name,
  label,
  maxLength,
  ancho = false,
  format,
  placeholder,
}: CeldaTextoProps<T>) {
  const errorId = `${useId()}-error`;
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <>
          <Input
            ref={field.ref}
            name={field.name}
            value={typeof field.value === 'string' ? field.value : ''}
            onChange={(event) => {
              field.onChange(format ? format(event.target.value) : event.target.value);
            }}
            placeholder={placeholder}
            onBlur={field.onBlur}
            aria-label={label}
            aria-invalid={fieldState.error ? true : undefined}
            aria-describedby={fieldState.error ? errorId : undefined}
            maxLength={maxLength}
            autoComplete="off"
            className={ancho ? styles.celdaTextoAncha : styles.celdaTexto}
            status={fieldState.error ? 'error' : undefined}
          />
          {fieldState.error && (
            <div id={errorId} className={styles.error}>
              {fieldState.error.message}
            </div>
          )}
        </>
      )}
    />
  );
}
