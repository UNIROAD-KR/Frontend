import { Text, TextInput } from "@/components/ui/app-text";
import { FilterResetButton } from "@/components/ui/filter-reset-button";
import type { FreePostStatusFilter } from "../../../src/api/freePosts";
import PlusLineIcon from "@/assets/icon/plus-line.svg";
import SearchIcon from "@/assets/icon/search-icon.svg";
import SortIcon from "@/assets/icon/sort.svg";
import FilterIcon from "@/assets/icon/filter.svg";
import {
  BottomSheetModal,
  BottomSheetView,
} from "@/components/ui/bottom-sheet";
import { ScrollToTopView } from "@/components/ui/scroll-to-top-view";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useFocusEffect, useIsFocused } from "@react-navigation/native";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import {
  type CompanionPostResponse,
  searchCompanionPosts,
} from "../../../src/api/companion";
import { CompanionPostCard, CompanionPostSkeleton } from "@/components/community/CompanionPostCard";
import {
  FreePostSummaryResponse,
  getFreePosts,
} from "../../../src/api/freePosts";
import { Colors, commonStyles, fonts } from "@/constants/theme";
import { BLUE } from "../../../src/data/community";
import FreePostList, { FreePostListSkeleton } from "@/components/profile/FreePostList";
import {
  CompanionFilterSheet,
  emptyCompanionFilters,
  matchesCompanionFilters,
  type CompanionFilters,
} from "@/components/community/CompanionFilterSheet";
import EmptyState from "@/components/ui/empty-state";

const communityTabs = ["자유 게시판", "동행 모집"] as const;
const boardStatusFilters: FreePostStatusFilter[] = [
  "전체",
  "고민글",
  "사담글",
  "질문글",
];
const COMMUNITY_PAGE_SIZE = 10;
const boardSortOptions = [
  { value: "popular", label: "인기순" },
  { value: "newest", label: "최신순" },
  { value: "oldest", label: "오래된순" },
] as const;

type CommunityTab = (typeof communityTabs)[number];
type BoardSortOrder = (typeof boardSortOptions)[number]["value"];
const companionSortOptions = [
  { value: "newest", label: "최신순" },
  { value: "oldest", label: "오래된순" },
] as const;
type CompanionSortOrder = (typeof companionSortOptions)[number]["value"];

