import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { ScrollView, StyleSheet, Text } from "react-native";

import { useTabBarInset } from "@/navigation/FloatingTabBar";
import type { SettingsStackParamList } from "@/navigation/types";
import { colors } from "@/theme";

type Props = NativeStackScreenProps<SettingsStackParamList, "SettingsDetail">;

export function SettingsDetailScreen({ route }: Props) {
  const tabInset = useTabBarInset();

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: tabInset }]}
    >
      <Text style={styles.body}>{route.params.body}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 20,
  },
  body: {
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
});
