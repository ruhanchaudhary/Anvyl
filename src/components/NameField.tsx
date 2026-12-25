import { useState } from 'react';

import { TextField } from './TextField';

export type NameFieldProps = {
  label: string;
  /** The saved name. Only the first one is used: after that, the field has the latest. */
  initial: string;
  /** Called with every name that can be saved, as it is typed. */
  onSave: (name: string) => void;
};

/** A name that saves itself as it is typed. While it is blank, the last one stays saved. */
export function NameField({ label, initial, onSave }: NameFieldProps) {
  const [text, setText] = useState(initial);
  return (
    <TextField
      label={label}
      value={text}
      maxLength={60}
      returnKeyType="done"
      onChangeText={(next) => {
        setText(next);
        if (next.trim() !== '') onSave(next);
      }}
      error={text.trim() === '' ? 'Enter a name. Until then, the old one is kept.' : undefined}
    />
  );
}
