import { Text } from "@/components/ui/app-text";
import { SoftServiceIcon } from "@/components/soft-service-icon";
import { quickActionsByStatus } from "@/components/constants";
import ArrowRightIcon from "@/assets/icon/arrow-right.svg";
import { LatestCommunitySection } from "@/components/home/latest-community-section";
import { RecruitingCompanionSection } from "@/components/home/recruiting-companion-section";
import { BulkTradeSection } from "@/components/home/bulk-trade-section";
import { useHomeDashboard } from "@/components/home/use-home-dashboard";
import { getUsedItems } from "@/src/api/usedItems";
import {
  getCompanionPostsPreview,
  type CompanionPostResponse,
} from "@/src/api/companion";
import { Colors, fonts } from "@/constants/theme";
import { router } from "expo-router";
import { Suspense } from "react";
import {
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useSuspenseQuery } from "@tanstack/react-query";

function TradeFallback({ isReturned }: { isReturned: boolean }) {
  return (
    <View style={styles.sectionBlock}>
      <Text style={styles.tradeLoadingTitle}>
        {isReturned ? "귀국 전후 중고 판매" : "최근 올라온 일괄거래"}
      </Text>
      <View
        accessible
        accessibilityLabel="중고거래 목록 불러오는 중"
        accessibilityState={{ busy: true }}
      >
        <View style={styles.tradeLoadingFilters}>
          {[48, 64, 56].map((width) => (
            <View key={width} style={[styles.tradeLoadingChip, { width }]} />
          ))}
        </View>
        {[0, 1, 2].map((index) => (
          <View key={index} style={styles.tradeLoadingRow}>
            <View style={styles.tradeLoadingThumbnail} />
            <View style={styles.tradeLoadingDetails}>
              <View style={[styles.tradeLoadingLine, { width: "75%" }]} />
              <View style={[styles.tradeLoadingLine, { width: "35%" }]} />
              <View style={[styles.tradeLoadingLine, { width: "50%" }]} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

function BulkTradePreview({ isReturned }: { isReturned: boolean }) {
  const { data: tradeItems } = useSuspenseQuery({
    queryKey: ["used-items", "home-preview", { size: 3 }],
    queryFn: async () => {
      const response = await getUsedItems({ size: 3 });
      return response.data.data.items ?? [];
    },
  });

  return <BulkTradeSection items={tradeItems} isReturned={isReturned} />;
}

function RecruitingCompanionPreview() {
  const collected = new Map<number, CompanionPostResponse>();

  const { data: RecruitingItems } = useSuspenseQuery({
    queryKey: ["recruiting-items", { size: 50 }],
    queryFn: async () => {
      const response = await getCompanionPostsPreview({ country: "전체" });
      const page = response.data.data;
      for (const post of page.items ?? []) {
        if (post.status === "RECRUITING") collected.set(post.id, post);
      }
    },
  });
  return <RecruitingCompanionSection />;
}

export function HomeInfoTab({ onGoToStatus }: { onGoToStatus: () => void }) {
  const { country, situationText, lifecycleStatus } = useHomeDashboard();
  const dispatchInfo = { country: country || "파견 국가 미설정" };
  const currentSituationText = situationText;
  const isReturned = lifecycleStatus === "귀국";

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.content}
    >
      <TouchableOpacity
        onPress={onGoToStatus}
        activeOpacity={0.82}
        style={{
          width: "100%",
          borderWidth: 1,
          borderColor: "#D1D6DC",
          borderRadius: 16,
          paddingVertical: 14,
          paddingRight: 12,
          paddingLeft: 14,
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
          }}
        >
          <Text
            style={[fonts.sub3_sb_16, { color: "#506AFF", lineHeight: 24 }]}
          >
            나의 상태
          </Text>
          <Text style={[fonts.body3_r_16, { lineHeight: 24 }]}>
            {dispatchInfo.country} {currentSituationText}
          </Text>
        </View>
        <ArrowRightIcon />
      </TouchableOpacity>

      <View style={styles.sectionBlock}>
        <View style={styles.quickGrid}>
          {quickActionsByStatus.map((item) => (
            <TouchableOpacity
              key={item.title}
              style={[styles.quickItem]}
              onPress={() => router.push(item.route as any)}
              activeOpacity={0.86}
            >
              <SoftServiceIcon Icon={item.icon} />
              <Text style={styles.quickTitle}>{item.title}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.contentSurface}>
        {/* <View style={styles.banner}>
          <Image
            source={require("../../assets/images/middle-banner.png")}
            style={{ width: "100%", borderRadius: 16 }}
            resizeMode="contain"
          />
        </View> */}

        <View>
          <LatestCommunitySection />
          <Suspense fallback={<TradeFallback isReturned={isReturned} />}>
            <BulkTradePreview isReturned={isReturned} />
          </Suspense>
          <RecruitingCompanionSection />
        </View>
      </View>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 20 },
  tradeLoadingTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#111111",
    marginBottom: 14,
  },
  tradeLoadingFilters: {
    flexDirection: "row",
    gap: 10,
    paddingVertical: 2,
    marginBottom: 8,
  },
  tradeLoadingChip: {
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F3F6FA",
  },
  tradeLoadingRow: { flexDirection: "row", gap: 12, paddingVertical: 12 },
  tradeLoadingThumbnail: {
    width: 96,
    height: 96,
    borderRadius: 6,
    backgroundColor: "#F3F6FA",
  },
  tradeLoadingDetails: { flex: 1, justifyContent: "center", gap: 8 },
  tradeLoadingLine: { height: 12, borderRadius: 4, backgroundColor: "#F3F6FA" },
  banner: {
    width: "100%",
    height: 82,
    backgroundColor: "#1A14A5",
    borderRadius: 10,
    marginBottom: 36,
  },
  sectionBlock: {
    marginTop: 10,
  },
  contentSurface: {
    marginTop: 34,
    marginHorizontal: -20,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: "#FFFFFF",
  },
  quickGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
    rowGap: 10,
  },
  quickItem: {
    width: "20%",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  quickTitle: {
    ...fonts.quick,
    color: Colors.gray[11],
  },
});
