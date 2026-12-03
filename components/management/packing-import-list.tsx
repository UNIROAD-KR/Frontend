import CheckboxIcon from "@/assets/icon/checkbox.svg";
import CheckboxEmptyIcon from "@/assets/icon/checkbox-empty.svg";
import { Text } from "@/components/ui/app-text";
import Button from "@/components/ui/button";
import { CountryFlag } from "@/components/ui/country-flag";
import { ListLoadingIndicator } from "@/components/ui/list-loading-indicator";
import { Colors, fonts } from "@/constants/theme";
import {
  customPackingGroups,
  loadPreparations,
  mergePackingGroups,
  preparePackingImport,
  progress,
  type DeparturePreparation,
  type PreparationGroup,
} from "@/src/storage/departurePreparations";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

export function PackingImportList({
  excludeId,
  selectedId,
  saving,
  error,
  onClose,
  onSelect,
  destination,
  pending,
  onApply,
}: {
  excludeId?: string;
  selectedId?: string;
  saving?: boolean;
  error?: string;
  onClose: () => void;
  onSelect?: (source: DeparturePreparation) => void;
  destination?: DeparturePreparation;
  pending?: PreparationGroup[];
  onApply?: (groups: PreparationGroup[]) => void;
}) {
  const [lists, setLists] = useState<DeparturePreparation[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selectedItems, setSelectedItems] = useState<Record<string, string[]>>({});
  const [expandedIds, setExpandedIds] = useState<string[]>([]);
  const togglePreview = (id: string) => {
    setExpandedIds((current) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id],
    );
  };

  const toggleItems = (sourceId: string, itemIds: string[]) => {
    setSelectedItems((current) => {
      const selected = new Set(current[sourceId] ?? []);
      const remove = itemIds.every((id) => selected.has(id));
      for (const id of itemIds) {
        if (remove) selected.delete(id);
        else selected.add(id);
      }
      return { ...current, [sourceId]: [...selected] };
    });
  };

  const { sources, additions } = useMemo(() => {
    const groupsBySource = new Map<string, PreparationGroup[]>();
    let additions: PreparationGroup[] = [];
    const candidates = (lists ?? []).filter((list) => list.id !== excludeId);
    if (destination) {
      for (const source of candidates) {
        const ids = selectedItems[source.id];
        if (!ids?.length) continue;
        const selection = {
          ...source,
          groups: source.groups.map((group) => ({
            ...group,
            items: group.items.filter((item) => ids.includes(item.id)),
          })),
        };
        const groups = preparePackingImport(selection, destination, [...(pending ?? []), ...additions]);
        groupsBySource.set(source.id, groups);
        additions = mergePackingGroups(additions, groups);
      }
    }

    const sources = candidates
      .map((list) => {
        const otherSelections = [...groupsBySource]
          .filter(([id]) => id !== list.id)
          .flatMap(([, groups]) => groups);
        const groups = destination
          ? preparePackingImport(list, destination, [...(pending ?? []), ...otherSelections], true)
          : customPackingGroups(list);
        const count = groups.reduce((total, group) => total + group.items.length, 0);
        return { list, groups, count };
      })
      .filter(({ count }) => count > 0)
      .sort((a, b) => b.list.departureDate.localeCompare(a.list.departureDate));

    return { sources, additions };
  }, [destination, excludeId, lists, pending, selectedItems]);
  const itemCount = additions.reduce((count, group) => count + group.items.length, 0);

  useEffect(() => {
    let active = true;
    void loadPreparations()
      .then((entries) => { if (active) setLists(entries); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [attempt]);

  return (
    <>
      <View style={styles.handle} />
      <View style={styles.header}>
        <Text style={[fonts.title4_sb_24, styles.fill]}>내 항목 불러오기</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="닫기" disabled={saving} hitSlop={8} onPress={onClose}>
          <Ionicons name="close-outline" size={26} color={Colors.gray[10]} />
        </Pressable>
      </View>
      <Text style={styles.note}>
        {onApply
          ? "일정 전체를 체크하거나, 오른쪽 화살표를 열어 가져올 준비물만 골라주세요."
          : "준비물을 가져올 일정을 선택하세요."}
      </Text>
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <ScrollView style={styles.fill} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {failed ? (
          <Pressable accessibilityRole="button" onPress={() => {
            setFailed(false);
            setAttempt((current) => current + 1);
          }}>
            <Text style={styles.empty}>일정을 불러오지 못했어요. 다시 시도</Text>
          </Pressable>
        ) : lists === null ? (
          <ListLoadingIndicator label="일정을 불러오는 중이에요" />
        ) : sources.length === 0 ? (
          <Text style={styles.empty}>불러올 수 있는 준비물이 있는 다른 일정이 없어요.</Text>
        ) : sources.map(({ list, groups, count }) => {
          const expanded = expandedIds.includes(list.id);
          const availableIds = groups.flatMap((group) => group.items.map((item) => item.id));
          const checkedIds = selectedItems[list.id] ?? [];
          const checkedCount = availableIds.filter((id) => checkedIds.includes(id)).length;
          const selected = onApply ? checkedCount > 0 : selectedId === list.id;
          const fullySelected = checkedCount === count;
          const partiallySelected = checkedCount > 0 && !fullySelected;
          const scheduleInfo = (
            <>
              <CountryFlag country={list.country} width={32} height={32} />
              <View style={styles.fill}>
                <Text style={fonts.sub3_sb_16}>{list.title}</Text>
                <Text style={styles.meta}>{list.departureDate.replaceAll("-", ".")}{list.scheduleType ? ` · ${list.scheduleType}` : ""}</Text>
              </View>
            </>
          );
          const complete = !onApply && progress(list).percent === 100;
          return (
            <View key={list.id}>
              {onApply ? (
                <View style={[styles.row, selected && styles.selected]}>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityLabel={`${list.title} 선택`}
                    accessibilityState={{ checked: partiallySelected ? "mixed" : fullySelected, disabled: !!saving }}
                    disabled={saving}
                    style={styles.rowAction}
                    hitSlop={6}
                    onPress={() => toggleItems(list.id, availableIds)}
                  >
                    {partiallySelected ? (
                      <View style={styles.partialCheckbox}>
                        <CheckboxEmptyIcon width={24} height={24} />
                        <Ionicons name="remove" size={16} color={Colors.primary.default} style={styles.partialMark} />
                      </View>
                    ) : fullySelected ? (
                      <CheckboxIcon width={24} height={24} />
                    ) : (
                      <CheckboxEmptyIcon width={24} height={24} />
                    )}
                  </Pressable>
                  {scheduleInfo}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${list.title} ${expanded ? "구성 접기" : "구성 펼치기"}`}
                    accessibilityState={{ expanded, disabled: !!saving }}
                    disabled={saving}
                    style={styles.rowAction}
                    hitSlop={6}
                    onPress={() => togglePreview(list.id)}
                  >
                    <Ionicons
                      name={expanded ? "chevron-up" : "chevron-down"}
                      size={20}
                      color={Colors.gray[8]}
                    />
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled: !!saving }}
                  disabled={saving}
                  onPress={() => onSelect?.(list)}
                  style={[styles.row, selected && styles.selected]}
                >
                  {scheduleInfo}
                  <View style={styles.details}>
                    <Text style={styles.meta}>준비물 {count}개</Text>
                    <Text style={[styles.badge, complete && styles.complete]}>{complete ? "완료" : "준비 중"}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={selected ? Colors.primary.default : Colors.gray[6]} />
                </Pressable>
              )}
              {onApply && expanded && (
                <View style={styles.preview}>
                  {groups.map((group) => (
                    <View key={group.id} style={styles.previewGroup}>
                      <View style={styles.previewCategoryTag}>
                        <Text style={styles.previewCategory}>{group.title}</Text>
                      </View>
                      {group.items.map((item) => (
                        <Pressable
                          key={item.id}
                          style={styles.previewItemRow}
                          accessibilityRole="checkbox"
                          accessibilityLabel={item.title}
                          accessibilityState={{ checked: checkedIds.includes(item.id), disabled: !!saving }}
                          disabled={saving}
                          onPress={() => toggleItems(list.id, [item.id])}
                        >
                          {checkedIds.includes(item.id) ? (
                            <CheckboxIcon width={20} height={20} />
                          ) : (
                            <CheckboxEmptyIcon width={20} height={20} />
                          )}
                          <Text style={styles.previewItem}>{item.title}</Text>
                        </Pressable>
                      ))}
                    </View>
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
      {onApply && (
        <Button
          style={styles.apply}
          title={saving ? "저장 중…" : itemCount ? `${itemCount}개 추가하기` : "추가하기"}
          disabled={saving || itemCount === 0}
          onPress={() => onApply(additions)}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  handle: { width: 56, height: 4, borderRadius: 2, alignSelf: "center", backgroundColor: Colors.gray[4] },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  meta: { ...fonts.caption5_r_13, color: Colors.gray[7] },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 14, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: Colors.gray[2] },
  selected: { backgroundColor: Colors.gray[1], borderRadius: 8 },
  preview: { padding: 12, gap: 12, borderBottomWidth: 1, borderBottomColor: Colors.gray[2] },
  previewGroup: { gap: 5 },
  previewCategoryTag: {
    alignSelf: "flex-start",
    backgroundColor: "#EFF6FF",
    borderRadius: 3,
    paddingHorizontal: 4,
    paddingVertical: 2,
    marginBottom: 2,
  },
  previewCategory: { ...fonts.sub4_sb_14, color: Colors.primary.default },
  previewItemRow: { minHeight: 40, flexDirection: "row", alignItems: "center", gap: 8 },
  previewItem: { ...fonts.body4_r_14, color: Colors.gray[8], flex: 1 },
  partialCheckbox: { alignItems: "center", justifyContent: "center" },
  partialMark: { position: "absolute" },
  rowAction: { width: 32, height: 36, alignItems: "center", justifyContent: "center" },
  apply: { flex: 0 },
  details: { alignItems: "flex-end", gap: 4 },
  badge: { ...fonts.caption4_m_12, color: Colors.gray[7], backgroundColor: Colors.gray[2], paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: "hidden" },
  complete: { color: Colors.primary.default, backgroundColor: Colors.primary.light },
  empty: { ...fonts.body2_m_14, color: Colors.gray[7], paddingVertical: 32, textAlign: "center" },
  note: { ...fonts.caption5_r_13, color: Colors.gray[7], backgroundColor: Colors.gray[1], borderRadius: 8, padding: 12 },
  error: { ...fonts.caption5_r_13, color: Colors.error.normal },
});
