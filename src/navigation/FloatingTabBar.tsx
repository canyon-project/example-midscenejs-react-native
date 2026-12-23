import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, tabBar } from "@/theme";

const LABELS: Record<string, string> = {
  Home: "首页",
  Playground: "广场",
  Settings: "设置",
};

export function useTabBarInset(): number {
  const insets = useSafeAreaInsets();
  return tabBar.height + Math.max(insets.bottom, tabBar.bottomGap) + 16;
}

export function FloatingTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents="box-none"
      style={[styles.host, { paddingBottom: Math.max(insets.bottom, tabBar.bottomGap) }]}
    >
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const label = LABELS[route.name] ?? route.name;
          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={onPress}
              style={[styles.item, focused && styles.itemActive]}
            >
              <Text style={[styles.label, focused && styles.labelActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: "absolute",
    left: tabBar.horizontalInset,
    right: tabBar.horizontalInset,
    bottom: 0,
  },
  bar: {
    height: tabBar.height,
    flexDirection: "row",
    alignItems: "center",
    padding: 6,
    borderRadius: 28,
    backgroundColor: colors.bar,
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  item: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  itemActive: {
    backgroundColor: colors.barActive,
  },
  label: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.barMuted,
  },
  labelActive: {
    color: colors.text,
  },
});
