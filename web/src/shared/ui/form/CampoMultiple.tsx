import { Select } from 'antd';
import { useId } from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { Campo } from './Campo';
import type { Opcion } from './CampoSelect';

interface CampoMultipleProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  label: string;
  options: Opcion<string>[];
  required?: boolean;
  help?: string;
  loading?: boolean;
}

/** List that accepts several options (replaces the jQuery "multiselect" of the ASP pages). */
export function CampoMultiple<T extends FieldValues>({
  control,
  name,
  label,
  options,
  required,
  help,
  loading,
}: CampoMultipleProps<T>) {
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
            <Select<string[]>
              {...aria}
              ref={field.ref}
              mode="multiple"
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              options={options}
              loading={loading}
              maxTagCount="responsive"
              showSearch={{ optionFilterProp: 'label' }}
              status={fieldState.error ? 'error' : undefined}
              style={{ width: '100%' }}
            />
          )}
        </Campo>
      )}
    />
  );
}
