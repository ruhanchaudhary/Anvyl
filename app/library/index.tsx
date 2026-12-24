import { router } from 'expo-router';

import { BackButton } from '../../src/components/BackButton';
import { ExerciseList } from '../../src/components/ExerciseList';
import { IconButton } from '../../src/components/IconButton';
import { LoadStatus } from '../../src/components/LoadStatus';
import { Screen } from '../../src/components/Screen';
import { useExercises } from '../../src/library/useExercises';
import { stackFallback } from '../../src/navigation/routes';

const create = (name: string) => router.push({ pathname: '/library/new', params: { name } });

/** The exercise library. Opens from Profile > Lifts. */
export default function LibraryScreen() {
  const state = useExercises();
  return (
    <Screen
      title="Exercise library"
      layout="fixed"
      leading={<BackButton fallback={stackFallback('library')} />}
      trailing={
        <IconButton icon="plus" accessibilityLabel="Create exercise" onPress={() => create('')} />
      }
    >
      {state.status === 'ready' ? (
        <ExerciseList
          exercises={state.exercises}
          onSelect={(e) => router.push({ pathname: '/library/[id]', params: { id: e.id } })}
          onCreate={create}
        />
      ) : (
        <LoadStatus state={state} />
      )}
    </Screen>
  );
}
