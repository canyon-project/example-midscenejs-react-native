import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarInset } from "@/navigation/FloatingTabBar";
import type { SettingsStackParamList } from "@/navigation/types";
import { colors } from "@/theme";

type Props = NativeStackScreenProps<SettingsStackParamList, "SettingsHome">;

type LinkRow = {
  id: string;
  title: string;
  kind: "link";
  body: string;
};

type SwitchRow = {
  id: "autoplay" | "wifiOnly";
  title: string;
  kind: "switch";
};

type Row = LinkRow | SwitchRow;

const GROUPS: { title: string; rows: Row[] }[] = [
  {
    title: "播放",
    rows: [
      { id: "autoplay", title: "自动播放", kind: "switch" },
      { id: "wifiOnly", title: "仅 Wi-Fi 缓存", kind: "switch" },
      {
        id: "quality",
        title: "播放质量",
        kind: "link",
        body: "默认使用高清。移动网络下会降到标清，避免一下子用完流量。",
      },
    ],
  },
  {
    title: "通用",
    rows: [
      {
        id: "about",
        title: "关于",
        kind: "link",
        body: "首页是媒体列表，广场用来试底部弹层和页面栈，设置页只改这台设备上的偏好。",
      },
      {
        id: "storage",
        title: "存储空间",
        kind: "link",
        body: "缓存保存在本机。不需要的时候，可以在系统设置里清掉应用数据。",
      },
    ],
  },
];

export function SettingsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const tabInset = useTabBarInset();
  const [autoplay, setAutoplay] = useState(true);
  const [wifiOnly, setWifiOnly] = useState(false);
  const switches = { autoplay, wifiOnly };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 12, paddingBottom: tabInset },
      ]}
    >
      <Text accessibilityRole="header" style={styles.title}>
        设置
      </Text>
      {GROUPS.map((group) => (
        <View key={group.title} style={styles.group}>
          <Text style={styles.groupTitle}>{group.title}</Text>
          <View style={styles.card}>
            {group.rows.map((row, index) => {
              const last = index === group.rows.length - 1;
              if (row.kind === "switch") {
                const value = switches[row.id];
                const onChange = row.id === "autoplay" ? setAutoplay : setWifiOnly;
                return (
                  <View key={row.id} style={[styles.row, !last && styles.rowBorder]}>
                    <Text style={styles.rowTitle}>{row.title}</Text>
                    <Switch
                      value={value}
                      onValueChange={onChange}
                      trackColor={{ false: colors.line, true: colors.accent }}
                      thumbColor="#FFFFFF"
                    />
                  </View>
                );
              }

              return (
                <Pressable
                  key={row.id}
                  accessibilityRole="button"
                  onPress={() =>
                    navigation.navigate("SettingsDetail", { title: row.title, body: row.body })
                  }
                  style={[styles.row, !last && styles.rowBorder]}
                >
                  <Text style={styles.rowTitle}>{row.title}</Text>
                  <Text style={styles.chevron}>›</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: 20,
    gap: 18,
  },
  title: {
    fontSize: 32,
    fontWeight: "700",
    color: colors.text,
  },
  group: {
    gap: 8,
  },
  groupTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.muted,
    marginLeft: 4,
  },
  card: {
    borderRadius: 20,
    backgroundColor: colors.card,
    overflow: "hidden",
  },
  row: {
    minHeight: 52,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  rowTitle: {
    fontSize: 16,
    color: colors.text,
  },
  chevron: {
    fontSize: 22,
    color: colors.muted,
  },
});
