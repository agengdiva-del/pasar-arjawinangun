import React from "react";
import ReactDOM from "react-dom";
import "./index.css";
import App from "./App";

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
