import { BrowserRouter } from "react-router-dom";
import { Layout } from "antd";

import "./App.css";

import { Header } from "./containers/auth/Header";
import { Footer } from "./components/Footer";
import { BottomNav } from "./components/BottomNav";
import { OfflineBanner } from "./components/OfflineBanner";
import { SplashScreen } from "./components/SplashScreen";
import { Routes } from "./routes/Routes";

const App = () => {
  return (
    <BrowserRouter>
      <SplashScreen />
      <Layout className="bg">
        <Layout.Header className="hdr">
          <Header />
        </Layout.Header>
        <Layout.Content className="cnt">
          <Routes />
        </Layout.Content>
        <Layout.Footer className="ftr">
          <Footer />
        </Layout.Footer>
        <BottomNav />
        <OfflineBanner />
      </Layout>
    </BrowserRouter>
  );
};

export default App;
