import { Fragment, useImperativeHandle, useState, type ReactNode, type Ref } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

// The Web preview uses buttons for snap points instead of native pan gestures.
export { Fragment as BottomSheetModalProvider };
export { View as BottomSheetView, View as GestureHandlerRootView };

export type BottomSheetBackdropProps = { onPress: () => void };

export function BottomSheetBackdrop({ onPress }: BottomSheetBackdropProps) {
  return (
    <Pressable
      accessibilityLabel="关闭弹层"
      accessibilityRole="button"
      onPress={onPress}
      style={[StyleSheet.absoluteFill, styles.backdrop]}
    />
  );
}

type BottomSheetHandle = {
  present: () => void;
  snapToIndex: (index: number) => void;
  dismiss: () => void;
};

type BottomSheetProps = {
  ref?: Ref<BottomSheetHandle>;
  children: ReactNode;
  snapPoints: (number | `${number}%`)[];
  backdropComponent: (props: BottomSheetBackdropProps) => ReactNode;
  backgroundStyle: StyleProp<ViewStyle>;
  handleIndicatorStyle: StyleProp<ViewStyle>;
};

export function BottomSheetModal({
  ref,
  children,
  snapPoints,
  backdropComponent,
  backgroundStyle,
  handleIndicatorStyle,
}: BottomSheetProps) {
  const [index, setIndex] = useState<number | null>(null);
  const dismiss = () => setIndex(null);

  useImperativeHandle(ref, () => ({
    present: () => setIndex(0),
    snapToIndex: (nextIndex) => {
      if (nextIndex >= 0 && nextIndex < snapPoints.length) {
        setIndex((current) => (current === null ? null : nextIndex));
      }
    },
    dismiss,
  }));

  if (index === null) return null;

  return (
    <Modal transparent visible onRequestClose={dismiss}>
      <View style={styles.layout}>
        {backdropComponent({ onPress: dismiss })}
        <View style={[styles.panel, backgroundStyle, { height: snapPoints[index] }]}>
          <View style={[styles.handle, handleIndicatorStyle]} />
          <ScrollView>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  layout: { flex: 1, justifyContent: "flex-end" },
  backdrop: { backgroundColor: "rgba(0, 0, 0, 0.5)" },
  panel: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: "hidden",
  },
  handle: { alignSelf: "center", width: 32, height: 4, borderRadius: 2, marginVertical: 10 },
});
