import { Text } from "@/components/ui/app-text";
import { useHomeDashboard } from "@/components/home/use-home-dashboard";
import { CountryFlag } from "@/components/ui/country-flag";
import { Colors, fonts } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import ApprovedIcon from "@/assets/icon/approved.svg";
import PendingIcon from "@/assets/icon/pending.svg";
import {
  findLatestInProgressPreparation,
  loadPreparations,
  type DeparturePreparation,
} from "@/src/storage/departurePreparations";
import { parseDispatchSemester } from "@/src/constants/onboarding";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useState } from "react";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

const formatDate = (value: string) =>
  value ? value.slice(0, 10).replaceAll("-", ". ") : "미설정";
const dayBadge = (value: string) => {
  const target = new Date(value);
  if (!value || Number.isNaN(target.getTime())) return "미설정";
  target.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((target.getTime() - today.getTime()) / 86400000);
  return days === 0 ? "D-Day" : days > 0 ? `D-${days}` : `D+${Math.abs(days)}`;
};

export function HomeStatusTab() {
  const data = useHomeDashboard();
  const [preparation, setPreparation] = useState<DeparturePreparation | null>();
  const [preparationLoadError, setPreparationLoadError] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadPreparations()
        .then((lists) => {
          if (!active) return;
          setPreparation(findLatestInProgressPreparation(lists) ?? null);
          setPreparationLoadError(false);
        })
        .catch(() => {
          if (!active) return;
          setPreparationLoadError(true);
        });

      return () => {
        active = false;
      };
    }, []),
  );

  const { year, term } = parseDispatchSemester(data.dispatchSemester);
  const country = data.country.trim();
  const dispatchFields = [
    { label: "파견 학기", value: year && term ? `${year}년 ${term}` : "" },
    { label: "파견 국가", value: data.country.trim() },
    { label: "파견교", value: data.university.trim() },
  ];
  const dispatched = data.lifecycleStatus === "파견 중";
  const preparing = data.lifecycleStatus === "출국 준비 중";
  const returned = data.lifecycleStatus === "귀국";
  const targetDate = dispatched
    ? data.dispatchStartDate
    : preparing
      ? data.departureDate
      : data.applicationDeadline;
  const dateLabel = dispatched
    ? "파견 시작일"
    : preparing
      ? "출국일"
      : "마감일";
  const title = dispatched
    ? "파견 진행 중"
    : preparing
      ? "출국 준비 중"
      : returned
        ? "귀국 완료"
        : "파견 지원 준비 중";
  const verificationTitle = data.verified
    ? "교환학생 인증 완료"
    : data.pending
      ? "교환학생 인증 검토 중"
      : "교환학생 인증이 필요해요";
  const verificationDescription = data.verified
    ? "인증이 완료되어 안전한 교환학생으로 표시됨"
    : data.pending
      ? "제출하신 인증 서류를 확인하고 있어요"
      : "교환학생 인증을 진행해주세요";
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.content}
    >
      <Pressable
        style={styles.summary}
        accessibilityRole="button"
        accessibilityHint="프로필 편집으로 이동"
        onPress={() => router.push("/profile-edit")}
      >
        <Text style={styles.eyebrow}>{data.lifecycleStatus}</Text>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryTitle}>
            {country && country !== "미정" ? `${country} ${title}` : title}
          </Text>
          {!returned && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{dayBadge(targetDate)}</Text>
            </View>
          )}
        </View>
        {!returned && (
          <Text style={styles.description}>
            {dateLabel} {formatDate(targetDate)}
          </Text>
        )}
      </Pressable>

      <View style={{ gap: 32, marginTop: 24 }}>
        <View>
          <Text style={styles.sectionTitle}>교환학생 인증</Text>
          <Pressable
            style={[styles.verification, data.verified && styles.verified]}
            accessibilityRole="button"
            onPress={() => router.push("/verification")}
          >
            <View
              style={[
                styles.verificationIcon,
                data.verified && styles.verifiedIcon,
              ]}
            >
              {data.verified ? (
                <ApprovedIcon width={24} height={24} />
              ) : (
                <PendingIcon width={24} height={24} />
              )}
            </View>
            <View style={styles.body}>
              <Text
                style={[
                  styles.cardTitle,
                  data.verified && { color: "#FFFFFF" },
                ]}
              >
                {verificationTitle}
              </Text>
              <Text
                style={[
                  styles.caption,
                  data.verified && styles.verifiedCaption,
                ]}
              >
                {verificationDescription}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={data.verified ? "#FFFFFF" : Colors.gray[7]}
            />
          </Pressable>
        </View>

        <View>
          <Text style={styles.sectionTitle}>파견 정보</Text>
          <Pressable
            style={styles.dispatchCard}
            accessibilityRole="button"
            accessibilityHint="파견 정보 편집으로 이동"
            onPress={() =>
              router.push({ pathname: "/profile-edit", params: { tab: "dispatch" } })
            }
          >
            <View style={[styles.body, styles.dispatchFields]}>
              {dispatchFields.map(({ label, value }) => (
                <View key={label} style={styles.dispatchRow}>
                  <Text style={styles.dispatchLabel}>{label}</Text>
                  <Text style={[styles.dispatchValue, !value && styles.muted]}>
                    {value || "미설정"}
                  </Text>
                </View>
              ))}
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.gray[7]} />
          </Pressable>
        </View>

        <View>
          <Text style={styles.sectionTitle}>출국 준비</Text>
          <Pressable
            style={styles.preparation}
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: "/management",
                params: { tab: "departure" },
              })
            }
          >
            <View style={styles.preparationIcon}>
              {preparation && !preparationLoadError ? (
                <CountryFlag country={preparation.country} width={28} height={22} />
              ) : (
                <Ionicons
                  name="information-circle"
                  size={24}
                  color={Colors.gray[5]}
                />
              )}
            </View>
            <View style={styles.body}>
              <Text style={[styles.eyebrow, { marginBottom: 2 }]}>
                준비 중 일정
              </Text>
              <Text style={{ ...fonts.sub1_sb_18, marginBottom: 2 }}>
                {preparationLoadError
                  ? "출국 준비 일정을 불러오지 못했어요"
                  : preparation === undefined
                    ? "출국 준비 일정을 불러오는 중이에요"
                    : preparation?.title ?? "준비 중인 일정이 없습니다"}
              </Text>
              <Text style={styles.caption}>
                {preparationLoadError
                  ? "출국 준비 탭에서 확인해 주세요."
                  : preparation
                    ? `출국일 ${formatDate(preparation.departureDate)}`
                    : preparation === null
                      ? "유니로드와 출국 준비 해봐요!"
                      : null}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={Colors.gray[8]} />
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28 },
  summary: {
    padding: 20,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    shadowColor: "#0F2042",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 3,
  },
  eyebrow: {
    ...fonts.caption4_m_12,
    color: Colors.primary.default,
    marginBottom: 6,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
  },
  summaryTitle: { ...fonts.title5_b_20, color: Colors.common.black, flex: 1 },
  description: { ...fonts.body2_m_14, color: Colors.gray[7] },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    backgroundColor: "#EAF3FF",
  },
  badgeText: { ...fonts.caption1_sb_13, color: Colors.primary.default },
  sectionTitle: {
    ...fonts.sub1_sb_18,
    color: Colors.common.black,
    marginBottom: 8,
  },
  verification: {
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.gray[3],
    backgroundColor: "#FFFFFF",
  },
  verified: { backgroundColor: Colors.gray[11], borderColor: Colors.gray[11] },
  verificationIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary.default,
    alignItems: "center",
    justifyContent: "center",
  },
  verifiedIcon: { backgroundColor: Colors.gray[9] },
  body: { flex: 1, minWidth: 0 },
  cardTitle: { ...fonts.sub3_sb_16, color: Colors.common.black, flexShrink: 1 },
  caption: { ...fonts.caption5_r_13, color: Colors.gray[7] },
  verifiedCaption: { color: Colors.gray[7] },
  dispatchCard: {
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.gray[3],
  },
  dispatchFields: { gap: 10 },
  dispatchRow: { flexDirection: "row", alignItems: "baseline", gap: 12 },
  dispatchLabel: { ...fonts.body2_m_14, color: Colors.gray[8], width: 64 },
  dispatchValue: { ...fonts.sub3_sb_16, color: Colors.gray[11], flex: 1 },
  muted: { color: Colors.gray[6] },
  preparation: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FFFFFF",
    shadowColor: "#0F2042",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 3,
  },
  preparationIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.gray[1],
  },
});
