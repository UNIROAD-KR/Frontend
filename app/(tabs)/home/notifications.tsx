import ChevronIcon from "@/assets/icon/Property 1=arrow2, Property 2=right.svg";
import CommunityIcon from "@/assets/icon/actions/people-green.svg";
import ChatIcon from "@/assets/icon/chat-fill.svg";
import InfoIcon from "@/assets/icon/Property 1=info, Property 2=fill.svg";
import NoticeIcon from "@/assets/icon/notice.svg";
import NotificationIcon from "@/assets/icon/notification.svg";
import SettingsIcon from "@/assets/icon/setting.svg";
import { Text } from "@/components/ui/app-text";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

import { ProfileScreenHeader } from "@/components/ui/profile-screen-header";
import { Colors, fonts } from "@/constants/theme";
import {
  getNotifications,
  markNotificationAsRead,
  NotificationResponse,
  NotificationType,
} from "@/src/api/notifications";
import {
  registerDeviceForPushNotifications,
  requestNotificationPermission,
} from "@/src/notifications/push";

const BLUE = Colors.primary.default;
const MUTED = Colors.gray[7];
const LINE = Colors.gray[3];

const notificationIcons = {
  CHAT: ChatIcon,
  MATCH: CommunityIcon,
  LIKE: CommunityIcon,
  COMMENT: CommunityIcon,
  NOTICE: NoticeIcon,
  SYSTEM: NotificationIcon,
} satisfies Record<NotificationType, typeof NotificationIcon>;

const notificationIconColors: Partial<Record<NotificationType, string>> = {
  CHAT: "#EAA400",
  NOTICE: "#F03B89",
};

