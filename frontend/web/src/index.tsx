import React from "react";
import ReactDOM from "react-dom";
import "./index.css";
import App from "./App";
import reportWebVitals from "./reportWebVitals";

import { Provider } from "react-redux";
import { ApplicationState, configureAppStore } from "./store/store";
import {
  ProductListInitialState,
  ProductDetailsInitialState,
  AuthInitialState,
  UserProfileInitialState,
  CartInitialState,
  OrderInitialState,
  AdminInitialState,
} from "./store/reducers/reducer";

const originalOnError = window.onerror;
window.onerror = (event, source, lineno, colno, error) => {
  const isExtensionSource =
    typeof source === "string" && source.startsWith("chrome-extension://");
  const isExtensionOnlyStack =
    typeof error?.stack === "string" &&
    error.stack.includes("chrome-extension://") &&
    !error.stack.includes(window.location.origin);

  if (isExtensionSource || isExtensionOnlyStack) {
    return true;
  }
  if (typeof originalOnError === "function") {
    return originalOnError.call(window, event, source, lineno, colno, error);
  }
  return false;
};

const initialState: ApplicationState = {
  productList: ProductListInitialState,
  productDetails: ProductDetailsInitialState,
  authState: AuthInitialState,
  userProfile: UserProfileInitialState,
  cart: CartInitialState,
  orders: OrderInitialState,
  admin: AdminInitialState,
};
const store = configureAppStore(initialState);

ReactDOM.render(
  <React.StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </React.StrictMode>,
  document.getElementById("root")
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
