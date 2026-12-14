import { Action } from "@reduxjs/toolkit";
import { all, call, fork, put, takeLatest } from "redux-saga/effects";

import * as API from "../../services/api";

import { getCustomError } from "../../utils/api-helper";

import {
  createOrderRequest,
  createOrderSuccess,
  createOrderError,
  orderRequest,
  orderSuccess,
  orderError,
  ordersListRequest,
  ordersListSuccess,
  ordersListError,
} from "../actions/actions";

const createOrder = function* (action: Action): Generator<any, void, any> {
  try {
    if (createOrderRequest.match(action)) {
      const res = yield call(API.createOrder, action.payload);
      const data = res?.data;
      if (
        res?.status !== 201 ||
        !data ||
        typeof data !== "object" ||
        !("_id" in data)
      ) {
        yield put(
          createOrderError(
            getCustomError(data?.error || "Gagal membuat pesanan.")
          )
        );
      } else {
        yield put(createOrderSuccess(data));
      }
    }
  } catch (error: any) {
    yield put(createOrderError(getCustomError(error)));
  }
};

const getOrder = function* (action: Action): Generator<any, void, any> {
  try {
    if (orderRequest.match(action)) {
      const res = yield call(API.getOrder, action.payload);
      const data = res?.data;
      if (
        res?.status !== 200 ||
        !data ||
        typeof data !== "object" ||
        !("_id" in data)
      ) {
        yield put(
          orderError(getCustomError(data?.error || "Pesanan tidak ditemukan."))
        );
      } else {
        yield put(orderSuccess(data));
      }
    }
  } catch (error: any) {
    yield put(orderError(getCustomError(error)));
  }
};

const orderList = function* (action: Action): Generator<any, void, any> {
  try {
    if (ordersListRequest.match(action)) {
      const res = yield call(API.getOrderList, action.payload);
      const data = res?.data;
      if (res?.status !== 200 || !Array.isArray(data)) {
        yield put(
          ordersListError(
            getCustomError(data?.error || "Gagal memuat riwayat pesanan.")
          )
        );
      } else {
        yield put(ordersListSuccess(data));
      }
    }
  } catch (error: any) {
    yield put(ordersListError(getCustomError(error)));
  }
};

const watchCreateOrderRequest = function* () {
  yield takeLatest(createOrderRequest.type, createOrder);
};

const watchOrderRequest = function* () {
  yield takeLatest(orderRequest.type, getOrder);
};

const watchOrderListRequest = function* () {
  yield takeLatest(ordersListRequest.type, orderList);
};

export default function* orderSaga() {
  yield all([
    fork(watchCreateOrderRequest),
    fork(watchOrderListRequest),
    fork(watchOrderRequest),
  ]);
}
