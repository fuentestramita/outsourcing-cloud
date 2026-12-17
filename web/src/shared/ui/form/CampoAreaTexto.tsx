import { Input } from 'antd';
import { useId } from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { Campo } from './Campo';
import styles from './form-read-only.module.css';

interface CampoAreaTextoProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  label: string;
  required?: boolean;
  help?: string;
  maxLength?: number;
  rows?: number;
  readOnly?: boolean;
}

/** Text of several lines connected to React Hook Form. Enter adds a line (no useEnterAsTab). */
export function CampoAreaTexto<T extends FieldValues>({
  control,
  name,
  label,
  required,
  help,
  maxLength,
  rows = 4,
  readOnly,
}: CampoAreaTextoProps<T>) {
  const id = `${useId()}-${name}`;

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
            <Input.TextArea
              {...aria}
              ref={field.ref}
              name={field.name}
              value={typeof field.value === 'string' ? field.value : ''}
              onChange={field.onChange}
              onBlur={field.onBlur}
              maxLength={maxLength}
              rows={rows}
              readOnly={readOnly}
              className={readOnly ? styles.soloLectura : undefined}
              status={fieldState.error ? 'error' : undefined}
            />
          )}
        </Campo>
      )}
    />
  );
}
