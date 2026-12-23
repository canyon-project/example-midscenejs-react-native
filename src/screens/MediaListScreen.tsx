import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { KIND_LABEL, MEDIA, type MediaItem, type MediaKind } from "@/data/media";
import { useTabBarInset } from "@/navigation/FloatingTabBar";
import type { HomeStackParamList } from "@/navigation/types";
import { colors } from "@/theme";

type Filter = "all" | MediaKind;

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "video", label: "视频" },
  { id: "audio", label: "音频" },
  { id: "image", label: "图片" },
];

const KIND_COLOR: Record<MediaKind, string> = {
  video: colors.video,
  audio: colors.audio,
  image: colors.image,
};

type Props = NativeStackScreenProps<HomeStackParamList, "MediaList">;

export function MediaListScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const tabInset = useTabBarInset();
  const [filter, setFilter] = useState<Filter>("all");
  const items = useMemo(
    () => (filter === "all" ? MEDIA : MEDIA.filter((item) => item.kind === filter)),
    [filter],
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 12 }]}>
      <Text accessibilityRole="header" style={styles.title}>
        媒体列表
      </Text>
      <Text style={styles.subtitle}>最近加入的视频、音频和图片</Text>
      <View style={styles.filters}>
        {FILTERS.map((item) => {
          const selected = item.id === filter;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setFilter(item.id)}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.list, { paddingBottom: tabInset }]}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={<Text style={styles.empty}>这个分类里还没有媒体</Text>}
        renderItem={({ item }) => (
          <MediaRow
            item={item}
            onPress={() => navigation.navigate("MediaDetail", { id: item.id })}
          />
        )}
      />
    </View>
  );
}

function MediaRow({ item, onPress }: { item: MediaItem; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.row}>
      <View style={[styles.thumb, { backgroundColor: KIND_COLOR[item.kind] }]}>
        <Text style={styles.thumbLabel}>{KIND_LABEL[item.kind]}</Text>
      </View>
      <View style={styles.meta}>
        <Text style={styles.rowTitle}>{item.title}</Text>
        <Text style={styles.rowAuthor}>{item.author}</Text>
      </View>
      <Text style={styles.duration}>{item.duration}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: "700",
    color: colors.text,
  },
  subtitle: {
    marginTop: 6,
    fontSize: 15,
    color: colors.muted,
  },
  filters: {
    flexDirection: "row",
    gap: 8,
    marginTop: 18,
    marginBottom: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipSelected: {
    backgroundColor: colors.text,
    borderColor: colors.text,
  },
  chipLabel: {
    fontSize: 14,
    color: colors.text,
  },
  chipLabelSelected: {
    color: colors.barActive,
    fontWeight: "600",
  },
  list: {
    paddingTop: 8,
    gap: 10,
  },
  empty: {
    marginTop: 24,
    color: colors.muted,
    fontSize: 15,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 18,
    backgroundColor: colors.card,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  thumbLabel: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  meta: {
    flex: 1,
    gap: 4,
  },
  rowTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.text,
  },
  rowAuthor: {
    fontSize: 13,
    color: colors.muted,
  },
  duration: {
    fontSize: 13,
    color: colors.muted,
  },
});
