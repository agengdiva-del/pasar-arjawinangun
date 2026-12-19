import { Action } from "@reduxjs/toolkit";
import { all, call, fork, put, takeLatest } from "redux-saga/effects";

import * as API from "../../services/api";

import { getCustomError } from "../../utils/api-helper";

import {
  loginAuthRequest,
  loginAuthSuccess,
  loginAuthError,
  registerAuthRequest,
  registerAuthSuccess,
  registerAuthError,
  clearUserProfile,
  getUserProfileRequest,
} from "../actions/actions";

const loginAuth = function* (action: Action): Generator<any, void, any> {
  try {
    if (loginAuthRequest.match(action)) {
      const res = yield call(API.loginUser, action.payload);
      const data = res?.data;
      if (
        res?.status !== 200 ||
        !data ||
        typeof data !== "object" ||
        !("token" in data)
      ) {
        yield put(
          loginAuthError(
            getCustomError(data?.message || data?.error || "Gagal masuk ke akun Anda.")
          )
        );
      } else {
        yield put(clearUserProfile());
        yield put(loginAuthSuccess(data));
        yield put(getUserProfileRequest());
      }
    }
  } catch (error: any) {
    yield put(loginAuthError(getCustomError(error)));
  }
};

const registerAuth = function* (action: Action): Generator<any, void, any> {
  try {
    if (registerAuthRequest.match(action)) {
      const res = yield call(API.registerUser, action.payload);
      const data = res?.data;
      if (
        res?.status !== 201 ||
        !data ||
        typeof data !== "object" ||
        !("token" in data)
      ) {
        yield put(
          registerAuthError(
            getCustomError(
              data?.message || data?.error || "Gagal mendaftarkan akun baru."
            )
          )
        );
      } else {
        yield put(clearUserProfile());
        yield put(registerAuthSuccess(data));
        yield put(getUserProfileRequest());
      }
    }
  } catch (error: any) {
    yield put(registerAuthError(getCustomError(error)));
  }
};

const watchLoginRequest = function* () {
  yield takeLatest(loginAuthRequest.type, loginAuth);
};

const watchRegisterRequest = function* () {
  yield takeLatest(registerAuthRequest.type, registerAuth);
};

export default function* authSaga() {
  yield all([fork(watchLoginRequest), fork(watchRegisterRequest)]);
}
