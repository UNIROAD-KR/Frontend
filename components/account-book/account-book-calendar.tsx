import DetailIcon from "@/assets/icon/detail.svg";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import {
  getAccountBookBalance,
  getAccountBookDailyDetails,
  getAccountBookMonthlySummary,
  type AccountBookCategory,
  type AccountBookResponse,
  type MonthlySummaryResponse,
} from "@/src/api/accountBook";
import { getMemberMe } from "@/src/api/auth";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useEffect, useState } from "react";
import { MonthlyManagementCard } from "./monthly-management-card";
import { MonthlySummary } from "./monthly-summary";
import ArrowLeftIcon from "@/assets/icon/arrow-left.svg";
import ArrowRightIcon from "@/assets/icon/arrow-right.svg";
import { Text } from "@/components/ui/app-text";
import { fonts } from "@/constants/theme";
import * as Haptics from "expo-haptics";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";

const CATEGORIES: {
  key: AccountBookCategory;
  label: string;
}[] = [
  { key: "FOOD", label: "식비" },
  { key: "TRANSPORT", label: "교통비" },
  { key: "SHOPPING", label: "쇼핑" },
  { key: "TRAVEL", label: "여행" },
  {
    key: "ETC",
    label: "기타 지출",
  },
];

const accountBookQueryKey = ["account-book"] as const;

const emptySummary: MonthlySummaryResponse = {
  totalIncome: 0,
  totalExpense: 0,
  dailySummaries: {},
};

const formatDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

type Props = {
  refreshKey: number;
  onCharge: () => void;
  onAddTransaction: () => void;
  onOpenTransactionActions: (item: AccountBookResponse) => void;
};

