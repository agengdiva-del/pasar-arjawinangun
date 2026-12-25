import { Action } from "@reduxjs/toolkit";
import { all, call, fork, put, takeLatest } from "redux-saga/effects";

import {
  fetchFirebaseProducts,
  searchFirebaseProducts,
} from "../../services/firebaseService";

import {
  getProductListRequest,
  getProductListSuccess,
  searchProductRequest,
  searchProductSuccess,
} from "../actions/actions";

const getProductList = function* (action: Action): Generator<any, void, any> {
  if (!getProductListRequest.match(action)) return;
  try {
    const products = yield call(fetchFirebaseProducts, 100);
    yield put(getProductListSuccess(Array.isArray(products) ? products : []));
  } catch {
    // Clean empty state without backend error toast
    yield put(getProductListSuccess([]));
  }
};

const searchProduct = function* (action: Action): Generator<any, void, any> {
  if (!searchProductRequest.match(action)) return;
  try {
    const keyword = String(action.payload?.keyword || "");
    const products = yield call(searchFirebaseProducts, keyword, 100);
    yield put(searchProductSuccess(Array.isArray(products) ? products : []));
  } catch {
    // Clean empty state without backend error toast
    yield put(searchProductSuccess([]));
  }
};

const watchProductListRequest = function* () {
  yield takeLatest(getProductListRequest.type, getProductList);
};

const watchSearchProductRequest = function* () {
  yield takeLatest(searchProductRequest.type, searchProduct);
};

export default function* productListSaga() {
  yield all([fork(watchProductListRequest), fork(watchSearchProductRequest)]);
}
