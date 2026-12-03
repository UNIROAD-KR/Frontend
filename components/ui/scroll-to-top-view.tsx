import { Colors } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import { useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewProps,
} from "react-native";

export function ScrollToTopView({
  onScroll,
  scrollEventThrottle = 32,
  style,
  ...props
}: ScrollViewProps) {
  const scrollView = useRef<ScrollView>(null);
  const [showButton, setShowButton] = useState(false);

  return (
    <View style={styles.container}>
      <ScrollView
        {...props}
        ref={scrollView}
        style={[styles.container, style]}
        scrollEventThrottle={scrollEventThrottle}
        onScroll={(event) => {
          setShowButton(event.nativeEvent.contentOffset.y > 240);
          onScroll?.(event);
        }}
      />
      {showButton && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="목록 맨 위로"
          style={styles.button}
          onPress={() => scrollView.current?.scrollTo({ y: 0, animated: true })}
        >
          <Ionicons name="arrow-up" size={20} color={Colors.gray[9]} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  button: {
    position: "absolute",
    top: 8,
    right: 23,
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: Colors.gray[3],
    backgroundColor: Colors.common.white,
    alignItems: "center",
    justifyContent: "center",
  },
});
