import React from "react";
import ReactDOM from "react-dom";
import "./index.css";
import App from "./App";

import { Provider } from "react-redux";
import { ApplicationState, configureAppStore } from "./store/store";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { FirebaseProvider } from "./components/FirebaseProvider";
import {
  ProductListInitialState,
  ProductDetailsInitialState,
  AuthInitialState,
  UserProfileInitialState,
  CartInitialState,
  OrderInitialState,
  AdminInitialState,
} from "./store/reducers/reducer";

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
    <ErrorBoundary>
      <Provider store={store}>
        <FirebaseProvider>
          <App />
        </FirebaseProvider>
      </Provider>
    </ErrorBoundary>
  </React.StrictMode>,
  document.getElementById("root")
);

if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  });
}
