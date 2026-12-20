import { createReducer } from "@reduxjs/toolkit";
import {
  loginAuthRequest,
  loginAuthSuccess,
  loginAuthError,
  logoutUser,
  registerAuthRequest,
  registerAuthSuccess,
  registerAuthError,
  clearAuthError,
  updateAuthShop,
  getUserProfileSuccess,
} from "../actions/actions";
import { AuthState } from "../@types";
import {
  clearFromLocalStorage,
  getFromLocalStorage,
  saveToLocalStorage,
} from "../../utils/api-helper";

const initialState: AuthState = {
  isLoading: false,
  errors: {
    results: null,
  },
  auth:
    getFromLocalStorage("user") === undefined
      ? null
      : getFromLocalStorage("user"),
};

const reducer = createReducer(initialState, (builder) => {
  return builder
    .addCase(loginAuthRequest, (state, _action) => {
      state.isLoading = true;
      state.errors.results = null;
      state.auth = null;
    })
    .addCase(loginAuthSuccess, (state, action) => {
      saveToLocalStorage("user", action.payload);
      state.isLoading = false;
      state.auth = action.payload;
    })
    .addCase(loginAuthError, (state, action) => {
      clearFromLocalStorage("user");
      state.isLoading = false;
      state.errors.results = action.payload;
    })
    .addCase(registerAuthRequest, (state, _action) => {
      state.isLoading = true;
      state.errors.results = null;
      state.auth = null;
    })
    .addCase(registerAuthSuccess, (state, action) => {
      saveToLocalStorage("user", action.payload);
      state.isLoading = false;
      state.auth = action.payload;
    })
    .addCase(registerAuthError, (state, action) => {
      clearFromLocalStorage("user");
      state.isLoading = false;
      state.errors.results = action.payload;
    })
    .addCase(logoutUser, (state, _action) => {
      clearFromLocalStorage("user");
      state.isLoading = false;
      state.auth = null;
    })
    .addCase(clearAuthError, (state, _action) => {
      state.errors.results = null;
    })
    .addCase(updateAuthShop, (state, action) => {
      if (state.auth && action.payload) {
        state.auth = {
          ...state.auth,
          role: action.payload.role || state.auth.role,
          roles: Array.isArray(action.payload.roles)
            ? action.payload.roles
            : state.auth.roles,
          hasShop: Boolean(action.payload.hasShop),
          shopId: action.payload.shopId || state.auth.shopId,
          shopName: action.payload.shopName || "",
          shopDescription: action.payload.shopDescription || "",
          shopCity: action.payload.shopCity || "",
          shopTier: action.payload.shopTier || "Reguler",
          shopType: action.payload.shopType || state.auth.shopType,
          shopCreatedAt: action.payload.shopCreatedAt,
        };
        saveToLocalStorage("user", state.auth);
      }
    })
    .addCase(getUserProfileSuccess, (state, action) => {
      if (state.auth && action.payload && state.auth._id === action.payload._id) {
        state.auth = {
          ...state.auth,
          name: action.payload.name || state.auth.name,
          role: action.payload.role || state.auth.role,
          roles: Array.isArray(action.payload.roles)
            ? action.payload.roles
            : state.auth.roles,
          hasShop: Boolean(action.payload.hasShop),
          shopId: action.payload.shopId || state.auth.shopId,
          shopName: action.payload.shopName || "",
          shopDescription: action.payload.shopDescription || "",
          shopCity: action.payload.shopCity || "",
          shopTier: action.payload.shopTier || "Reguler",
          shopType: action.payload.shopType || state.auth.shopType,
          shopCreatedAt: action.payload.shopCreatedAt,
          phone: action.payload.phone || state.auth.phone,
          isVerified: action.payload.isVerified ?? state.auth.isVerified,
          verificationMethod:
            action.payload.verificationMethod || state.auth.verificationMethod,
        };
        saveToLocalStorage("user", state.auth);
      }
    })
    .addDefaultCase((state, _action) => {
      state.isLoading = false;
    });
});

export { initialState as AuthInitialState, reducer as AuthStateReducer };