const BoardStatusFilters = React.memo(function BoardStatusFilters({
  selectedStatus,
  onSelect,
}: {
  selectedStatus: FreePostStatusFilter;
  onSelect: (status: FreePostStatusFilter) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.boardStatusFilterRow}
    >
      {boardStatusFilters.map((status) => {
        const selected = selectedStatus === status;
        return (
          <Pressable
            key={status}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onSelect(status)}
            style={[
              styles.boardStatusFilter,
              selected && styles.boardStatusFilterSelected,
            ]}
          >
            <Text
              style={[
                fonts.body2_m_14,
                selected
                  ? styles.boardStatusFilterTextSelected
                  : styles.boardStatusFilterText,
              ]}
            >
              {status}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
});

export default function CommunityScreen() {
  const router = useRouter();
  const { tab, fromTab } = useLocalSearchParams<{
    tab?: string | string[];
    fromTab?: string | string[];
  }>();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const initialTab = Array.isArray(tab) ? tab[0] : tab;
  const [activeTab, setActiveTab] = useState<CommunityTab>(
    initialTab === "companion" ? "동행 모집" : "자유 게시판",
  );
  const [boardKeyword, setBoardKeyword] = useState("");
  const [companionKeyword, setCompanionKeyword] = useState("");
  const [companionFilterSheetVisible, setCompanionFilterSheetVisible] =
    useState(false);
  const [companionFilters, setCompanionFilters] = useState<CompanionFilters>(
    emptyCompanionFilters,
  );
  const [selectedBoardStatus, setSelectedBoardStatus] =
    useState<FreePostStatusFilter>("전체");
  const [boardSortOrder, setBoardSortOrder] =
    useState<BoardSortOrder>("newest");
  const [companionSortOrder, setCompanionSortOrder] =
    useState<CompanionSortOrder>("newest");
  const [companionSortSheetVisible, setCompanionSortSheetVisible] =
    useState(false);
  const [boardSortSheetVisible, setBoardSortSheetVisible] = useState(false);
  const [boardPosts, setBoardPosts] = useState<FreePostSummaryResponse[]>([]);
  const [boardLoadError, setBoardLoadError] = useState(false);
  const [boardNextCursorId, setBoardNextCursorId] = useState<number | null>(
    null,
  );
  const [boardHasNext, setBoardHasNext] = useState(false);
  const [boardLoading, setBoardLoading] = useState(true);
  const [loadingMoreBoard, setLoadingMoreBoard] = useState(false);
  const didMountRef = useRef(false);
  const boardKeywordRef = useRef("");
  const selectedBoardStatusRef = useRef(selectedBoardStatus);
  const didMountBoardStatusRef = useRef(false);
  const isWide = width >= 768;

  const loadFreePosts = useCallback(
    async (
      cursorId?: number,
      append = false,
      keywordText = boardKeywordRef.current,
    ) => {
      const keyword = keywordText.trim();
      try {
        const freeResponse = await getFreePosts(
          {
            cursorId,
            keyword: keyword.length > 0 ? keyword : undefined,
            size: COMMUNITY_PAGE_SIZE,
          },
          selectedBoardStatusRef.current,
        );
        console.log(freeResponse.data);
        const cursorData = freeResponse.data;
        const nextItems = cursorData?.items ?? [];

        setBoardLoadError(false);
        setBoardPosts((prev) => (append ? [...prev, ...nextItems] : nextItems));
        setBoardNextCursorId(cursorData?.nextCursorId ?? null);
        setBoardHasNext(cursorData?.hasNext ?? false);
      } catch (error: any) {
        setBoardLoadError(true);
        console.log(
          "자유게시판 목록 조회 실패:",
          error.response?.data || error.message,
        );
      } finally {
        if (!append) setBoardLoading(false);
      }
    },
    [],
  );

  const isFocused = useIsFocused();
  const {
    data: companionData,
    isPending: companionLoading,
    isLoadingError: companionLoadError,
    isFetchNextPageError: companionLoadMoreError,
    isFetching: companionFetching,
    isFetchingNextPage: loadingMoreCompanion,
    hasNextPage: companionHasNext,
    fetchNextPage: fetchNextCompanionPage,
    refetch: refetchCompanions,
  } = useInfiniteQuery({
    queryKey: ["companions", "community", companionSortOrder, COMMUNITY_PAGE_SIZE],
    enabled: isFocused,
    initialPageParam: { status: "RECRUITING" } as {
      status: CompanionPostResponse["status"];
      cursorId?: number;
    },
    queryFn: async ({ pageParam }) => {
      const sort: "OLDEST" | "LATEST" = companionSortOrder === "oldest" ? "OLDEST" : "LATEST";
      const params = {
        ...pageParam,
        size: COMMUNITY_PAGE_SIZE,
        sort,
      };
      const { data } = await searchCompanionPosts(params);
      const page = data.data;
      if (pageParam.status === "RECRUITING" && !page.hasNext) {
        const remaining = COMMUNITY_PAGE_SIZE - page.items.length;
        // 한 페이지가 꽉 찼을 때도 완료 글이 실제로 있어야 더보기를 표시한다.
        const completed = await searchCompanionPosts({
          status: "COMPLETED",
          sort,
          size: Math.max(1, remaining),
        });
        const completedPage = completed.data.data;
        if (remaining === 0) {
          return { ...page, status: pageParam.status, hasNext: completedPage.items.length > 0 };
        }
        return {
          ...completedPage,
          items: [...page.items, ...completedPage.items],
          status: "COMPLETED" as const,
        };
      }
      return { ...page, status: pageParam.status };
    },
    getNextPageParam: (page, _pages, _cursor, cursors) => {
      const cursorId = page.nextCursorId;
      if (page.hasNext && cursorId != null && !cursors.some(
        (cursor) => cursor.status === page.status && cursor.cursorId === cursorId,
      )) {
        return { status: page.status, cursorId };
      }
      return page.status === "RECRUITING" && page.hasNext && cursorId == null
        ? { status: "COMPLETED" as const }
        : undefined;
    },
  });

  const handleLoadMoreBoard = async () => {
    if (!boardHasNext || boardNextCursorId == null || loadingMoreBoard) {
      return;
    }

    setLoadingMoreBoard(true);
    try {
      await loadFreePosts(boardNextCursorId, true, boardKeywordRef.current);
    } finally {
      setLoadingMoreBoard(false);
    }
  };

  const handleLoadMoreCompanion = () => {
    if (companionHasNext && !companionFetching) {
      void fetchNextCompanionPage({ cancelRefetch: false });
    }
  };

  useFocusEffect(
    useCallback(() => {
      void loadFreePosts();
    }, [loadFreePosts]),
  );

  useEffect(() => {
    boardKeywordRef.current = boardKeyword.trim();

    if (!didMountRef.current) {
      didMountRef.current = true;
      return undefined;
    }

    const timer = setTimeout(() => {
      loadFreePosts(undefined, false, boardKeyword);
    }, 300);

    return () => clearTimeout(timer);
  }, [boardKeyword, loadFreePosts]);

  useEffect(() => {
    selectedBoardStatusRef.current = selectedBoardStatus;
  }, [selectedBoardStatus]);

  useEffect(() => {
    if (!didMountBoardStatusRef.current) {
      didMountBoardStatusRef.current = true;
      return;
    }

    void loadFreePosts();
  }, [selectedBoardStatus, loadFreePosts]);

  const openedFromTab =
    (Array.isArray(fromTab) ? fromTab[0] : fromTab) === "true";

  useEffect(() => {
    if (initialTab === "companion") {
      setActiveTab("동행 모집");
    } else if (initialTab === "free") {
      setActiveTab("자유 게시판");
    }
  }, [initialTab]);

  const filteredBoardPosts = useMemo(() => {
    const keyword = boardKeyword.trim().toLowerCase();

    const filtered = boardPosts.filter((post) => {
      const matchesKeyword =
        keyword.length === 0 ||
        `${post.title} ${post.preview}`.toLowerCase().includes(keyword);

      return matchesKeyword;
    });
    return [...filtered].sort((a, b) => {
      const dateOrder =
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (boardSortOrder === "popular") {
        return b.likeCount - a.likeCount || -dateOrder;
      }
      return boardSortOrder === "oldest" ? dateOrder : -dateOrder;
    });
  }, [boardKeyword, boardPosts, boardSortOrder]);

  const filteredCompanions = useMemo(() => {
    const keyword = companionKeyword.trim().toLowerCase();
    const postsById = new Map(
      companionData?.pages.flatMap((page) =>
        (page.items ?? []).map((post) => [post.id, post] as const),
      ),
    );
    const filtered = [...postsById.values()].filter((post) => {
      const matchesKeyword =
        !keyword ||
        `${post.title} ${post.country} ${post.region}`
          .toLowerCase()
          .includes(keyword);

      return matchesKeyword && matchesCompanionFilters(post, companionFilters);
    });

    return [...filtered].sort((a, b) => {
      if (a.status !== b.status) return a.status === "RECRUITING" ? -1 : 1;
      const dateOrder =
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      return companionSortOrder === "oldest" ? dateOrder : -dateOrder;
    });
  }, [companionData, companionKeyword, companionFilters, companionSortOrder]);

  const hasCompanionFilters = useMemo(
    () =>
      (Object.keys(emptyCompanionFilters) as (keyof CompanionFilters)[]).some(
        (key) => companionFilters[key] !== emptyCompanionFilters[key],
      ),
    [companionFilters],
  );

  const handleFabPress = () => {
    router.push({
      pathname: "/community-write",
      params: { type: activeTab === "자유 게시판" ? "free" : "companion" },
    } as never);
  };

  return (
    <SafeAreaView
      edges={["left", "right", "bottom"]}
      style={commonStyles.container}
    >
      {/* <View style={styles.header}>
        {!openedFromTab ? (
          <AppBackButton fallbackHref="/home" style={styles.headerBackButton} />
        ) : null}
      </View> */}

      <View style={[styles.fixedHeader, isWide && styles.contentWide]}>
        <View style={styles.tradeTypeBox}>
          {communityTabs.map((tab) => {
            const active = activeTab === tab;

            return (
              <Pressable
                key={tab}
                style={[
                  commonStyles.smallTabButton,
                  active && commonStyles.smallTabButtonActive,
                ]}
                onPress={() => setActiveTab(tab)}
              >
                <Text
                  style={[
                    fonts.sub3_sb_16,
                    { color: Colors.gray[6] },
                    active && { color: Colors.common.black },
                  ]}
                >
                  {tab}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {activeTab === "자유 게시판" ? (
          <>
            <View style={styles.boardSearchRow}>
              <View style={styles.searchBox}>
                <TextInput
                  style={styles.searchInput}
                  placeholder="키워드로 검색해보세요"
                  placeholderTextColor={Colors.gray[6]}
                  value={boardKeyword}
                  onChangeText={setBoardKeyword}
                />
                <SearchIcon />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`정렬 기준: ${boardSortOptions.find((option) => option.value === boardSortOrder)?.label}`}
                onPress={() => setBoardSortSheetVisible(true)}
                style={styles.boardSortButton}
              >
                <SortIcon />
              </Pressable>
            </View>

            <BoardStatusFilters
              selectedStatus={selectedBoardStatus}
              onSelect={setSelectedBoardStatus}
            />
          </>
        ) : (
          <>
            <View style={styles.boardSearchRow}>
              <View style={styles.searchBox}>
                <TextInput
                  style={styles.searchInput}
                  placeholder="키워드로 검색해보세요"
                  placeholderTextColor={Colors.gray[6]}
                  value={companionKeyword}
                  onChangeText={setCompanionKeyword}
                />
                <SearchIcon />
              </View>
              <View style={styles.filterButtonWrap}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="동행 모집 필터"
                  onPress={() => setCompanionFilterSheetVisible(true)}
                  style={[
                    styles.boardSortButton,
                    hasCompanionFilters && {
                      borderColor: Colors.primary.default,
                    },
                  ]}
                >
                  <FilterIcon
                    color={
                      hasCompanionFilters ? Colors.primary.default : "#17191D"
                    }
                  />
                </Pressable>
                {hasCompanionFilters && (
                  <FilterResetButton
                    onPress={() => setCompanionFilters(emptyCompanionFilters)}
                  />
                )}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`정렬 기준: ${companionSortOptions.find((option) => option.value === companionSortOrder)?.label}`}
                onPress={() => setCompanionSortSheetVisible(true)}
                style={styles.boardSortButton}
              >
                <SortIcon />
              </Pressable>
            </View>
          </>
        )}
      </View>

      <ScrollToTopView
      contentContainerStyle={[styles.content, isWide && styles.contentWide]}
        showsVerticalScrollIndicator={false}
      >
        {activeTab === "자유 게시판" && boardLoading ? (
          <FreePostListSkeleton />
        ) : activeTab === "동행 모집" && companionLoading ? (
          <View
            accessible
            accessibilityLabel="동행 모집을 불러오는 중이에요"
            accessibilityState={{ busy: true }}
            style={styles.companionSkeletonList}
          >
            {[0, 1, 2].map((index) => <CompanionPostSkeleton key={index} />)}
          </View>
        ) : activeTab === "동행 모집" && companionLoadError ? (
          <Pressable accessibilityRole="button" onPress={() => void refetchCompanions()}>
            <EmptyState title="동행 모집을 불러오지 못했어요" description="눌러서 다시 시도해 주세요." />
          </Pressable>
        ) : activeTab === "자유 게시판" ? (
          <View>
            <FreePostList
              data={filteredBoardPosts}
              boardKeyword={boardKeyword}
              boardLoadError={boardLoadError}
              onRetry={() => loadFreePosts(undefined, false, boardKeyword)}
            />

            {loadingMoreBoard ? (
              <FreePostListSkeleton loadingMore />
            ) : boardHasNext && (
              <Pressable
                style={styles.loadMoreButton}
                onPress={handleLoadMoreBoard}
              >
                <Text style={styles.loadMoreText}>더보기</Text>
              </Pressable>
            )}
          </View>
        ) : (
          <View>
            <View style={[styles.companionList, isWide && styles.gridList]}>
              {filteredCompanions.length === 0 && (
                <EmptyState
                  title={
                    hasCompanionFilters
                      ? "조건에 맞는 동행이 없어요"
                      : "아직 모집 중인 동행이 없어요"
                  }
                  description={
                    hasCompanionFilters
                      ? "필터를 바꾸거나 초기화해 보세요"
                      : "첫 번째 동행 모집 글을 올려 보세요!"
                  }
                />
              )}
              <View style={{ marginLeft: 2, gap: 14 }}>
                {filteredCompanions.map((post) => (
                  <CompanionPostCard
                    key={post.id}
                    post={post}
                    style={isWide && styles.gridCard}
                    onPress={() =>
                      router.push({
                        pathname: "/community-detail",
                        params: { type: "companion", id: String(post.id) },
                      } as never)
                    }
                  />
                ))}
              </View>
            </View>

            {loadingMoreCompanion ? (
              <CompanionPostSkeleton />
            ) : companionHasNext && (
              <Pressable
                style={styles.loadMoreButton}
                onPress={handleLoadMoreCompanion}
                disabled={companionFetching}
              >
                <Text style={styles.loadMoreText}>
                  {companionLoadMoreError ? "다시 시도" : "더보기"}
                </Text>
              </Pressable>
            )}
          </View>
        )}
      </ScrollToTopView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          activeTab === "자유 게시판" ? "자유 게시판 글쓰기" : "동행 모집"
        }
        style={commonStyles.fab}
        onPress={handleFabPress}
      >
        <PlusLineIcon />
      </Pressable>

      <BottomSheetModal
        visible={boardSortSheetVisible}
        onRequestClose={() => setBoardSortSheetVisible(false)}
      >
        <View style={styles.boardSortOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel="정렬 선택 닫기"
            onPress={() => setBoardSortSheetVisible(false)}
          />
          <BottomSheetView style={styles.boardSortSheet}>
            <View style={styles.boardSortOptions}>
              <View style={styles.boardSortHandle} />
              {boardSortOptions.map((option) => (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityState={{
                    checked: boardSortOrder === option.value,
                  }}
                  onPress={() => {
                    setBoardSortOrder(option.value);
                    setBoardSortSheetVisible(false);
                  }}
                  style={styles.boardSortOption}
                >
                  <Text style={styles.boardSortOptionText}>{option.label}</Text>
                </Pressable>
              ))}
            </View>
            <View style={{ height: insets.bottom }} />
          </BottomSheetView>
        </View>
      </BottomSheetModal>
      <BottomSheetModal
        visible={companionSortSheetVisible}
        onRequestClose={() => setCompanionSortSheetVisible(false)}
      >
        <View style={styles.boardSortOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel="정렬 선택 닫기"
            onPress={() => setCompanionSortSheetVisible(false)}
          />
          <BottomSheetView style={styles.boardSortSheet}>
            <View style={styles.boardSortOptions}>
              <View style={styles.boardSortHandle} />
              {companionSortOptions.map((option) => (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityState={{
                    checked: companionSortOrder === option.value,
                  }}
                  onPress={() => {
                    setCompanionSortOrder(option.value);
                    setCompanionSortSheetVisible(false);
                  }}
                  style={styles.boardSortOption}
                >
                  <Text style={styles.boardSortOptionText}>{option.label}</Text>
                </Pressable>
              ))}
            </View>
            <View style={{ height: insets.bottom }} />
          </BottomSheetView>
        </View>
      </BottomSheetModal>
      <CompanionFilterSheet
        visible={companionFilterSheetVisible}
        value={companionFilters}
        onClose={() => setCompanionFilterSheetVisible(false)}
        onApply={(filters) => {
          setCompanionFilters(filters);
          setCompanionFilterSheetVisible(false);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 23,
    paddingTop: 0,
    paddingBottom: 0,
    backgroundColor: "#FFFFFF",
  },
  headerTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: "900",
    color: "#111111",
    letterSpacing: 0,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 17,
  },
  headerBackButton: {
    width: 24,
    height: 24,
    marginRight: 16,
  },
  iconBtn: {
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  icon: {
    width: 22,
    height: 22,
    resizeMode: "contain",
  },
  fixedHeader: {
    paddingHorizontal: 23,
  },
  content: {
    paddingHorizontal: 23,
    paddingBottom: 20,
  },
  contentWide: {
    width: "100%",
    maxWidth: 980,
    alignSelf: "center",
  },
  tradeTypeBox: {
    flexDirection: "row",
    justifyContent: "flex-start",
    marginHorizontal: -7,
    marginBottom: 8,
  },
  searchBox: {
    flex: 1,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: Colors.gray[3],
    backgroundColor: Colors.common.white,
    paddingHorizontal: 20,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  searchInput: {
    ...fonts.body3_r_16,
    flex: 1,
    lineHeight: undefined,
    color: Colors.common.black,
    padding: 0,
    textAlignVertical: "center",
    includeFontPadding: false,
  },
  boardSearchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  boardStatusFilterRow: {
    gap: 8,
    paddingRight: 4,
    paddingBottom: 14,
  },
  boardStatusFilter: {
    height: 38,
    borderRadius: 20,
    backgroundColor: "#F6F8FA",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 15,
  },
  boardStatusFilterSelected: {
    backgroundColor: "#191F28",
  },
  boardStatusFilterText: {
    color: "#6B7684",
  },
  boardStatusFilterTextSelected: {
    color: "#FFFFFF",
  },
  boardSortButton: {
    width: 52,
    height: 52,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: "#E2E5E9",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  filterButtonWrap: { position: "relative" },
  boardSortOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  boardSortSheet: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    overflow: "hidden",
  },
  boardSortOptions: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 20,
    paddingTop: 34,
    paddingBottom: 20,
  },
  boardSortHandle: {
    position: "absolute",
    top: 9,
    alignSelf: "center",
    width: 72,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#D2D6DC",
  },
  boardSortOption: {
    minHeight: 52,
    justifyContent: "center",
  },
  boardSortOptionText: {
    ...fonts.body1_m_16,
    color: Colors.gray[10],
  },
  loadMoreButton: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.gray[3],
    alignItems: "center",
    justifyContent: "center",
    marginTop: 14,
    backgroundColor: Colors.common.white,
  },
  loadMoreText: {
    ...fonts.body2_m_14,
    color: Colors.gray[8],
  },
  gridList: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "stretch",
  },
  gridCard: {
    width: "48.7%",
  },
  clearDateButton: {
    height: 28,
    borderRadius: 14,
    backgroundColor: "#EEF1F6",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
  },
  clearDateText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#666666",
  },
  dateRangeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  dateRangeButton: {
    flex: 1,
    minHeight: 64,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E5EAF2",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: "space-between",
  },
  dateRangeButtonActive: {
    borderColor: "#C9D4FF",
    backgroundColor: "#F4F7FF",
  },
  dateRangeLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  dateRangeLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: "#8A8A8A",
  },
  dateRangeLabelActive: {
    color: BLUE,
  },
  dateRangeValue: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: "900",
    color: "#A0A0A0",
  },
  dateRangeValueActive: {
    color: "#111111",
  },
  dateRangeDivider: {
    width: 10,
    height: 1,
    borderRadius: 1,
    backgroundColor: "#B9C0CC",
  },
  applyFilterButton: {
    height: 43,
    borderRadius: 13,
    backgroundColor: BLUE,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
  applyFilterText: {
    fontSize: 14,
    fontWeight: "900",
    color: "#FFFFFF",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: "#111111",
  },
  nowHeader: {
    marginTop: 0,
    marginBottom: 12,
  },
  companionSkeletonList: { marginLeft: 2, gap: 14 },
  companionList: {
    gap: 20,
  },
  companionEmpty: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 72,
    gap: 8,
  },
  companionEmptyTitle: {
    ...fonts.body1_m_16,
    color: Colors.gray[9],
    marginTop: 8,
  },
  companionEmptyDesc: {
    ...fonts.caption5_r_13,
    color: Colors.gray[6],
  },
  pickerOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(17, 17, 17, 0.32)",
  },
  pickerBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  pickerSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: "#FFFFFF",
    paddingBottom: 28,
    overflow: "hidden",
  },
  pickerHeader: {
    height: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#EEF0F4",
  },
  pickerCancel: {
    fontSize: 15,
    fontWeight: "800",
    color: "#777777",
  },
  pickerTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: "#111111",
  },
  pickerDone: {
    fontSize: 15,
    fontWeight: "900",
    color: BLUE,
  },
  iosPicker: {
    height: 210,
    backgroundColor: "#FFFFFF",
  },
});
