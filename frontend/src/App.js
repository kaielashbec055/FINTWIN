import { BrowserRouter, Routes, Route } from "react-router-dom";
import Signup from './components/Signup';
import Signin from './components/Signin';
import OAuthCallback from './components/OAuthCallback';
import FinancialProfile from './components/Profile'; 
import LanguageSelection from './components/LanguageSelection';
import BankDetails from "./components/BankDetails";
import Homepage from "./components/Homepage";
import LandingPage from "./pages/LandingPage";  
import 'leaflet-geosearch/dist/geosearch.css';
import { LanguageProvider } from "./context/LanguageContext";
import { ThemeProvider } from "./context/ThemeContext";

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/signin" element={<Signin />} />
            <Route path="/oauth-callback" element={<OAuthCallback />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/profile" element={<FinancialProfile />} /> 
            <Route path="/language-selection" element={<LanguageSelection />} />
            <Route path="/homepage" element={<Homepage />} />
            <Route path="/bank/:bankName" element={<BankDetails />} />
          </Routes>
        </BrowserRouter>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
