import { router, useLocalSearchParams } from 'expo-router';

import { BackButton } from '../../src/components/BackButton';
import { ExerciseForm } from '../../src/components/ExerciseForm';
import { LoadStatus } from '../../src/components/LoadStatus';
import { Screen } from '../../src/components/Screen';
import {
  addDayExercises,
  addWorkoutExercise,
  createExercise,
  getUnfinishedWorkout,
} from '../../src/db';
import { useExercises } from '../../src/library/useExercises';
import { LIBRARY_FALLBACK, stackFallback } from '../../src/navigation/routes';

/**
 * Creates a custom exercise, starting from the name searched for, if any. Opened from a workout
 * (`for=workout`) or a day of a split (`for=day`), it also adds the exercise there and goes back.
 */
export default function NewExerciseScreen() {
  const {
    name,
    for: opener,
    day,
  } = useLocalSearchParams<{ name?: string; for?: string; day?: string }>();
  const forWorkout = opener === 'workout';
  const state = useExercises();
  return (
    <Screen
      title="New exercise"
      bottomInset
      leading={<BackButton fallback={forWorkout ? stackFallback('workout') : LIBRARY_FALLBACK} />}
    >
      {state.status === 'ready' ? (
        <ExerciseForm
          all={state.exercises}
          initialName={name}
          onSave={async (input) => {
            const created = await createExercise(state.db, input);
            if (forWorkout) {
              const workout = await getUnfinishedWorkout(state.db);
              if (workout !== null) await addWorkoutExercise(state.db, workout.id, created.id);
              if (router.canGoBack()) router.back();
              else router.replace('/workout');
              return;
            }
            if (opener === 'day' && day !== undefined) {
              await addDayExercises(state.db, day, [created.id]);
              if (router.canGoBack()) router.back();
              else router.replace('/');
              return;
            }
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
