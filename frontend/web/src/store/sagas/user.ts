import { Action } from "@reduxjs/toolkit";
import { all, call, fork, put, takeLatest } from "redux-saga/effects";

import * as API from "../../services/api";

import { getCustomError, isBackendUnavailableError } from "../../utils/api-helper";
import { shouldSkipBackendCalls } from "../../config/app";

import {
  getUserProfileRequest,
  getUserProfileSuccess,
  getUserProfileError,
  updateUserProfileRequest,
  updateUserProfileSuccess,
  updateUserProfileError,
} from "../actions/actions";

const getUserProfile = function* (action: Action): Generator<any, void, any> {
  try {
    if (getUserProfileRequest.match(action)) {
      if (shouldSkipBackendCalls()) {
        yield put(getUserProfileError(getCustomError("Mode Firebase langsung aktif.")));
        return;
      }
      const res = yield call(API.fetchUserProfile, action.payload);
      const data = res?.data;
      if (
        res?.status !== 200 ||
        !data ||
        typeof data !== "object" ||
        !("email" in data)
      ) {
        yield put(
          getUserProfileError(
            getCustomError(data?.error || "Gagal memuat profil akun.")
          )
        );
      } else {
        yield put(getUserProfileSuccess(data));
      }
    }
  } catch (error: any) {
    if (isBackendUnavailableError(error)) {
      yield put(
        getUserProfileError({
          ...getCustomError(error),
          isBackendUnavailable: true,
        })
      );
      return;
    }
    yield put(getUserProfileError(getCustomError(error)));
  }
};

const updateUserProfile = function* (action: Action): Generator<any, void, any> {
  try {
    if (updateUserProfileRequest.match(action)) {
      const res = yield call(API.updateUserProfile, action.payload);
      const data = res?.data;
      if (
        res?.status !== 200 ||
        !data ||
        typeof data !== "object" ||
        !("email" in data)
      ) {
        yield put(
          updateUserProfileError(
            getCustomError(data?.error || "Gagal memperbarui profil akun.")
          )
        );
      } else {
        yield put(updateUserProfileSuccess(data));
      }
    }
  } catch (error: any) {
    yield put(updateUserProfileError(getCustomError(error)));
  }
};

const watchUserProfileRequest = function* () {
  yield takeLatest(getUserProfileRequest.type, getUserProfile);
};

const watchUpdateUserProfileRequest = function* () {
  yield takeLatest(updateUserProfileRequest.type, updateUserProfile);
};

export default function* userSaga() {
  yield all([
    fork(watchUserProfileRequest),
    fork(watchUpdateUserProfileRequest),
  ]);
}
