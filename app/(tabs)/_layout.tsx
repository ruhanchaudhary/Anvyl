import { Tabs } from 'expo-router';

import { TABS } from '../../src/navigation/tabs';

export default function TabLayout() {
  return (
    // Icons arrive with the theme in step 1.2; until then, hide the empty icon slot.
    <Tabs screenOptions={{ tabBarIconStyle: { display: 'none' } }}>
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.title }} />
      ))}
    </Tabs>
  );
}