export function AccountBookCalendar({
  refreshKey,
  onCharge,
  onAddTransaction,
  onOpenTransactionActions,
}: Props) {
  const [visibleMonth, setVisibleMonth] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [focusRevision, setFocusRevision] = useState(0);
  const queryClient = useQueryClient();
  const currentYear = visibleMonth.getFullYear();
  const currentMonth = visibleMonth.getMonth();

  useFocusEffect(
    useCallback(() => {
      const today = new Date();
      setVisibleMonth(today);
      setSelectedDate(formatDate(today));
      setFocusRevision((revision) => revision + 1);
    }, []),
  );

  const { data: balance = 0 } = useQuery({
    queryKey: [...accountBookQueryKey, "balance"],
    enabled: focusRevision > 0,
    queryFn: async () => {
      const member = await getMemberMe()
        .then((result) => result.data.data)
        .catch(() => null);
      return member
        ? member.balance ?? 0
        : (await getAccountBookBalance()).data.data?.balance ?? 0;
    },
  });

  const {
    data: monthlySummary = emptySummary,
    isLoading: loading,
    isLoadingError: monthlySummaryError,
  } = useQuery({
    queryKey: [...accountBookQueryKey, "monthly-summary", currentYear, currentMonth + 1],
    enabled: focusRevision > 0,
    queryFn: async () => {
      const { data } = await getAccountBookMonthlySummary(
        currentYear,
        currentMonth + 1,
      );
      return data.data ?? emptySummary;
    },
  });
  const { dailySummaries } = monthlySummary;

  const {
    data: dailyDetails = [],
    isLoading: detailsLoading,
    isLoadingError: detailsError,
  } = useQuery({
    queryKey: [...accountBookQueryKey, "daily-details", selectedDate],
    queryFn: selectedDate
      ? async () => {
          const { data } = await getAccountBookDailyDetails(selectedDate);
          return data.data ?? [];
        }
      : skipToken,
  });

  useEffect(() => {
    if (!focusRevision) return;
    void queryClient.invalidateQueries(
      { queryKey: accountBookQueryKey },
      { cancelRefetch: false },
    );
  }, [queryClient, focusRevision, refreshKey]);

  const onChangeMonth = (direction: "prev" | "next") => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedDate(null);
    setVisibleMonth(
      (previous) =>
        new Date(
          previous.getFullYear(),
          previous.getMonth() + (direction === "prev" ? -1 : 1),
          1,
        ),
    );
  };

  const onSelectDate = (date: string) => {
    if (date === selectedDate) return;
    setSelectedDate(date);
  };

  const renderCalendar = () => {
    const totalDays = new Date(currentYear, currentMonth + 1, 0).getDate();
    // 1일의 요일 알아내기 (일요일(0) 시작으로 계산)
    const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();

    const days = [];
    const now = new Date();

    // 지난 달 빈칸 채우기
    for (let i = 0; i < firstDayIndex; i++) {
      days.push(<View key={`empty-${i}`} style={styles.calendarDayCell} />);
    }

    // 이번 달 날짜 채우기
    for (let day = 1; day <= totalDays; day++) {
      const fullDateStr = formatDate(new Date(currentYear, currentMonth, day));

      const summary = dailySummaries[fullDateStr];
      const isSelected = selectedDate === fullDateStr;
      const today =
        currentYear === now.getFullYear() &&
        currentMonth === now.getMonth() &&
        day === now.getDate();
      const dailyTotal = summary ? summary.income - summary.expense : 0;

      days.push(
        <Pressable
          key={`day-${day}`}
          style={[styles.calendarDayCell, isSelected && styles.selectedDayCell]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onSelectDate(fullDateStr);
          }}
        >
          <View
            style={[
              {
                height: 24,
                width: 24,
                position: "relative",
                justifyContent: "center",
                alignItems: "center",
              },
              today && {
                backgroundColor: "#506AFF",
                borderRadius: 100,
              },
            ]}
          >
            <Text style={[fonts.caption3_m_13, today && { color: "#FFFFFF" }]}>
              {day}
            </Text>
          </View>
          {dailyTotal !== 0 && (
            <Text
              style={[
                fonts.caption2_sb_12,
                styles.dailyTotalText,
                dailyTotal > 0 ? { color: "#506AFF" } : { color: "#FF3636" },
              ]}
              numberOfLines={1}
            >
              {dailyTotal > 0 ? "+" : ""}
              {dailyTotal.toLocaleString("ko-KR", {})}
            </Text>
          )}
        </Pressable>,
      );
    }

    return days;
  };

  return (
    <>
      <View style={styles.contentSections}>
        <MonthlyManagementCard
          balance={balance}
          totalIncome={monthlySummary.totalIncome}
          onPressCharge={onCharge}
        />
        <MonthlySummary
          month={currentMonth + 1}
          totalIncome={monthlySummary.totalIncome}
          totalExpense={monthlySummary.totalExpense}
        />
        <View>
          <Text style={fonts.title5_b_20}>나의 지출 관리</Text>
          <View style={styles.calendarContainer}>
            <View style={styles.calendarHeader}>
              <Pressable
                onPress={() => onChangeMonth("prev")}
                style={styles.chevronButton}
              >
                <ArrowLeftIcon />
              </Pressable>
              <Text style={fonts.sub3_sb_16}>
                {currentYear}년 {currentMonth + 1}월
              </Text>
              <Pressable
                onPress={() => onChangeMonth("next")}
                style={styles.chevronButton}
              >
                <ArrowRightIcon />
              </Pressable>
            </View>

            {/* 요일 헤더 */}
            <View style={styles.weekHeader}>
              {["일", "월", "화", "수", "목", "금", "토"].map((w, idx) => (
                <Text
                  key={`week-${idx}`}
                  style={[
                    fonts.caption3_m_13,
                    {
                      color: "#8B95A1",
                      width: "14.28%",
                      textAlign: "center",
                    },
                  ]}
                >
                  {w}
                </Text>
              ))}
            </View>

            {/* 날짜 격자 */}
            {loading ? (
              <View style={styles.loaderContainer}>
                <ActivityIndicator size="large" color="#123F9F" />
              </View>
            ) : (
              <>
                {monthlySummaryError && (
                  <Text>월간 요약을 불러오지 못했어요.</Text>
                )}
                <View style={styles.calendarGrid}>{renderCalendar()}</View>
              </>
            )}
          </View>
        </View>
      </View>
      {selectedDate && (
        <View style={styles.detailsContainer}>
          {detailsLoading ? (
            <ActivityIndicator
              size="small"
              color="#123F9F"
              style={{
                minHeight: 210,
                alignItems: "center",
                justifyContent: "center",
                paddingVertical: 28,
              }}
            />
          ) : detailsError ? (
            <EmptyState
              title="거래 내역을 불러오지 못했어요"
              description="잠시 후 다시 확인해 주세요."
            />
          ) : dailyDetails.length === 0 ? (
            <EmptyState
              title="거래 내역이 없는 날입니다"
              description="새로운 거래 내역을 등록해보세요."
            />
          ) : (
            dailyDetails.map((item) => {
              const isIncome = item.type === "INCOME";
              const catInfo = CATEGORIES.find((c) => c.key === item.category);

              return (
                <View key={item.id} style={styles.detailItemRow}>
                  <View style={styles.detailLeft}>
                    <View style={styles.detailIconPlaceholder} />
                    <View style={styles.detailTextCol}>
                      <Text style={fonts.body1_m_16}>{item.title}</Text>
                      <Text style={[fonts.caption3_m_13, { color: "#6B7684" }]}>
                        {isIncome
                          ? "입금 내역"
                          : `출금 내역 • ${catInfo?.label}`}
                        {item.description ? `• ${item.description}` : ""}
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={[
                      fonts.sub3_sb_16,
                      { color: isIncome ? "#506AFF" : "#FF3636" },
                    ]}
                  >
                    {isIncome ? "+" : "-"}
                    {item.amount.toLocaleString("ko-KR", {})}
                  </Text>
                  <Pressable
                    hitSlop={8}
                    onPress={() => onOpenTransactionActions(item)}
                  >
                    <DetailIcon />
                  </Pressable>
                </View>
              );
            })
          )}
          <Button
            onPress={onAddTransaction}
            title="입출금 등록하기"
            style={{ marginTop: 20 }}
          />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  contentSections: {
    gap: 24,
    paddingHorizontal: 16,
  },
  detailsContainer: {
    marginTop: 20,
    paddingHorizontal: 12,
  },
  detailItemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    marginVertical: 10,
  },
  detailLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  detailIconPlaceholder: {
    width: 40,
    height: 40,
    marginRight: 12,
  },
  detailTextCol: {
    flex: 1,
  },
  calendarContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 24,
    borderWidth: 1,
    borderColor: "#EFEFF4",
  },
  calendarHeader: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 17,
  },
  chevronButton: {
    paddingHorizontal: 40,
  },
  weekHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
    paddingBottom: 8,
    width: "100%",
  },
  calendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    width: "100%",
  },
  calendarDayCell: {
    position: "relative",
    width: "14.28%",
    height: 47,
    alignItems: "center",
    justifyContent: "flex-start",
    paddingTop: 4,
    marginVertical: 1,
    borderRadius: 8,
  },
  selectedDayCell: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#506AFF",
  },
  dailyTotalText: {
    position: "absolute",
    top: 29,
    left: 0,
    right: 0,
    textAlign: "center",
  },
  loaderContainer: {
    height: 200,
    alignItems: "center",
    justifyContent: "center",
  },
});
