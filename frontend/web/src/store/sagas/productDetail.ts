import { Action } from "@reduxjs/toolkit";
import { all, call, fork, put, takeLatest } from "redux-saga/effects";

import * as API from "../../services/api";

import { getCustomError } from "../../utils/api-helper";

import {
  getProductRequest,
  getProductSuccess,
  getProductError,
  createProductReviewRequest,
  createProductReviewSuccess,
  createProductReviewError,
} from "../actions/actions";

const getProductDetails = function* (action: Action): Generator<any, void, any> {
  try {
    if (getProductRequest.match(action)) {
      const res = yield call(API.fetchProductDetails, action.payload);
      const data = res?.data;
      if (
        res?.status !== 200 ||
        !data ||
        typeof data !== "object" ||
        !("_id" in data)
      ) {
        yield put(
          getProductError(
            getCustomError(data?.error || "Detail produk tidak ditemukan.")
          )
        );
      } else {
        yield put(getProductSuccess(data));
      }
    }
  } catch (error: any) {
    yield put(getProductError(getCustomError(error)));
  }
};

const createProductReview = function* (action: Action): Generator<any, void, any> {
  try {
    if (createProductReviewRequest.match(action)) {
      const res = yield call(API.createReview, action.payload);
      const data = res?.data;
      if (res?.status !== 201 || !data || typeof data !== "object") {
        yield put(
          createProductReviewError(
            getCustomError(data?.error || "Gagal mengirim ulasan produk.")
          )
        );
      } else {
        yield put(createProductReviewSuccess(data));
      }
    }
  } catch (error: any) {
    yield put(createProductReviewError(getCustomError(error)));
  }
};

const watchProductDetailsRequest = function* () {
  yield takeLatest(getProductRequest.type, getProductDetails);
};

const watchProductReviewRequest = function* () {
  yield takeLatest(createProductReviewRequest.type, createProductReview);
};

export default function* productDetailsSaga() {
  yield all([
    fork(watchProductDetailsRequest),
    fork(watchProductReviewRequest),
  ]);
}
