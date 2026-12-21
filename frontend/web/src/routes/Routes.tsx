import { FC } from "react";
import { Route, Switch } from "react-router-dom";

// Auth
import { LogIn } from "../containers/auth/LogIn";
import { Register } from "../containers/auth/Register";
import { Profile } from "../containers/auth/Profile";

// Admin
import { Admin } from "../containers/admin/Admin";

// Seller
import { SellerCenter } from "../containers/seller/SellerCenter";
import { ShopPage } from "../containers/seller/ShopPage";

// Cart
import { Cart } from "../containers/cart/Cart";
import { Checkout } from "../containers/cart/Checkout";
import { OrderDetails } from "../containers/cart/OrderDetails";

// Product
import { Search } from "../containers/product/Search";
import { Product } from "../containers/product/Product";

// Ecosystem
import { EcosystemHub } from "../containers/ecosystem/EcosystemHub";
import { MessagesNotifications } from "../containers/ecosystem/MessagesNotifications";
import { CourierDashboard } from "../containers/ecosystem/CourierDashboard";
import { ProviderDashboard } from "../containers/ecosystem/ProviderDashboard";
import { KotakSaran } from "../containers/ecosystem/KotakSaran";

// Play Store Legal & Policy
import {
  AccountDeletion,
  PrivacyPolicy,
  TermsOfService,
} from "../containers/legal/PlayStorePages";

// Custom Component
import { Landing } from "../components/Landing";
import { NotFound } from "../components/404NotFound";

export const Routes: FC = () => {
  return (
    <Switch>
      <Route exact path="/" component={Landing} />
      <Route exact path="/login" component={LogIn} />
      <Route exact path="/register" component={Register} />
      <Route exact path="/profile" component={Profile} />
      <Route exact path="/jelajah" component={EcosystemHub} />
      <Route exact path="/pesan" component={MessagesNotifications} />
      <Route exact path="/kurir" component={CourierDashboard} />
      <Route exact path="/jasa-saya" component={ProviderDashboard} />
      <Route exact path="/kotak-saran" component={KotakSaran} />
      <Route exact path="/privasi" component={PrivacyPolicy} />
      <Route exact path="/syarat-ketentuan" component={TermsOfService} />
      <Route exact path="/hapus-akun" component={AccountDeletion} />
      <Route exact path="/toko-saya" component={SellerCenter} />
      <Route path="/toko/:id" component={ShopPage} />
      <Route path="/search/:keyword?" component={Search} />
      <Route path="/product/:id" component={Product} />
      <Route path="/cart" component={Cart} />
      <Route path="/checkout" component={Checkout} />
      <Route path="/orders/:id" component={OrderDetails} />
      <Route path="/adminpanel" component={Admin} />
      <Route path="*" component={NotFound} />
    </Switch>
  );
};
