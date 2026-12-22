import { PackingImportList } from "@/components/management/packing-import-list";
import { CountryFlag } from "@/components/ui/country-flag";
import { CountrySelectionSheet } from "@/components/ui/country-selection-sheet";
import { AppBackButton } from "@/components/ui/app-back-button";
import { Text } from "@/components/ui/app-text";
import CalendarModal from "@/components/ui/calendar";
import CalendarFillIcon from "@/assets/icon/calendar-fill.svg";
import { FieldLabel } from "@/components/ui/field-label";
import InputField from "@/components/ui/input-field";
import { Colors, commonStyles, fonts } from "@/constants/theme";
import {
  createPreparation,
  mergePackingGroups,
  preparePackingImport,
  type DeparturePreparation,
  loadPreparations,
  savePreparations,
  SCHEDULE_TYPES,
  type ScheduleType,
} from "@/src/storage/departurePreparations";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import ArrowRightIcon from "@/assets/icon/arrow-right.svg";
import {
  BottomSheetModal,
  BottomSheetView,
} from "@/components/ui/bottom-sheet";

const localDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export default function DeparturePreparationFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [title, setTitle] = useState("");
  const [scheduleType, setScheduleType] = useState<ScheduleType>("여행");
  const [country, setCountry] = useState("");
  const [region, setRegion] = useState("");
  const [departureDate, setDepartureDate] = useState("");
  const [countryVisible, setCountryVisible] = useState(false);
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [loading, setLoading] = useState(!!id);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [packageVisible, setPackageVisible] = useState(false);
  const [packingSource, setPackingSource] = useState<DeparturePreparation | null>(null);
  const [editingPreparation, setEditingPreparation] = useState<DeparturePreparation | null>(null);
  const [previewOpen, setPreviewOpen] = useState(true);
  const busy = useRef(false);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!id) return;
    let active = true;
    void loadPreparations()
      .then((lists) => {
        if (!active) return;
        const list = lists.find((entry) => entry.id === id);
        if (!list) {
          setLoadError("일정을 찾을 수 없어요.");
          return;
        }
        setEditingPreparation(list);
        setTitle(list.title);
        setScheduleType(list.scheduleType ?? "여행");
        setCountry(list.country);
        setRegion(list.region ?? "");
        setDepartureDate(list.departureDate);
      })
      .catch(() => {
        if (active) setLoadError("일정을 불러오지 못했어요. 다시 열어주세요.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const packingPreview = useMemo(() => {
    if (!packingSource) return [];
    const destination = editingPreparation
      ? { ...editingPreparation, scheduleType }
      : createPreparation({
          scheduleType,
          title: "",
          country: "",
          university: "",
          departureDate: "",
        });
    return preparePackingImport(packingSource, destination);
  }, [editingPreparation, packingSource, scheduleType]);
  const packingCount = packingPreview.reduce((count, group) => count + group.items.length, 0);

  const openPackingPicker = () => {
    Keyboard.dismiss();
    setPackageVisible(true);
  };

  const valid =
    !!title.trim() &&
    !!scheduleType &&
    !!country.trim() &&
    !!departureDate &&
    !loading &&
    !loadError;
  const submit = async () => {
    if (busy.current || !valid) return;
    busy.current = true;
    setSaving(true);
    setError("");
    try {
      const lists = await loadPreparations();
      const fields = {
        title: title.trim(),
        scheduleType,
        country,
        region: region.trim(),
        departureDate,
      };
      const existing = id ? lists.find((list) => list.id === id) : undefined;
      if (id && !existing) throw new Error("missing");
      const list = existing
        ? { ...existing, ...fields }
        : createPreparation({ ...fields, university: "" });
      if (packingSource) {
        list.groups = mergePackingGroups(list.groups, preparePackingImport(packingSource, list));
      }
      await savePreparations(existing
        ? lists.map((entry) => entry.id === id ? list : entry)
        : [...lists, list]);
      if (existing) router.back();
      else router.dismissTo("/management?tab=departure");
    } catch {
      setError("일정을 저장하지 못했어요. 다시 시도해주세요.");
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={commonStyles.container}>
      <View style={styles.header}>
        <View style={styles.headerSide}>
          <AppBackButton fallbackHref="/management?tab=departure" />
        </View>
        <Text style={fonts.sub3_sb_16}>출국 일정 {id ? "수정" : "등록"}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={id ? "일정 저장하기" : "일정 등록하기"}
          accessibilityState={{ disabled: !valid || saving }}
          disabled={!valid || saving}
          onPress={() => void submit()}
          style={styles.headerSide}
        >
          <Text
            style={[
              fonts.body1_m_16,
              styles.action,
              (!valid || saving) && styles.actionDisabled,
            ]}
          >
            {saving ? "저장 중" : id ? "저장하기" : "등록하기"}
          </Text>
        </Pressable>
      </View>
      {loading ? (
        <ActivityIndicator
          style={{ marginTop: 32 }}
          color={Colors.primary.default}
        />
      ) : loadError ? (
        <Text style={styles.error}>{loadError}</Text>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            <View style={styles.field}>
              <FieldLabel title="일정 이름" marginBottom={6} />
              <InputField
                value={title}
                onChangeText={setTitle}
                maxLength={80}
                placeholder="일정 이름을 입력해주세요"
                size="sm"
                accessibilityLabel="일정 이름"
              />
            </View>
            <View style={styles.field}>
              <FieldLabel title="일정 유형" marginBottom={6} />
              <View style={styles.types}>
                {SCHEDULE_TYPES.map((type) => (
                  <Pressable
                    key={type}
                    accessibilityRole="button"
                    accessibilityState={{ selected: type === scheduleType }}
                    onPress={() => setScheduleType(type)}
                    style={[
                      styles.chip,
                      type === scheduleType && styles.selectedChip,
                    ]}
                  >
                    <Text
                      style={[
                        fonts.body2_m_14,
                        {
                          color:
                            type === scheduleType
                              ? Colors.common.white
                              : Colors.gray[7],
                        },
                      ]}
                    >
                      {type}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={styles.field}>
              <FieldLabel title="국가 및 지역" marginBottom={6} />
              <Pressable
                style={styles.select}
                accessibilityRole="button"
                accessibilityLabel="국가 및 지역 선택"
                onPress={() => {
                  Keyboard.dismiss();
                  setCountryVisible(true);
                }}
              >
                <Text
                  style={[
                    fonts.body1_m_16,
                    {
                      color: country ? Colors.gray[11] : Colors.gray[5],
                      flex: 1,
                    },
                  ]}
                >
                  {country || "국가 및 지역을 선택해주세요"}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={22}
                  color={Colors.gray[11]}
                />
              </Pressable>
              {!!country && (
                <InputField
                  value={region}
                  onChangeText={setRegion}
                  maxLength={80}
                  placeholder="도시 / 지역을 입력해주세요 (선택)"
                  size="sm"
                  accessibilityLabel="도시 및 지역"
                  style={{ marginTop: 8 }}
                />
              )}
            </View>
            <View style={styles.field}>
              <FieldLabel title="출국일" marginBottom={6} />
              <Pressable
                style={styles.select}
                accessibilityRole="button"
                accessibilityLabel="출국일 선택"
                onPress={() => {
                  Keyboard.dismiss();
                  setCalendarVisible(true);
                }}
              >
                <Text
                  style={[
                    fonts.body1_m_16,
                    { color: departureDate ? Colors.gray[11] : Colors.gray[5] },
                  ]}
                >
                  {departureDate
                    ? departureDate.replaceAll("-", ".")
                    : "날짜를 입력해주세요"}
                </Text>
                <CalendarFillIcon
                  width={22}
                  height={22}
                  color={Colors.gray[5]}
                />
              </Pressable>
            </View>
            <View style={styles.field}>
              <FieldLabel
                title="준비물 (선택)"
                required={false}
                marginBottom={6}
              />
              {packingSource ? (
                <View style={styles.packingCard}>
                  <View style={styles.packingRow}>
                    <CountryFlag country={packingSource.country} width={32} height={32} />
                    <View style={styles.sourceText}>
                      <Text style={fonts.sub3_sb_16}>{packingSource.title}</Text>
                      <Text style={styles.sourceMeta}>
                        {packingSource.departureDate.replaceAll("-", ".")} · 준비물 {packingCount}개
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="불러올 일정 변경"
                      disabled={saving}
                      onPress={openPackingPicker}
                      hitSlop={6}
                    >
                      <Text style={styles.change}>변경</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="준비물 불러오기 선택 취소"
                      disabled={saving}
                      onPress={() => setPackingSource(null)}
                      hitSlop={6}
                    >
                      <Ionicons name="close" size={20} color={Colors.gray[7]} />
                    </Pressable>
                  </View>
                  <Pressable
                    style={[styles.packingRow, styles.previewHeader]}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: previewOpen }}
                    onPress={() => setPreviewOpen((open) => !open)}
                  >
                    <Text style={[fonts.sub4_sb_14, styles.sourceText]}>가져올 준비물</Text>
                    <Ionicons name={previewOpen ? "chevron-up" : "chevron-down"} size={16} color={Colors.gray[7]} />
                  </Pressable>
                  {previewOpen && (
                    <View style={styles.previewList}>
                      {packingCount === 0 ? (
                        <Text style={styles.sourceMeta}>새로 가져올 준비물이 없어요.</Text>
                      ) : packingPreview.map((group) => (
                        <View key={group.id} style={styles.previewGroup}>
                          <Text style={styles.previewCategory}>{group.title}</Text>
                          {group.items.map((item) => (
                            <Text key={item.id} style={styles.previewItem}>{item.title}</Text>
                          ))}
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              ) : (
                <Pressable
                  style={styles.select}
                  accessibilityRole="button"
                  disabled={saving}
                  onPress={openPackingPicker}
                >
                  <Text style={[fonts.body1_m_16, { color: Colors.gray[11] }]}>내 항목 불러오기</Text>
                  <ArrowRightIcon width={22} height={22} color={Colors.gray[5]} />
                </Pressable>
              )}
            </View>
            {!!error && (
              <Text accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      )}
      <CountrySelectionSheet
        visible={countryVisible}
        allowAll={false}
        selectedCountry={country}
        onClose={() => setCountryVisible(false)}
        onSelect={(value) => {
          setCountry(value);
          if (value !== country) setRegion("");
          setCountryVisible(false);
        }}
      />
      <CalendarModal
        visible={calendarVisible}
        value={
          departureDate ? new Date(`${departureDate}T00:00:00`) : undefined
        }
        onClose={() => setCalendarVisible(false)}
        onSelect={(date) => {
          setDepartureDate(localDate(date));
          setCalendarVisible(false);
        }}
      />
      <BottomSheetModal
        visible={packageVisible}
        onRequestClose={() => setPackageVisible(false)}
      >
        <View style={styles.overlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setPackageVisible(false)}
            accessibilityRole="button"
            accessibilityLabel="준비물 선택 닫기"
          />
          <BottomSheetView
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, 16) },
            ]}
          >
            {packageVisible && (
              <PackingImportList
                excludeId={id}
                selectedId={packingSource?.id}
                onClose={() => setPackageVisible(false)}
                onSelect={(source) => {
                  setPackingSource(source);
                  setPreviewOpen(true);
                  setPackageVisible(false);
                }}
              />
            )}
          </BottomSheetView>
        </View>
      </BottomSheetModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { ...commonStyles.header, paddingHorizontal: 16 },
  headerSide: { width: 68 },
  action: { color: Colors.primary.default, textAlign: "right" },
  actionDisabled: { color: Colors.gray[5] },
  content: {
    paddingHorizontal: 16,
    paddingTop: 28,
    paddingBottom: 40,
    gap: 28,
  },
  field: { gap: 0 },
  types: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 100,
    backgroundColor: Colors.gray[1],
  },
  selectedChip: { backgroundColor: Colors.gray[11] },
  select: {
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: Colors.gray[3],
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  overlay: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    height: "72%",
    paddingTop: 12,
    gap: 12,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
  },
  packingCard: {
    borderWidth: 1,
    borderColor: Colors.gray[3],
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingTop: 14,
  },
  packingRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  previewHeader: { marginTop: 12, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.gray[3] },
  previewList: { gap: 12, paddingBottom: 14 },
  previewGroup: { gap: 4 },
  previewCategory: { ...fonts.caption3_m_13, color: Colors.gray[7] },
  previewItem: { ...fonts.body2_m_14, color: Colors.gray[10] },
  sourceText: { flex: 1, gap: 4 },
  sourceMeta: { ...fonts.caption5_r_13, color: Colors.gray[6] },
  change: { ...fonts.body2_m_14, color: Colors.primary.default },
  error: { ...fonts.caption3_m_13, color: Colors.error.normal, padding: 16 },
});