export default function NotificationsScreen() {
  const [notifications, setNotifications] = useState<NotificationResponse[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [notificationPermissionGranted, setNotificationPermissionGranted] =
    useState<boolean | null>(null);
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [requestingPermission, setRequestingPermission] = useState(false);
  const showPermissionBanner = notificationPermissionGranted === false;

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === "web") return;

      let active = true;
      const checkPermission = async () => {
        try {
          const { granted } = await Notifications.getPermissionsAsync();
          if (active) setNotificationPermissionGranted(granted);
        } catch {
          if (active) setNotificationPermissionGranted(null);
        }
      };

      void checkPermission();
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") void checkPermission();
      });
      return () => {
        active = false;
        subscription.remove();
      };
    }, []),
  );

  const enableNotifications = async () => {
    if (requestingPermission) return;
    setRequestingPermission(true);
    try {
      if (Platform.OS === "web") {
        router.push("/notification-settings");
      } else if (await requestNotificationPermission()) {
        setNotificationPermissionGranted(true);
        setShowPermissionModal(false);
        await registerDeviceForPushNotifications();
      } else {
        const { canAskAgain } = await Notifications.getPermissionsAsync();
        if (!canAskAgain) await Linking.openSettings();
      }
      setShowPermissionModal(false);
    } catch {
      Alert.alert("알림 설정 실패", "잠시 후 다시 시도해 주세요.");
    } finally {
      setRequestingPermission(false);
    }
  };

  const fetchNotifications = useCallback(async (showSpinner = false) => {
    if (showSpinner) {
      setLoading(true);
    }

    try {
      const response = await getNotifications({
        page: 0,
        size: 30,
        sort: ["createdAt,desc"],
      });
      setNotifications(response.data.data.content ?? []);
    } catch (error: any) {
      console.log("알림 조회 실패:", error.response?.data || error.message);
      Alert.alert("알림 조회 실패", "알림을 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchNotifications(true);

      const timer = setInterval(() => {
        fetchNotifications(false);
      }, 10000);

      return () => clearInterval(timer);
    }, [fetchNotifications]),
  );

  const openNotification = async (item: NotificationResponse) => {
    try {
      await markNotificationAsRead(item.notificationId);
      await fetchNotifications();
    } catch (error: any) {
      console.log(
        "알림 읽음 처리 실패:",
        error.response?.data || error.message,
      );
    }

    if (item.type === "CHAT") {
      const roomId = item.roomId ?? item.referenceId;

      if (roomId) {
        router.push({
          pathname: "/chat/[roomId]",
          params: { roomId: String(roomId) },
        } as any);
      }
    }
  };

  const formatTime = (value: string) => {
    const created = new Date(value);

    if (Number.isNaN(created.getTime())) {
      return "";
    }

    const diffMs = Date.now() - created.getTime();
    const diffMinutes = Math.max(0, Math.floor(diffMs / 60000));

    if (diffMinutes < 1) {
      return "방금 전";
    }

    if (diffMinutes < 60) {
      return `${diffMinutes}분 전`;
    }

    const diffHours = Math.floor(diffMinutes / 60);

    if (diffHours < 24) {
      return `${diffHours}시간 전`;
    }

    const diffDays = Math.floor(diffHours / 24);

    if (diffDays < 7) {
      return `${diffDays}일 전`;
    }

    return `${created.getMonth() + 1}.${created.getDate()}`;
  };

  return (
    <View style={styles.container}>
      <ProfileScreenHeader
        title="알림"
        rightAction={
          <Pressable
            accessibilityRole="button"
            style={styles.headerAction}
            accessibilityLabel="알림 설정"
            onPress={() => router.push("/notification-settings")}
          >
            <SettingsIcon width={24} height={24} color={Colors.gray[11]} />
          </Pressable>
        }
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {showPermissionBanner && (
          <Pressable
            style={styles.permissionBanner}
            accessibilityRole="button"
            onPress={() => setShowPermissionModal(true)}
          >
            <InfoIcon width={18} height={18} color={Colors.gray[6]} />
            <Text style={styles.permissionBannerText}>
              알림 받기를 설정하고 유용한 알림들을 받아보세요
            </Text>
            <ChevronIcon width={16} height={16} color={Colors.gray[6]} />
          </Pressable>
        )}

        <View style={styles.list}>
          {loading ? (
            <View style={styles.stateBox}>
              <ActivityIndicator color={BLUE} />
            </View>
          ) : notifications.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons
                name="checkmark-circle-outline"
                size={34}
                color={BLUE}
              />
              <Text style={styles.emptyTitle}>새 알림이 없어요</Text>
              <Text style={styles.emptyDesc}>
                읽지 않은 알림이 생기면 이곳에 표시됩니다.
              </Text>
            </View>
          ) : (
            notifications.map((item) => {
              const Icon = notificationIcons[item.type] ?? NotificationIcon;
              const iconColor = notificationIconColors[item.type] ?? Colors.gray[8];
              const fill = Icon === NoticeIcon || Icon === NotificationIcon
                ? iconColor
                : undefined;

              return (
                <Pressable
                  key={item.notificationId}
                  style={styles.card}
                  accessibilityRole="button"
                  accessibilityLabel={[item.title, item.content, formatTime(item.createdAt), !item.read && "읽지 않음"].filter(Boolean).join(", ")}
                  onPress={() => openNotification(item)}
                >
                  <View style={styles.cardIconBox}>
                    <Icon
                      width={26}
                      height={26}
                      color={iconColor}
                      fill={fill}
                    />
                  </View>

                  <View style={styles.cardTextBox}>
                    <View style={styles.cardTopRow}>
                      <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
                      <Text style={styles.cardTime}>
                        {formatTime(item.createdAt)}
                      </Text>
                    </View>
                    <Text style={styles.cardBody} numberOfLines={2}>
                      {item.content}
                    </Text>
                  </View>
                  {!item.read && <View style={styles.unreadDot} />}
                </Pressable>
              );
            })
          )}
        </View>
      </ScrollView>

      <Modal
        transparent
        visible={showPermissionModal}
        animationType="fade"
        onRequestClose={() => {
          if (!requestingPermission) setShowPermissionModal(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <ScrollView
            bounces={false}
            style={styles.modalScroll}
            contentContainerStyle={styles.modalScrollContent}
          >
            <View style={styles.modalCard} accessibilityViewIsModal>
              <Text style={styles.modalTitle} accessibilityRole="header">
                필요한 정보를 알려드려요
              </Text>
              <View style={styles.modalInfo}>
                <View style={styles.modalIcon}>
                  <NotificationIcon width={26} height={26} color="#FFFFFF" fill="#FFFFFF" />
                </View>
                <View style={styles.cardTextBox}>
                  <Text style={styles.modalInfoTitle}>UNIROAD 알림</Text>
                  <Text style={styles.modalInfoDescription}>
                    광고성 이벤트 및 정보 알림
                  </Text>
                </View>
              </View>
              <View style={styles.modalNotes}>
                <Text style={styles.modalNote}>
                  •  푸시알림은 내 프로필의 알림 설정에서 변경할 수 있어요.
                </Text>
                <Text style={styles.modalNote}>
                  •  알림을 허용하면 UNIROAD의 이벤트와 유용한 정보를 받아볼 수 있어요.
                </Text>
              </View>
              <View style={styles.modalButtons}>
                <Pressable
                  accessibilityRole="button"
                  disabled={requestingPermission}
                  style={[styles.modalButton, styles.declineButton]}
                  onPress={() => setShowPermissionModal(false)}
                >
                  <Text style={styles.declineText}>거부하기</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={requestingPermission}
                  style={[styles.modalButton, styles.acceptButton]}
                  onPress={() => void enableNotifications()}
                >
                  {requestingPermission ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.acceptText}>알림 받기</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.common.white,
  },
  headerAction: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 40 },
  permissionBanner: {
    minHeight: 44,
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: Colors.gray[1],
  },
  permissionBannerText: {
    flex: 1,
    ...fonts.caption3_m_13,
    color: MUTED,
  },
  list: {
    gap: 8,
  },
  stateBox: {
    minHeight: 220,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyBox: {
    minHeight: 220,
    marginTop: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: Colors.common.white,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  emptyTitle: {
    marginTop: 12,
    ...fonts.sub3_sb_16,
    color: Colors.gray[11],
  },
  emptyDesc: {
    marginTop: 5,
    ...fonts.caption3_m_13,
    color: MUTED,
    textAlign: "center",
  },
  card: {
    minHeight: 82,
    borderRadius: 14,
    backgroundColor: Colors.common.white,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    shadowColor: "#0F2042",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 2,
  },
  cardIconBox: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: Colors.gray[2],
    alignItems: "center",
    justifyContent: "center",
  },
  cardTextBox: {
    flex: 1,
    minWidth: 0,
    paddingRight: 2,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  cardTitle: {
    flex: 1,
    ...fonts.body1_m_16,
    color: Colors.gray[11],
  },
  cardTime: {
    ...fonts.caption4_m_12,
    color: Colors.gray[5],
  },
  cardBody: {
    marginTop: 4,
    ...fonts.caption6_r_12,
    color: MUTED,
  },
  unreadDot: {
    position: "absolute",
    top: 10,
    right: 12,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: BLUE,
  },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.60)" },
  modalScroll: { flex: 1 },
  modalScrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  modalCard: {
    width: "100%",
    maxWidth: 400,
    borderRadius: 14,
    padding: 20,
    paddingVertical: 28,
    backgroundColor: Colors.common.white,
  },
  modalTitle: {
    ...fonts.title4_sb_24,
    color: Colors.gray[11],
    marginBottom: 20,
  },
  modalInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: Colors.gray[2],
  },
  modalIcon: {
    width: 46,
    height: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: BLUE,
  },
  modalInfoTitle: { ...fonts.sub3_sb_16, color: Colors.gray[11] },
  modalInfoDescription: { ...fonts.caption6_r_12, color: MUTED, marginTop: 4 },
  modalNotes: { gap: 10, marginTop: 16 },
  modalNote: { ...fonts.caption3_m_13, color: MUTED },
  modalButtons: { flexDirection: "row", gap: 4, marginTop: 24 },
  modalButton: {
    flex: 1,
    minHeight: 52,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  declineButton: { borderWidth: 1, borderColor: BLUE },
  acceptButton: { backgroundColor: BLUE },
  declineText: { ...fonts.sub3_sb_16, color: BLUE },
  acceptText: { ...fonts.sub3_sb_16, color: Colors.common.white },
});
