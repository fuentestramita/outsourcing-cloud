import { Checkbox } from 'antd';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';

interface CeldaCasillaProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  /** Accessible name, e.g. "Asignar PPU ABCD12": a grid cell has no visible label of its own. */
  label: string;
  /** The row cannot be chosen (e.g. it already has the product). */
  disabled?: boolean;
}

/**
 * Yes/no box inside an editable grid (a table of inputs). The row and column headers are its
 * visible label; `label` gives it the same name for screen readers.
 */
export function CeldaCasilla<T extends FieldValues>({
  control,
  name,
  label,
  disabled = false,
}: CeldaCasillaProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Checkbox
          ref={field.ref}
          name={field.name}
          checked={field.value === true}
          onChange={(event) => {
            field.onChange(event.target.checked);
          }}
          onBlur={field.onBlur}
          disabled={disabled}
          aria-label={label}
        />
      )}
    />
  );
}
