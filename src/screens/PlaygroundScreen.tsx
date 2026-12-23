import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useMemo, useRef } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarInset } from "@/navigation/FloatingTabBar";
import type { PlaygroundStackParamList } from "@/navigation/types";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
  type BottomSheetBackdropProps,
} from "@/playgroundSheet";
import { colors } from "@/theme";

type Props = NativeStackScreenProps<PlaygroundStackParamList, "Plaza">;

export function PlaygroundScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const tabInset = useTabBarInset();
  const sheetRef = useRef<BottomSheetModal>(null);
  const snapPoints = useMemo(() => ["46%", "82%"], []);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior="close"
      />
    ),
    [],
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 12 }]}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: tabInset }]}
        showsVerticalScrollIndicator={false}
      >
        <Text accessibilityRole="header" style={styles.title}>
          演示广场
        </Text>
        <Text style={styles.subtitle}>这里集中试底部弹层、页面栈和悬浮标签栏。</Text>

        <Pressable
          accessibilityRole="button"
          onPress={() => sheetRef.current?.present()}
          style={styles.card}
        >
          <Text style={styles.cardTitle}>底部弹层</Text>
          <Text style={styles.cardBody}>
            {Platform.OS === "web"
              ? "打开弹层，试试半屏、抬高和关闭。"
              : "打开一个可拖拽的弹层，试试吸附、抬高和关闭。"}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate("StackDemo")}
          style={styles.card}
        >
          <Text style={styles.cardTitle}>原生页面栈</Text>
          <Text style={styles.cardBody}>推进一个新页面。返回后仍停在广场，标签栏保持悬浮。</Text>
        </Pressable>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>悬浮标签栏</Text>
          <Text style={styles.cardBody}>
            底部那条深色胶囊是自定义标签栏，盖在内容上面，不挤占列表高度。
          </Text>
        </View>
      </ScrollView>

      <BottomSheetModal
        ref={sheetRef}
        snapPoints={snapPoints}
        enableDynamicSizing={false}
        enablePanDownToClose
        backdropComponent={renderBackdrop}
        backgroundStyle={styles.sheetBackground}
        handleIndicatorStyle={styles.handle}
      >
        <BottomSheetView style={styles.sheet}>
          <Text style={styles.sheetTitle}>底部弹层</Text>
          <Text style={styles.sheetBody}>
            {Platform.OS === "web"
              ? "用按钮切换半屏和抬高，点遮罩或按 Esc 关闭。"
              : "上拉可以到更高一档，下拉或点遮罩会关掉。弹层盖住悬浮标签栏，关掉之后广场还在。"}
          </Text>
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => sheetRef.current?.snapToIndex(1)}
              style={styles.action}
            >
              <Text style={styles.actionLabel}>抬高</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => sheetRef.current?.snapToIndex(0)}
              style={styles.action}
            >
              <Text style={styles.actionLabel}>半屏</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => sheetRef.current?.dismiss()}
              style={styles.action}
            >
              <Text style={styles.actionLabel}>关闭</Text>
            </Pressable>
          </View>
        </BottomSheetView>
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: 20,
    gap: 12,
  },
  title: {
    fontSize: 32,
    fontWeight: "700",
    color: colors.text,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.muted,
    marginBottom: 8,
  },
  card: {
    padding: 18,
    borderRadius: 20,
    backgroundColor: colors.card,
    gap: 6,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
  },
  cardBody: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.muted,
  },
  sheetBackground: {
    backgroundColor: colors.card,
  },
  handle: {
    backgroundColor: colors.line,
  },
  sheet: {
    paddingHorizontal: 20,
    paddingBottom: 28,
    gap: 12,
  },
  sheetTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.text,
  },
  sheetBody: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.muted,
  },
  actions: {
    flexDirection: "row",
    gap: 8,
  },
  action: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: colors.background,
  },
  actionLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
  },
});
