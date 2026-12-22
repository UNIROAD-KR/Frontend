import { Text } from "@/components/ui/app-text";
import { Colors, fonts } from "@/constants/theme";
import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { CountryFlag } from "@/components/ui/country-flag";
import EmptyState from "../ui/empty-state";

export type TicketListing = {
  id: number;
  country: string;
  time: string;
  region: string;
  category: string;
  ticketType: string;
  title: string;
  date: string;
  count: string;
  price: string;
  originalPrice: string;
  scraps: number;
};
type Props = {
  items: TicketListing[];
  error: string;
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  hasActiveFilters?: boolean;
  onLoadMore: () => void;
  onRetry: () => void;
};

function TicketListSkeleton({ loadingMore = false }: { loadingMore?: boolean }) {
  return (
    <View
      accessible
      accessibilityLabel={
        loadingMore ? "티켓을 더 불러오는 중이에요" : "티켓을 불러오는 중이에요"
      }
      accessibilityState={{ busy: true }}
    >
      {(loadingMore ? [0] : [0, 1, 2]).map((index) => (
        <View key={index} style={styles.card}>
          <View style={styles.country}>
            <View style={[styles.flagBox, styles.skeletonBlock]} />
            <View style={[styles.skeletonBlock, styles.skeletonLine, { width: 30 }]} />
          </View>
          <View style={styles.skeletonInfo}>
            <View style={[styles.skeletonBlock, { width: "80%", height: 18 }]} />
            <View style={[styles.skeletonBlock, styles.skeletonLine, { width: "58%" }]} />
            <View style={[styles.skeletonBlock, styles.skeletonLine, { width: "42%" }]} />
            <View style={[styles.skeletonBlock, { width: "32%", height: 16, marginTop: 3 }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function TicketTransferScreen({
  items,
  error,
  loading,
  loadingMore,
  hasMore,
  hasActiveFilters = false,
  onLoadMore,
}: Props) {
  if (loading) return <TicketListSkeleton />;
  return (
    <View>
      {error ? (
        <EmptyState
          title="목록을 불러오지 못했어요"
          description="잠시 후 다시 시도해주세요"
        />
      ) : (
        <>
          {items.map((item) => (
            <Pressable
              key={item.id}
              style={styles.card}
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: "/market/ticket-preview",
                  params: { id: String(item.id) },
                })
              }
            >
              <View style={styles.country}>
                <View style={styles.flagBox}>
                  <CountryFlag country={item.region} width={24} height={24} />
                </View>
                <Text
                  style={[fonts.caption4_m_12, styles.countryName]}
                  numberOfLines={2}
                >
                  {item.region || "국가 미정"}
                </Text>
              </View>
              <View style={styles.info}>
                <Text
                  style={[fonts.sub3_sb_16, styles.title]}
                  numberOfLines={2}
                >
                  {item.title}
                </Text>
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>일정</Text>
                  <Text style={styles.metaValue}>{item.date}</Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>유형</Text>
                  <Text style={styles.metaValue}>{item.category}</Text>
                </View>
                <View style={styles.prices}>
                  <Text style={[fonts.sub3_sb_16, { color: Colors.gray[11] }]}>
                    {Number(item.price.replace(/[^0-9]/g, "")).toLocaleString(
                      "ko-KR",
                    )}
                    원
                  </Text>
                  {!!item.originalPrice && (
                    <Text style={[fonts.caption3_m_13, styles.originalPrice]}>
                      {Number(
                        item.originalPrice.replace(/[^0-9]/g, ""),
                      ).toLocaleString("ko-KR")}
                      원
                    </Text>
                  )}
                </View>
              </View>
            </Pressable>
          ))}
          {!items.length && !loadingMore && (
            <EmptyState
              title={
                hasActiveFilters
                  ? "조건에 맞는 티켓이 없어요"
                  : "등록한 티켓이 아직 없어요"
              }
              description={
                hasActiveFilters
                  ? "필터 조건을 변경해보세요."
                  : "첫 티켓 양도글을 기다리고 있어요."
              }
            />
          )}
          {hasMore && !loadingMore && (
            <Pressable style={styles.loading} onPress={onLoadMore}>
              <Text
                style={[
                  fonts.body2_m_14,
                  { color: Colors.primary.default, textAlign: "center" },
                ]}
              >
                티켓 더 불러오기
              </Text>
            </Pressable>
          )}
          {loadingMore && <TicketListSkeleton loadingMore />}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  skeletonBlock: { backgroundColor: "#F0F1F3", borderRadius: 5 },
  skeletonLine: { height: 12 },
  skeletonInfo: { flex: 1, gap: 7 },
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 16,
    paddingBottom: 30,
  },
  country: { width: 48, alignItems: "center", paddingTop: 2, gap: 5 },
  flagBox: {
    width: 48,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  flag: { fontSize: 36, lineHeight: 40, includeFontPadding: false },
  countryName: { color: Colors.gray[8], textAlign: "center" },
  info: { flex: 1, minWidth: 0 },
  title: { color: Colors.gray[10], marginBottom: 6 },
  metaRow: { flexDirection: "row", gap: 10, marginBottom: 3 },
  metaLabel: { ...fonts.caption4_m_12, color: Colors.gray[8] },
  metaValue: { ...fonts.caption4_m_12, color: Colors.gray[6], flex: 1 },
  prices: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 6,
  },
  originalPrice: { color: Colors.gray[6], textDecorationLine: "line-through" },
  loading: { paddingVertical: 16 },
});
