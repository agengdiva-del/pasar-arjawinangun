import { Action } from "@reduxjs/toolkit";
import { all, call, fork, put, takeLatest } from "redux-saga/effects";

import * as API from "../../services/api";
import { shouldSkipBackendCalls } from "../../config/app";
import {
  createFirebaseCodOrder,
  fetchFirebaseOrderById,
  fetchMyFirebaseOrders,
} from "../../services/firebaseService";
import {
  getCustomError,
  isBackendUnavailableError,
} from "../../utils/api-helper";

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
  if (!createOrderRequest.match(action)) return;
  const payload = action.payload || {};
  const fallbackToFirestore = async () =>
    createFirebaseCodOrder({
      id: payload.idempotencyKey || `ord-${Date.now()}`,
      itemsPrice: Number(payload.itemsPrice || 0),
      shippingPrice: Number(payload.shippingPrice || 0),
      discountAmount: Number(payload.discountAmount || 0),
      pointsUsed: Number(payload.pointsToUse || 0),
      pointsDiscount: Number(payload.pointsToUse || 0) * 100,
      totalPrice: Number(payload.totalPrice || 0),
      totalItems: Math.max(1, Number(payload.totalItems || 1)),
      shippingCity: payload.shippingAddress?.city || "Arjawinangun",
      shippingAddressText: [
        payload.shippingAddress?.address,
        payload.shippingAddress?.city,
        payload.shippingAddress?.state,
        payload.shippingAddress?.pincode,
      ]
        .filter(Boolean)
        .join(", "),
      deliveryMethod: payload.deliveryMethod === "pickup" ? "pickup" : "delivery",
      buyerPhone: payload.buyerPhone || "",
    });

  if (shouldSkipBackendCalls()) {
    try {
      const created = yield call(fallbackToFirestore);
      yield put(createOrderSuccess(created));
    } catch (fbErr: any) {
      yield put(createOrderError(getCustomError(fbErr)));
    }
    return;
  }

  try {
    const res = yield call(API.createOrder, payload);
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
  } catch (error: any) {
    if (isBackendUnavailableError(error)) {
      try {
        const created = yield call(fallbackToFirestore);
        yield put(createOrderSuccess(created));
        return;
      } catch {
        // fall through to original error
      }
    }
    yield put(createOrderError(getCustomError(error)));
  }
};

const getOrder = function* (action: Action): Generator<any, void, any> {
  if (!orderRequest.match(action)) return;
  const orderId = String(action.payload || "");

  if (shouldSkipBackendCalls()) {
    try {
      const data = yield call(fetchFirebaseOrderById, orderId);
      if (data && data._id) {
        yield put(orderSuccess(data));
      } else {
        yield put(
          orderError({
            message: "Pesanan tidak ditemukan di Firestore.",
            isBackendUnavailable: true,
          })
        );
      }
    } catch (fbErr: any) {
      yield put(orderError(getCustomError(fbErr)));
    }
    return;
  }

  try {
    const res = yield call(API.getOrder, orderId);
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
  } catch (error: any) {
    const fbOrder = yield call(fetchFirebaseOrderById, orderId);
    if (fbOrder && fbOrder._id) {
      yield put(orderSuccess(fbOrder));
      return;
    }
    yield put(orderError(getCustomError(error)));
  }
};

const orderList = function* (action: Action): Generator<any, void, any> {
  if (!ordersListRequest.match(action)) return;

  if (shouldSkipBackendCalls()) {
    try {
      const list = yield call(fetchMyFirebaseOrders);
      yield put(ordersListSuccess(Array.isArray(list) ? list : []));
    } catch {
      yield put(ordersListSuccess([]));
    }
    return;
  }

  try {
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
  } catch (error: any) {
    if (isBackendUnavailableError(error)) {
      const list = yield call(fetchMyFirebaseOrders);
      yield put(ordersListSuccess(Array.isArray(list) ? list : []));
      return;
    }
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
