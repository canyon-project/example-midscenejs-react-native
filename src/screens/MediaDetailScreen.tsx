import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { KIND_LABEL, mediaById, type MediaKind } from "@/data/media";
import { useTabBarInset } from "@/navigation/FloatingTabBar";
import type { HomeStackParamList } from "@/navigation/types";
import { colors } from "@/theme";

const KIND_COLOR: Record<MediaKind, string> = {
  video: colors.video,
  audio: colors.audio,
  image: colors.image,
};

type Props = NativeStackScreenProps<HomeStackParamList, "MediaDetail">;

export function MediaDetailScreen({ route }: Props) {
  const tabInset = useTabBarInset();
  const item = mediaById(route.params.id);
  const [saved, setSaved] = useState(false);

  if (!item) {
    return (
      <View style={styles.missing}>
        <Text style={styles.missingText}>找不到这条媒体</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: tabInset }]}
    >
      <View style={[styles.hero, { backgroundColor: KIND_COLOR[item.kind] }]}>
        <Text style={styles.heroLabel}>{KIND_LABEL[item.kind]}</Text>
      </View>
      <Text style={styles.title}>{item.title}</Text>
      <Text style={styles.meta}>
        {item.author} · {item.duration}
      </Text>
      <Text style={styles.summary}>{item.summary}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: saved }}
        onPress={() => setSaved((value) => !value)}
        style={[styles.save, saved && styles.saveOn]}
      >
        <Text style={[styles.saveLabel, saved && styles.saveLabelOn]}>
          {saved ? "已收藏" : "收藏"}
        </Text>
      </Pressable>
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
    gap: 12,
  },
  hero: {
    height: 180,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  heroLabel: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "700",
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: colors.text,
  },
  meta: {
    fontSize: 15,
    color: colors.muted,
  },
  summary: {
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
  save: {
    marginTop: 8,
    alignSelf: "flex-start",
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
  },
  saveOn: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  saveLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
  },
  saveLabelOn: {
    color: colors.accent,
  },
  missing: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  missingText: {
    fontSize: 16,
    color: colors.muted,
  },
});
