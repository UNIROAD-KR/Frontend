import { AccountBookCalendar } from "@/components/account-book/account-book-calendar";
import { Text } from "@/components/ui/app-text";
import { Modal as AppModal } from "@/components/ui/modal";
import { AppBackButton } from "@/components/ui/app-back-button";
import {
  BottomSheetModal,
  BottomSheetView,
} from "@/components/ui/bottom-sheet";
import { Colors, fonts, commonStyles } from "@/constants/theme";
import TrashIcon from "../assets/icon/delete.svg";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams } from "expo-router";
import EditIcon from "../assets/icon/edit.svg";
import React, { useState } from "react";
import {
  Dimensions,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { TransactionModal } from "../components/account-book/transaction-modal";
import {
  AccountBookCategory,
  AccountBookResponse,
  addAccountBookTransaction,
  deleteAccountBookTransaction,
  updateAccountBookTransaction,
} from "../src/api/accountBook";
import { validateTransactionInput } from "@/components/account-book/transaction-validation";

const { width } = Dimensions.get("window");

const formatDate = (date: Date) => {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const parseDateInput = (dateText: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateText);
  if (!match) {
    return null;
  }

  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
};

export default function AccountBookTab({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const { fromHome, fromService } = useLocalSearchParams<{
    fromHome?: string | string[];
    fromService?: string | string[];
  }>();
  const showBackButton =
    (Array.isArray(fromHome) ? fromHome[0] : fromHome) === "true" ||
    (Array.isArray(fromService) ? fromService[0] : fromService) === "true";
  const [calendarRevision, setCalendarRevision] = useState(0);

  // 모달 상태 관리
  const [transactionModalVisible, setTransactionModalVisible] =
    useState<boolean>(false);
  const [transactionType, setTransactionType] = useState<"INCOME" | "EXPENSE">(
    "INCOME",
  );

  // 모달 입력값 상태 관리
  const [chargeAmount, setChargeAmount] = useState<string>("");
  const [chargeTitle, setChargeTitle] = useState<string>("잔액 충전");

  const [selectedCategory, setSelectedCategory] =
    useState<AccountBookCategory>("FOOD");
  const [expenseAmount, setExpenseAmount] = useState<string>("");
  const [expenseTitle, setExpenseTitle] = useState<string>("");
  const [expenseDescription, setExpenseDescription] = useState<string>("");
  const [expenseDate, setExpenseDate] = useState<string>(""); // YYYY-MM-DD

  // 날짜 피커 상태
  const [showDatePicker, setShowDatePicker] = useState<boolean>(false);
  const [expenseDateValue, setExpenseDateValue] = useState<Date>(new Date());

  const onDateChange = (selectedDate: Date) => {
    setExpenseDateValue(selectedDate);
    setExpenseDate(formatDate(selectedDate));
  };

  const openDatePicker = () => {
    Keyboard.dismiss();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setExpenseDateValue(parseDateInput(expenseDate) || new Date());
    setShowDatePicker(true);
  };

  const [alertState, setAlertState] = useState<{
    visible: boolean;
    title: string;
    description: string;
  }>({ visible: false, title: "", description: "" });
  const insets = useSafeAreaInsets();
  const [actionItem, setActionItem] = useState<AccountBookResponse | null>(
    null,
  );
  const [actionSheetVisible, setActionSheetVisible] = useState(false);
  const closeActionSheet = () => setActionSheetVisible(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AccountBookResponse | null>(
    null,
  );
  const [deleteVisible, setDeleteVisible] = useState(false);

  const refreshAfterChange = () => setCalendarRevision((revision) => revision + 1);

  const pendingAction = React.useRef<(() => void) | null>(null);

  const runAfterSheetClose = (action: () => void) => {
    pendingAction.current = action;
    closeActionSheet();
  };

  const handleActionSheetAfterClose = () => {
    const action = pendingAction.current;
    pendingAction.current = null;
    action?.();
  };

  const handleEditPress = () => {
    const item = actionItem;
    if (!item) return;
    runAfterSheetClose(() => {
      setEditingId(item.id);
      setTransactionType(item.type);
      setExpenseDate(item.transactionDate);
      setExpenseDateValue(parseDateInput(item.transactionDate) || new Date());
      if (item.type === "INCOME") {
        setChargeAmount(String(item.amount));
        setChargeTitle(item.title);
      } else {
        setSelectedCategory(item.category);
        setExpenseAmount(String(item.amount));
        setExpenseTitle(item.title);
        setExpenseDescription(item.description ?? "");
      }
      setShowDatePicker(false);
      setTransactionModalVisible(true);
    });
  };

  const handleDeletePress = () => {
    const item = actionItem;
    if (!item) return;
    runAfterSheetClose(() => {
      setDeleteTarget(item);
      setDeleteVisible(true);
    });
  };

  const handleDeleteConfirm = async () => {
    const target = deleteTarget;
    setDeleteVisible(false);
    if (!target) return;
    try {
      await deleteAccountBookTransaction(target.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      refreshAfterChange();
    } catch {
      showAlert("삭제 실패", "내역 삭제에 실패했습니다.", 300);
    }
  };

  const showAlert = (title: string, description: string, delay = 0) => {
    const open = () => setAlertState({ visible: true, title, description });
    if (delay) setTimeout(open, delay);
    else open();
  };

  const closeExpenseModal = () => {
    Keyboard.dismiss();
    setEditingId(null);
    setShowDatePicker(false);
    setTransactionModalVisible(false);
  };

  const dismissKeyboardAndTabletPicker = () => {
    Keyboard.dismiss();
    setShowDatePicker(false);
  };

  const openTransactionModal = (
    type: "INCOME" | "EXPENSE",
    category: AccountBookCategory = "FOOD",
  ) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setEditingId(null);
    const today = new Date();
    setTransactionType(type);
    setChargeAmount("");
    setChargeTitle("잔액 충전");
    setSelectedCategory(category);
    setExpenseAmount("");
    setExpenseTitle("");
    setExpenseDescription("");
    setExpenseDate(formatDate(today));
    setExpenseDateValue(today);
    setShowDatePicker(false);
    setTransactionModalVisible(true);
  };

  // 잔액 충전(수입 추가) API 호출
  const handleChargeSubmit = async () => {
    if (!validateTransactionInput(chargeAmount, chargeTitle, true).isValid)
      return;
    const amountNum = Number(chargeAmount);

    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const payload = {
        amount: amountNum,
        type: "INCOME" as const,
        category: "CHARGE" as const,
        title: chargeTitle.trim() || "잔액 충전",
        transactionDate: expenseDate || new Date().toISOString().split("T")[0],
      };
      if (editingId !== null) {
        await updateAccountBookTransaction(editingId, payload);
      } else {
        await addAccountBookTransaction(payload);
      }

      showAlert(
        editingId !== null ? "수정 완료" : "충전 완료",
        editingId !== null
          ? "내역이 수정되었습니다."
          : "성공적으로 잔액이 충전되었습니다.",
        400,
      );
      closeExpenseModal();
      setChargeAmount("");
      setChargeTitle("잔액 충전");

      // 데이터 즉시 갱신
      refreshAfterChange();
    } catch (error: any) {
      showAlert(
        editingId !== null ? "수정 실패" : "충전 실패",
        editingId !== null
          ? "내역 수정에 실패했습니다."
          : "금액 충전에 실패했습니다.",
      );
    }
  };

  // 지출 등록 API 호출
  const handleExpenseSubmit = async () => {
    if (!validateTransactionInput(expenseAmount, expenseTitle, false).isValid)
      return;
    const amountNum = Number(expenseAmount);

    if (!parseDateInput(expenseDate)) {
      showAlert(
        "입력 오류",
        "날짜 형식은 YYYY-MM-DD 여야 하며 실제 존재하는 날짜여야 합니다.",
      );
      return;
    }

    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const payload = {
        amount: amountNum,
        type: "EXPENSE" as const,
        category: selectedCategory,
        title: expenseTitle.trim(),
        description: expenseDescription.trim() || undefined,
        transactionDate: expenseDate,
      };
      if (editingId !== null) {
        await updateAccountBookTransaction(editingId, payload);
      } else {
        await addAccountBookTransaction(payload);
      }

      showAlert(
        editingId !== null ? "수정 완료" : "등록 완료",
        editingId !== null
          ? "내역이 수정되었습니다."
          : "지출 내역이 성공적으로 등록되었습니다.",
        400,
      );
      closeExpenseModal();
      setExpenseAmount("");
      setExpenseTitle("");
      setExpenseDescription("");

      // 데이터 즉시 갱신
      refreshAfterChange();
    } catch (error: any) {
      showAlert(
        editingId !== null ? "수정 실패" : "등록 실패",
        editingId !== null
          ? "내역 수정에 실패했습니다."
          : "지출 등록에 실패했습니다.",
      );
    }
  };

  const openExpenseModal = (category: AccountBookCategory) =>
    openTransactionModal("EXPENSE", category);

  const Container = embedded ? View : SafeAreaView;

  return (
    <Container style={embedded ? { flex: 1 } : commonStyles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 헤더 */}
        {!embedded && (
          <View style={commonStyles.header}>
            {showBackButton ? <AppBackButton fallbackHref="/home" /> : null}
            <Text style={fonts.sub3_sb_16}>지출 관리</Text>
            {showBackButton ? <View style={commonStyles.headerSpacer} /> : null}
          </View>
        )}

        <AccountBookCalendar
          refreshKey={calendarRevision}
          onCharge={() => openTransactionModal("INCOME")}
          onAddTransaction={() => openTransactionModal("EXPENSE")}
          onOpenTransactionActions={(item) => {
            setActionItem(item);
            setActionSheetVisible(true);
          }}
        />
      </ScrollView>

      {/* 1. 잔액 충전 모달 */}
      <TransactionModal
        visible={transactionModalVisible}
        isEditing={editingId !== null}
        category={selectedCategory}
        onChangeCategory={setSelectedCategory}
        type={transactionType}
        amount={transactionType === "INCOME" ? chargeAmount : expenseAmount}
        title={transactionType === "INCOME" ? chargeTitle : expenseTitle}
        transactionDate={expenseDate}
        dateValue={expenseDateValue}
        showDatePicker={showDatePicker}
        onChangeType={setTransactionType}
        onChangeAmount={
          transactionType === "INCOME" ? setChargeAmount : setExpenseAmount
        }
        onChangeTitle={
          transactionType === "INCOME" ? setChargeTitle : setExpenseTitle
        }
        onChangeDate={onDateChange}
        onOpenDatePicker={openDatePicker}
        onCloseDatePicker={() => setShowDatePicker(false)}
        onDismissKeyboardAndPicker={dismissKeyboardAndTabletPicker}
        onClose={closeExpenseModal}
        onSubmit={
          transactionType === "INCOME"
            ? handleChargeSubmit
            : handleExpenseSubmit
        }
      />

      <BottomSheetModal
        visible={actionSheetVisible}
        onRequestClose={closeActionSheet}
        onAfterClose={handleActionSheetAfterClose}
      >
        <View style={styles.actionOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel="메뉴 닫기"
            onPress={closeActionSheet}
          />
          <BottomSheetView style={styles.actionSheet}>
            <View style={styles.actionContent}>
              <View style={styles.actionHandle} />
              <Pressable
                accessibilityRole="button"
                style={styles.actionOption}
                onPress={handleEditPress}
              >
                <EditIcon />
                <Text style={styles.actionText}>수정하기</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                style={styles.actionOption}
                onPress={handleDeletePress}
              >
                <TrashIcon
                  style={{ width: 24, height: 24 }}
                  color={Colors.gray[10]}
                />
                <Text style={styles.actionText}>삭제하기</Text>
              </Pressable>
            </View>
            <View style={{ height: Math.max(insets.bottom, 16) }} />
          </BottomSheetView>
        </View>
      </BottomSheetModal>
      <AppModal
        isOpen={deleteVisible}
        onClose={() => setDeleteVisible(false)}
        title="내역을 삭제할까요?"
        description="삭제한 내역은 복구할 수 없고, 잔액과 요약에 바로 반영돼요."
        primaryButton={{
          label: "삭제",
          tone: "destructive",
          onPress: handleDeleteConfirm,
        }}
        secondaryButton={{
          label: "취소",
          onPress: () => setDeleteVisible(false),
        }}
      />
      <AppModal
        isOpen={alertState.visible}
        onClose={() => setAlertState((c) => ({ ...c, visible: false }))}
        title={alertState.title}
        description={alertState.description}
        primaryButton={{
          label: "확인했어요",
          onPress: () => setAlertState((c) => ({ ...c, visible: false })),
        }}
      />
    </Container>
  );
}

const styles = StyleSheet.create({
  actionOverlay: { flex: 1, justifyContent: "flex-end" },
  actionSheet: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    overflow: "hidden",
    backgroundColor: "#FFFFFF",
  },
  actionContent: {
    paddingHorizontal: 24,
    paddingTop: 34,
    paddingBottom: 12,
  },
  actionHandle: {
    position: "absolute",
    top: 9,
    alignSelf: "center",
    width: 72,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#D2D6DC",
  },
  actionOption: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  actionText: { ...fonts.body1_m_16, color: Colors.gray[10] },
  scrollContent: {
    paddingBottom: 40,
  },
  registerTransactionButton: {
    height: 60,
    marginTop: 24,
    marginBottom: 24,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#506AFF",
  },
  registerTransactionButtonText: {
    color: "#FFFFFF",
    ...fonts.sub3_sb_16,
  },
  headerSpacer: {
    width: 38,
    marginLeft: 0,
  },
  progressContainer: {
    marginTop: 24,
  },
  progressRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  progressLabel: {
    color: "rgba(255, 255, 255, 0.8)",
    fontSize: 14,
    fontWeight: "600",
  },
  progressValue: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  progressBarBg: {
    height: 8,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 4,
    overflow: "hidden",
    marginBottom: 8,
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: "#FFCC00",
    borderRadius: 4,
  },
  limitLabel: {
    color: "rgba(255, 255, 255, 0.6)",
    fontSize: 12,
  },
  percentageLabel: {
    color: "#FFCC00",
    fontSize: 12,
    fontWeight: "700",
  },
  categoryContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginTop: 26,
    marginBottom: 20,
  },
  categoryItem: {
    alignItems: "center",
    width: (width - 40) / 5 - 8,
  },
  categoryIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    marginBottom: 8,
  },
  categoryLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#3A3A3C",
    textAlign: "center",
  },
});
