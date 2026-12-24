import { router, useLocalSearchParams } from 'expo-router';

import { AppText } from '../../../src/components/AppText';
import { BackButton } from '../../../src/components/BackButton';
import { ExerciseForm } from '../../../src/components/ExerciseForm';
import { LoadStatus } from '../../../src/components/LoadStatus';
import { Screen } from '../../../src/components/Screen';
import { updateExercise } from '../../../src/db';
import { useExercises } from '../../../src/library/useExercises';
import { LIBRARY_FALLBACK } from '../../../src/navigation/routes';

/** Edits a custom exercise. Built-in ones can only be hidden. */
export default function EditExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useExercises();
  const exercise = state.status === 'ready' ? state.exercises.find((e) => e.id === id) : undefined;
  return (
    <Screen title="Edit exercise" bottomInset leading={<BackButton fallback={LIBRARY_FALLBACK} />}>
      {state.status !== 'ready' ? (
        <LoadStatus state={state} />
      ) : exercise === undefined ? (
        <AppText tone="muted">{"This exercise isn't on this device."}</AppText>
      ) : !exercise.isCustom ? (
        <AppText tone="muted">{'Built-in exercises can be hidden, but not edited.'}</AppText>
      ) : (
        <ExerciseForm
          exercise={exercise}
          all={state.exercises}
          onSave={async (input) => {
            await updateExercise(state.db, exercise.id, input);
            if (router.canGoBack()) router.back();
            else router.replace({ pathname: '/library/[id]', params: { id: exercise.id } });
          }}
        />
      )}
    </Screen>
  );
}
