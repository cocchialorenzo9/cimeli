import { StyleSheet, Text, View } from 'react-native';
import { colors } from './theme';

/** Temporary body for a tab until its real screen lands. */
export const Placeholder = ({ title }: { title: string }) => (
  <View style={styles.root}>
    <Text style={styles.title}>{title}</Text>
  </View>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.gold, fontSize: 24, fontWeight: '700' },
});
