import { ScrollView, StyleSheet, Text } from "react-native";

import { useTabBarInset } from "@/navigation/FloatingTabBar";
import { colors } from "@/theme";

export function StackDemoScreen() {
  const tabInset = useTabBarInset();

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: tabInset }]}
    >
      <Text style={styles.body}>
        这一页从演示广场用原生栈推进来。左上角可以返回，底部悬浮标签栏还在原来的位置。
      </Text>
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
