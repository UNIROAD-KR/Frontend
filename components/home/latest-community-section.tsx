import ArrowGrayIcon from "@/assets/icon/arrow-gray.svg";
import FreePostList, { FreePostListSkeleton } from "@/components/profile/FreePostList";
import { Text } from "@/components/ui/app-text";
import { Colors, fonts } from "@/constants/theme";
import { getFreePosts } from "@/src/api/freePosts";
import { useIsFocused } from "@react-navigation/native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

const previewSize = 3;

export function LatestCommunitySection() {
  const isFocused = useIsFocused();
  const { data, isPending, isLoadingError, refetch } = useQuery({
    queryKey: ["free-posts", "home", "LATEST", previewSize],
    enabled: isFocused,
    queryFn: async () => {
      const response = await getFreePosts({ size: previewSize }, "전체");
      return (response.data.items ?? []).slice(0, previewSize);
    },
  });

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={styles.heading}>최신 커뮤니티 글</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="자유 게시판 전체보기"
          hitSlop={8}
          style={styles.more}
          onPress={() => router.push({ pathname: "/community", params: { tab: "free" } })}
        >
          <Text style={styles.moreText}>전체보기</Text>
          <ArrowGrayIcon width={16} height={16} />
        </Pressable>
      </View>
      {isPending ? (
        <FreePostListSkeleton count={previewSize} />
      ) : isLoadingError ? (
        <Pressable accessibilityRole="button" onPress={() => void refetch()}>
          <Text style={styles.retry}>게시글을 불러오지 못했어요. 다시 시도</Text>
        </Pressable>
      ) : (
        <FreePostList
          data={data ?? []}
          boardKeyword=""
          boardLoadError={false}
          onRetry={() => void refetch()}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 10, marginBottom: 18 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 14,
  },
  heading: { fontSize: 20, fontWeight: "600", color: "#111111" },
  more: { flexDirection: "row", alignItems: "center", gap: 2 },
  moreText: { ...fonts.body2_m_14, color: Colors.gray[8] },
  retry: { ...fonts.body2_m_14, color: Colors.primary.default, textAlign: "center", paddingVertical: 24 },
});
