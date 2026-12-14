import { Action } from "@reduxjs/toolkit";
import { all, call, fork, put, takeLatest } from "redux-saga/effects";

import * as API from "../../services/api";

import { getCustomError } from "../../utils/api-helper";

import {
  getProductListRequest,
  getProductListSuccess,
  getProductListError,
  searchProductRequest,
  searchProductSuccess,
  searchProductError,
} from "../actions/actions";

const getProductList = function* (action: Action): Generator<any, void, any> {
  try {
    if (getProductListRequest.match(action)) {
      const res = yield call(API.fetchProductList, action.payload);
      const data = res?.data;
      if (res?.status !== 200 || !Array.isArray(data)) {
        yield put(
          getProductListError(
            getCustomError(
              data?.error ||
                data?.message ||
                "Data produk belum tersedia, silakan muat ulang."
            )
          )
        );
      } else {
        yield put(getProductListSuccess(data));
      }
    }
  } catch (error: any) {
    yield put(getProductListError(getCustomError(error)));
  }
};

const searchProduct = function* (action: Action): Generator<any, void, any> {
  try {
    if (searchProductRequest.match(action)) {
      const res = yield call(API.searchProduct, action.payload);
      const data = res?.data;
      if (res?.status !== 200 || !Array.isArray(data)) {
        yield put(
          searchProductError(
            getCustomError(
              data?.error ||
                data?.message ||
                "Data pencarian produk tidak valid."
            )
          )
        );
      } else {
        yield put(searchProductSuccess(data));
      }
    }
  } catch (error: any) {
    yield put(searchProductError(getCustomError(error)));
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
