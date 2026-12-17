import { Input } from 'antd';
import { useId } from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { formatearMiles } from '../../lib/numero';
import styles from './form.module.css';
import readOnlyStyles from './form-read-only.module.css';

interface CeldaNumeroProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  /** Accessible name, e.g. "Arriendo, Marzo": a grid cell has no visible label of its own. */
  label: string;
  readOnly?: boolean;
}

/**
 * Whole amount inside an editable grid (a table of inputs), typed with thousands dots. The row
 * and column headers are its visible label; `label` gives it the same name for screen readers.
 */
export function CeldaNumero<T extends FieldValues>({
  control,
  name,
  label,
  readOnly,
}: CeldaNumeroProps<T>) {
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
              field.onChange(formatearMiles(event.target.value));
            }}
            onBlur={field.onBlur}
            aria-label={label}
            aria-invalid={fieldState.error ? true : undefined}
            aria-describedby={fieldState.error ? errorId : undefined}
            inputMode="numeric"
            autoComplete="off"
            readOnly={readOnly}
            className={`${styles.celdaNumero} ${readOnly ? readOnlyStyles.soloLectura : ''}`}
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
