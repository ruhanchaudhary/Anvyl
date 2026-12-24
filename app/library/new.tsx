import { router, useLocalSearchParams } from 'expo-router';

import { BackButton } from '../../src/components/BackButton';
import { ExerciseForm } from '../../src/components/ExerciseForm';
import { LoadStatus } from '../../src/components/LoadStatus';
import { Screen } from '../../src/components/Screen';
import { createExercise } from '../../src/db';
import { useExercises } from '../../src/library/useExercises';
import { LIBRARY_FALLBACK } from '../../src/navigation/routes';

/** Creates a custom exercise, starting from the name searched for, if any. */
export default function NewExerciseScreen() {
  const { name } = useLocalSearchParams<{ name?: string }>();
  const state = useExercises();
  return (
    <Screen title="New exercise" bottomInset leading={<BackButton fallback={LIBRARY_FALLBACK} />}>
      {state.status === 'ready' ? (
        <ExerciseForm
          all={state.exercises}
          initialName={name}
          onSave={async (input) => {
            const created = await createExercise(state.db, input);
            // Replaces the form, so Back goes to the library.
            router.replace({ pathname: '/library/[id]', params: { id: created.id } });
          }}
        />
      ) : (
        <LoadStatus state={state} />
      )}
    </Screen>
  );
}
