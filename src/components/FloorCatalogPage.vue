<script setup>
import { computed, watch } from "vue";
import Catalog from "./Catalog.vue";
import Search from "./Search.vue";
import Filter from "./UI/Filter.vue";
import Button from "./UI/Button.vue";
import SkeletonCard from "./UI/Preloader.vue";
import SeoTextBlock from "./SeoTextBlock.vue";
import { useCatalogPage } from "../composables/useCatalogPage";
import {
  applyMultiValueFilter,
  applyShowroomAvailabilityFilter,
  applySearch,
  applySingleValueFilters,
  normalizeFloorText,
  shouldLoadMoreForEmptyResult,
  showroomAvailabilityFilter,
  sortByPrice,
  sortFilter,
} from "../lib/catalogFilters";
import {
  categoryFields,
  floorFormFields,
} from "../lib/catalogSchema";

const props = defineProps({
  title: { type: String, default: "Напольные покрытия" },
  lockedForm: { type: String, default: "" },
  seoTitle: { type: String, default: "" },
  seoParagraphs: { type: Array, default: () => [] },
});

const isSelectableFilter = (field) =>
  field?.type === "select" || field?.type === "multiselect";
const isEngineeredBoard = (value) =>
  normalizeFloorText(value) === "инженерная доска";

const floorCategoryFields = categoryFields.floors || [];
const formFilter = floorCategoryFields.find((field) => field.key === "form");
const commonFloorFilters = floorCategoryFields.filter(
  (field) => field.key !== "form" && isSelectableFilter(field)
);

function filtersForForm(form) {
  const subtypeFilters = (floorFormFields[form] || []).filter(
    isSelectableFilter
  );
  return isEngineeredBoard(form)
    ? subtypeFilters
    : [...commonFloorFilters, ...subtypeFilters];
}

const allSelectableFloorFields = [
  ...floorCategoryFields,
  ...Object.values(floorFormFields).flat(),
].filter(isSelectableFilter);

const defaultFilters = () => ({
  sort: "",
  isExhibit: "",
  ...Object.fromEntries(
    allSelectableFloorFields.map((field) => [
      field.key,
      field.type === "multiselect" ? [] : "",
    ])
  ),
});

const {
  searchQuery,
  loading,
  loadingMore,
  hasMore,
  bottomEl,
  controlsKey,
  filterKey,
  searchKey,
  filterState,
  processed,
  showNoResults,
  resetFilters,
  loadMore,
} = useCatalogPage({
  category: "floors",
  pageSize: props.lockedForm ? 80 : 40,
  defaultFilters,
  normalize: normalizeFloorText,
  autoResetEmptyState: false,
  onLoadError: (error) => console.error("floors loadMore error:", error),
  processProducts: ({ products, searchQuery, filters }) => {
    let arr = applySearch(products, searchQuery, normalizeFloorText);
    const selectedForm = props.lockedForm || filters.form;
    const activeFilters = filtersForForm(selectedForm);
    const activeSimple = activeFilters
      .filter((filter) => filter.type === "select")
      .map((filter) => filter.key);

    if (props.lockedForm) {
      arr = applySingleValueFilters(
        arr,
        { form: props.lockedForm },
        ["form"],
        normalizeFloorText
      );
    } else {
      activeSimple.unshift("form");
    }

    arr = applySingleValueFilters(
      arr,
      filters,
      activeSimple,
      normalizeFloorText
    );

    activeFilters
      .filter((filter) => filter.type === "multiselect")
      .forEach((filter) => {
        arr = applyMultiValueFilter(
          arr,
          filters[filter.key],
          filter.key,
          normalizeFloorText
        );
      });

    arr = applyShowroomAvailabilityFilter(
      arr,
      filters.isExhibit,
      normalizeFloorText
    );

    return sortByPrice(arr, filters.sort);
  },
});

const selectedForm = computed(() => props.lockedForm || filterState.value.form);
const canShowEmptyState = computed(() => !hasMore.value);

const filtersConfig = computed(() => [
  sortFilter,
  showroomAvailabilityFilter,
  ...(props.lockedForm || !formFilter ? [] : [formFilter]),
  ...filtersForForm(selectedForm.value),
]);

watch(
  () => ({
    hasMore: hasMore.value,
    loading: loading.value,
    loadingMore: loadingMore.value,
    visibleCount: processed.value.length,
  }),
  ({ hasMore, loading, loadingMore, visibleCount }) => {
    if (
      !shouldLoadMoreForEmptyResult({
        hasMore,
        loading,
        loadingMore,
        visibleCount,
      })
    ) {
      return;
    }

    loadMore();
  }
);
</script>

<template>
  <Catalog
    :title="props.title"
    :products="loading ? [] : processed"
    :loading="loading"
    title-margin="4rem auto 2rem"
  >
    <template #search>
      <div class="catalog-controls" :key="controlsKey">
        <div class="search-wrap">
          <Search :key="searchKey" v-model="searchQuery" :debounce="500" />
        </div>
        <div class="filters-row">
          <Filter
            :key="filterKey"
            v-model="filterState"
            :filters="filtersConfig"
          />
          <Button type="button" @click="resetFilters" class="btn-reset">
            Сбросить фильтры
          </Button>
        </div>
      </div>
    </template>

    <template #loading>
      <SkeletonCard v-for="n in 6" :key="n" />
    </template>

    <template #after>
      <SeoTextBlock
        v-if="props.seoTitle && props.seoParagraphs.length"
        :title="props.seoTitle"
        :paragraphs="props.seoParagraphs"
      />
    </template>
  </Catalog>

  <div ref="bottomEl" style="height: 1px"></div>

  <p v-if="!loading && loadingMore" class="no-results">Загружаю ещё…</p>
  <p
    v-else-if="!loading && !hasMore && processed.length"
    class="no-results"
  >
    Больше товаров нет
  </p>

  <p
    v-if="!loading && showNoResults && canShowEmptyState"
    class="no-results"
  >
    Товары с выбранными фильтрами отсутствуют!
  </p>
  <p
    v-else-if="!loading && !processed.length && canShowEmptyState"
    class="no-results"
  >
    Ничего не найдено<span v-if="searchQuery"> «{{ searchQuery }}»</span>.
  </p>
</template>

<style scoped lang="sass">
@use "../assets/css/main.sass" as *
@use "../assets/css/catalog-page.sass" as *

@media (max-width: 1200px)
  .filters-row
    grid-template-columns: 1fr
    justify-items: center

  .btn-reset
    grid-column: 1 / -1
    justify-self: center
    padding-top: 0.65rem
    padding-bottom: 0.65rem
</style>
