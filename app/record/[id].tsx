import { useLocalSearchParams } from 'expo-router';

import { PastWorkoutPage } from '../../src/components/PastWorkoutPage';

/** One finished workout, opened from its row in Profile > Sessions. */
export default function RecordScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PastWorkoutPage key={id} id={id} />;
}
