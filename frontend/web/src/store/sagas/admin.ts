import { Action } from "@reduxjs/toolkit";
import { all, call, fork, put, takeLatest } from "redux-saga/effects";

import * as API from "../../services/api";

import { getCustomError } from "../../utils/api-helper";

import {
  getUserListRequest,
  getUserListSuccess,
  getUserListError,
  updatePrivilegeRequest,
  updatePrivilegeSuccess,
  updatePrivilegeError,
  userDeleteRequest,
  userDeleteSuccess,
  userDeleteError,
  createProductRequest,
  createProductSuccess,
  createProductError,
  updateProductRequest,
  updateProductSuccess,
  updateProductError,
  productDeleteRequest,
  productDeleteSuccess,
  productDeleteError,
  getOrderListRequest,
  getOrderListSuccess,
  getOrderListError,
  updateOrderRequest,
  updateOrderSuccess,
  updateOrderError,
} from "../actions/actions";

const getUsers = function* (action: Action): Generator<any, void, any> {
  try {
    if (getUserListRequest.match(action)) {
      const res = yield call(API.getUsers, action.payload);
      const data = res?.data;
      if (res?.status !== 200 || !Array.isArray(data)) {
        yield put(
          getUserListError(
            getCustomError(data?.error || "Gagal memuat daftar pengguna.")
          )
        );
      } else {
        yield put(getUserListSuccess(data));
      }
    }
  } catch (error: any) {
    yield put(getUserListError(getCustomError(error)));
  }
};

const updateUserPrivilege = function* (action: Action): Generator<any, void, any> {
  try {
    if (updatePrivilegeRequest.match(action)) {
      const res = yield call(API.updateUserPrivilege, action.payload);
      const data = res?.data;
      if (res?.status !== 200 || !data || typeof data !== "object") {
        yield put(
          updatePrivilegeError(
            getCustomError(data?.error || "Gagal memperbarui hak akses.")
          )
        );
      } else {
        yield put(updatePrivilegeSuccess(data));
      }
    }
  } catch (error: any) {
    yield put(updatePrivilegeError(getCustomError(error)));
  }
};

const deleteUser = function* (action: Action): Generator<any, void, any> {
  try {
    if (userDeleteRequest.match(action)) {
      const res = yield call(API.deleteUser, action.payload);
      const data = res?.data;
      if (res?.status !== 200 || !data || typeof data !== "object") {
        yield put(
          userDeleteError(
            getCustomError(data?.error || "Gagal menghapus pengguna.")
          )
        );
      } else {
        yield put(userDeleteSuccess(data));
      }
    }
  } catch (error: any) {
    yield put(userDeleteError(getCustomError(error)));
  }
};

const createProduct = function* (action: Action): Generator<any, void, any> {
  try {
    if (createProductRequest.match(action)) {
      const res = yield call(API.createProduct, action.payload);
      const data = res?.data;
      if (res?.status !== 201 || !data || typeof data !== "object") {
        yield put(
          createProductError(
            getCustomError(data?.error || "Gagal menambahkan produk.")
          )
        );
      } else {
        yield put(createProductSuccess(data));
      }
    }
  } catch (error: any) {
    yield put(createProductError(getCustomError(error)));
  }
};

const updateProduct = function* (action: Action): Generator<any, void, any> {
  try {
    if (updateProductRequest.match(action)) {
      const res = yield call(API.updateProduct, action.payload);
      const data = res?.data;
      if (res?.status !== 200 || !data || typeof data !== "object") {
        yield put(
          updateProductError(
            getCustomError(data?.error || "Gagal memperbarui produk.")
          )
        );
      } else {
        yield put(updateProductSuccess(data));
      }
    }
  } catch (error: any) {
    yield put(updateProductError(getCustomError(error)));
  }
};

const deleteProduct = function* (action: Action): Generator<any, void, any> {
  try {
    if (productDeleteRequest.match(action)) {
      const res = yield call(API.deleteProduct, action.payload);
      const data = res?.data;
      if (res?.status !== 200 || !data || typeof data !== "object") {
        yield put(
          productDeleteError(
            getCustomError(data?.error || "Gagal menghapus produk.")
          )
        );
      } else {
        yield put(productDeleteSuccess(data));
      }
    }
  } catch (error: any) {
    yield put(productDeleteError(getCustomError(error)));
  }
};

const getOrders = function* (action: Action): Generator<any, void, any> {
  try {
    if (getOrderListRequest.match(action)) {
      const res = yield call(API.getOrders, action.payload);
      const data = res?.data;
      if (res?.status !== 200 || !Array.isArray(data)) {
        yield put(
          getOrderListError(
            getCustomError(data?.error || "Gagal memuat daftar pesanan.")
          )
        );
      } else {
        yield put(getOrderListSuccess(data));
      }
    }
  } catch (error: any) {
    yield put(getOrderListError(getCustomError(error)));
  }
};

const updateOrder = function* (action: Action): Generator<any, void, any> {
  try {
    if (updateOrderRequest.match(action)) {
      const res = yield call(API.updateOrder, action.payload);
      const data = res?.data;
      if (res?.status !== 200 || !data || typeof data !== "object") {
        yield put(
          updateOrderError(
            getCustomError(data?.error || "Gagal memperbarui pesanan.")
          )
        );
      } else {
        yield put(updateOrderSuccess(data));
      }
    }
  } catch (error: any) {
    yield put(updateOrderError(getCustomError(error)));
  }
};

const watchUsersRequest = function* () {
  yield takeLatest(getUserListRequest.type, getUsers);
};

const watchCreateProductRequest = function* () {
  yield takeLatest(createProductRequest.type, createProduct);
};

const watchUpdateUserRequest = function* () {
  yield takeLatest(updatePrivilegeRequest.type, updateUserPrivilege);
};

const watchUpdateProductRequest = function* () {
  yield takeLatest(updateProductRequest.type, updateProduct);
};

const watchDeleteUserRequest = function* () {
  yield takeLatest(userDeleteRequest.type, deleteUser);
};

const watchDeleteProductRequest = function* () {
  yield takeLatest(productDeleteRequest.type, deleteProduct);
};

const watchOrdersRequest = function* () {
  yield takeLatest(getOrderListRequest.type, getOrders);
};

const watchUpdateOrderRequest = function* () {
  yield takeLatest(updateOrderRequest.type, updateOrder);
};

export default function* adminSaga() {
  yield all([
    fork(watchUsersRequest),
    fork(watchCreateProductRequest),
    fork(watchUpdateUserRequest),
    fork(watchUpdateProductRequest),
    fork(watchDeleteUserRequest),
    fork(watchDeleteProductRequest),
    fork(watchOrdersRequest),
    fork(watchUpdateOrderRequest),
  ]);
}
