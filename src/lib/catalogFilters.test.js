import test from "node:test";
import assert from "node:assert/strict";

import {
  applySingleValueFilters,
  normalizeFloorText,
  shouldLoadMoreForEmptyResult,
} from "./catalogFilters.js";

const products = [
  { id: "1", name: "Дуб натуральный", form: "ламинат" },
  { id: "2", name: "Carrara White", form: "керамогранит" },
  { id: "3", name: "Loft Grey", form: "керамический гранит" },
  { id: "4", name: "Oak Natural", form: "кварц-винил" },
];

const filterByForm = (items, form) =>
  applySingleValueFilters(items, { form }, ["form"], normalizeFloorText);

test("нормализует варианты названия керамогранита одинаково", () => {
  assert.equal(normalizeFloorText("керамогранит"), "керамогранит");
  assert.equal(normalizeFloorText("Керамический гранит"), "керамогранит");
  assert.equal(normalizeFloorText("Керамо-гранит"), "керамогранит");
});

test("находит керамогранит при первом выборе фильтра", () => {
  const result = filterByForm(products, "керамогранит");

  assert.deepEqual(
    result.map((product) => product.id),
    ["2", "3"]
  );
});

test("повторный выбор керамогранита возвращает тот же результат", () => {
  const firstResult = filterByForm(products, "керамогранит");
  const secondResult = filterByForm(products, "керамогранит");

  assert.deepEqual(secondResult, firstResult);
});

test("переключение с другого вида на керамогранит работает сразу", () => {
  const laminateResult = filterByForm(products, "ламинат");
  const porcelainResult = filterByForm(products, "керамогранит");

  assert.deepEqual(
    laminateResult.map((product) => product.id),
    ["1"]
  );
  assert.deepEqual(
    porcelainResult.map((product) => product.id),
    ["2", "3"]
  );
});

test("пустой фильтр показывает все товары", () => {
  const result = filterByForm(products, "");

  assert.deepEqual(result, products);
});

test("фильтрация не изменяет исходный массив и товары", () => {
  const snapshot = structuredClone(products);

  filterByForm(products, "керамогранит");

  assert.deepEqual(products, snapshot);
});

test("запрашивает следующую порцию, когда совпадений пока нет", () => {
  assert.equal(
    shouldLoadMoreForEmptyResult({
      hasMore: true,
      loading: false,
      loadingMore: false,
      visibleCount: 0,
    }),
    true
  );
});

test("не запрашивает следующую порцию, когда совпадение уже найдено", () => {
  assert.equal(
    shouldLoadMoreForEmptyResult({
      hasMore: true,
      loading: false,
      loadingMore: false,
      visibleCount: 1,
    }),
    false
  );
});

test("не запускает параллельную догрузку", () => {
  assert.equal(
    shouldLoadMoreForEmptyResult({
      hasMore: true,
      loading: false,
      loadingMore: true,
      visibleCount: 0,
    }),
    false
  );
});

test("останавливает догрузку после достижения конца каталога", () => {
  assert.equal(
    shouldLoadMoreForEmptyResult({
      hasMore: false,
      loading: false,
      loadingMore: false,
      visibleCount: 0,
    }),
    false
  );
});
