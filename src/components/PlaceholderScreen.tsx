import { StyleSheet, Text, View } from 'react-native';

type Props = {
  title: string;
};

/** Stand-in for a tab until its real screen is built. */
export function PlaceholderScreen({ title }: Props) {
  return (
    <View style={styles.container}>
      <Text accessibilityRole="header">{title}</Text>
      <Text>Coming soon</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
