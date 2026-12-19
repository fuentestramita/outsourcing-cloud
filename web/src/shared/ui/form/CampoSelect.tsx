import { Input, Select } from 'antd';
import { useId, type ReactNode } from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { Campo } from './Campo';
import styles from './form-read-only.module.css';
import formStyles from './form.module.css';

export interface Opcion<V extends string | number> {
  value: V;
  label: string;
}

interface CampoSelectProps<T extends FieldValues, V extends string | number> {
  control: Control<T>;
  name: Path<T>;
  label: string;
  options: Opcion<V>[];
  required?: boolean;
  help?: string;
  loading?: boolean;
  /** Lets the user type to filter the options (useful with long lists). */
  searchable?: boolean;
  /** Shows the chosen option as read-only text (a list cannot be read-only). */
  readOnly?: boolean;
  /** Button shown next to the list (not when read-only). */
  accion?: ReactNode;
}

/** Dropdown list connected to React Hook Form. */
export function CampoSelect<T extends FieldValues, V extends string | number>({
  control,
  name,
  label,
  options,
  required,
  help,
  loading,
  searchable = false,
  readOnly = false,
  accion,
}: CampoSelectProps<T, V>) {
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
          {(aria) =>
            readOnly ? (
              <Input
                {...aria}
                ref={field.ref}
                readOnly
                className={styles.soloLectura}
                value={options.find((o) => o.value === field.value)?.label ?? ''}
              />
            ) : (
              <div className={formStyles.conAccion}>
                <Select<V>
                  {...aria}
                  ref={field.ref}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  options={options}
                  loading={loading}
                  showSearch={searchable ? { optionFilterProp: 'label' } : false}
                  status={fieldState.error ? 'error' : undefined}
                  style={{ flex: 1, minWidth: 0 }}
                />
                {accion}
              </div>
            )
          }
        </Campo>
      )}
    />
  );
}
