import { useState } from 'react';

import type { Exercise, Targets } from '../db/types';
import { sameDraft, type SetDraft } from '../workout/logging';
import { InlineMessage } from './InlineMessage';
import { SetLogger } from './SetLogger';
import { Sheet } from './Sheet';

const NO_TARGETS: Targets = { sets: null, repMin: null, repMax: null, rir: null };

export type SetSheetProps = {
  exercise: Exercise;
  /** Such as "Set 2" or "Missed set". */
  title: string;
  /** The set as it is, or a guess for a new one. */
  initial: SetDraft;
  onSave: (draft: SetDraft) => void;
  /** Left out for a new set. */
  onDelete?: () => void;
  onClose: () => void;
  error: string | null;
};

/** Changes one set of a finished workout, with the same controls as logging it. */
export function SetSheet({
  exercise,
  title,
  initial,
  onSave,
  onDelete,
  onClose,
  error,
}: SetSheetProps) {
  const [draft, setDraft] = useState(initial);
  const [explained, setExplained] = useState(false);
  // Turning "Warmup" on and off again must not make an ordinary set of a drop set.
  const change = (next: SetDraft) =>
    setDraft(
      next.setType === 'working' && initial.setType === 'drop'
        ? { ...next, setType: 'drop' }
        : next,
    );
  return (
    <Sheet
      label={`${exercise.name}, ${title}`}
      onClose={onClose}
      dirty={!sameDraft(draft, initial)}
    >
      <SetLogger
        exercise={exercise}
        title={title}
        targets={NO_TARGETS}
        draft={draft}
        onChange={change}
        onSave={() => onSave(draft)}
        saveLabel={onDelete ? 'Save' : 'Add set'}
        editing={{ onCancel: onClose, onDelete }}
        last={null}
        rest={null}
        rirExplained={explained}
        onExplainRir={() => setExplained((on) => !on)}
      />
      {error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
    </Sheet>
  );
}
