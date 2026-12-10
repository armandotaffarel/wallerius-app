import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import AppLayout from './components/layout/AppLayout';
import HomeRoute from './pages/HomeRoute';
import MasterOnlyRoute from './components/layout/MasterOnlyRoute';
import RouteGuard from './components/layout/RouteGuard';
import Dashboard from './pages/Dashboard';
import Clients from './pages/Clients';
import Policies from './pages/Policies';
import Quotes from './pages/Quotes';
import Renewals from './pages/Renewals';
import RenovationList from './pages/RenovationList';
import RenovationDetail from './pages/RenovationDetail';
import Commissions from './pages/Commissions';
import Resellers from './pages/Resellers';
import Salespeople from './pages/Salespeople';
import Users from './pages/Users';
import RuralInsurance from './pages/RuralInsurance';
import VendedoresPerformanceJunior from './pages/VendedoresPerformanceJunior';
import SalesCentral from './pages/SalesCentral';
import SalespersonProfile from './pages/SalespersonProfile';
import CrmOperacao from './pages/CrmOperacao';
import CrmDashboard from '@/pages/CrmDashboard';
import ClientProcesses from './pages/ClientProcesses';
import Goals from './pages/Goals';

import Trainings from './pages/Trainings';
import Tools from './pages/Tools';
import Reports from './pages/Reports';
import InsuranceLines from './pages/InsuranceLines';
import Insurers from './pages/Insurers';
import Documents from './pages/Documents';
import QuoteProcess from './pages/QuoteProcess';
import Closings from './pages/Closings';
import GestaoApolices from './pages/GestaoApolices';
import ApoliceDetail from './pages/ApoliceDetail';
import Cancelamentos from './pages/Cancelamentos';
import Vinculacoes from './pages/Vinculacoes';
import SystemValidator from './pages/SystemValidator';
import OAuthConsent from './pages/OAuthConsent';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin, checkAppState } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
    // Any other error (e.g. transient network/server failure): never fall through
    // to render the app with no user - show a retry screen instead.
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center gap-3 text-center px-4">
        <p className="text-sm text-muted-foreground">Não foi possível conectar. Verifique sua internet e tente novamente.</p>
        <button
          onClick={() => checkAppState()}
          className="text-sm font-medium text-primary underline underline-offset-4"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  // Render the main app
  return (
    <Routes>
      <Route element={<AppLayout />}>
      <Route element={<RouteGuard />}>
        <Route path="/" element={<HomeRoute />} />
        <Route path="/dashboard" element={<MasterOnlyRoute><Dashboard /></MasterOnlyRoute>} />
        <Route path="/clients" element={<Clients />} />
        <Route path="/policies" element={<Policies />} />
        <Route path="/quotes" element={<Quotes />} />
        <Route path="/renewals" element={<Renewals />} />
        <Route path="/renovacoes-empresariais" element={<RenovationList />} />
        <Route path="/renovacoes-empresariais/:id" element={<RenovationDetail />} />
        <Route path="/commissions" element={<Commissions />} />
        <Route path="/resellers" element={<Resellers />} />
        <Route path="/salespeople" element={<Salespeople />} />
        <Route path="/users" element={<Users />} />
        <Route path="/rural" element={<RuralInsurance />} />
        <Route path="/performance-junior" element={<VendedoresPerformanceJunior />} />
        <Route path="/central-vendedores" element={<SalesCentral />} />
        <Route path="/central-vendedores/vendedor/:email" element={<SalespersonProfile />} />
        <Route path="/revenda" element={<Navigate to="/" replace />} />
        <Route path="/crm" element={<CrmOperacao />} />
        <Route path="/crm/dashboard" element={<CrmDashboard />} />
        <Route path="/clientes" element={<ClientProcesses />} />
        <Route path="/clientes/:id" element={<ClientProcesses />} />
        <Route path="/goals" element={<Goals />} />
        <Route path="/metas-producao" element={<Navigate to="/goals" replace />} />
        <Route path="/trainings" element={<Trainings />} />
        <Route path="/tools" element={<Tools />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/tasks" element={<Navigate to="/crm" replace />} />
        <Route path="/insurance-lines" element={<InsuranceLines />} />
        <Route path="/insurers" element={<Insurers />} />
        <Route path="/documents" element={<Documents />} />
        <Route path="/quote-process" element={<QuoteProcess />} />
        <Route path="/closings" element={<Closings />} />
        <Route path="/gestao-apolices" element={<MasterOnlyRoute><GestaoApolices /></MasterOnlyRoute>} />
        <Route path="/gestao-apolices/:id" element={<MasterOnlyRoute><ApoliceDetail /></MasterOnlyRoute>} />
        <Route path="/cancelamentos" element={<Cancelamentos />} />
        <Route path="/vinculacoes" element={<Vinculacoes />} />
        <Route path="/system-validator" element={<SystemValidator />} />
        <Route path="/vendas-kanban" element={<Navigate to="/quotes" replace />} />
        <Route path="*" element={<PageNotFound />} />
      </Route>
      </Route>
    </Routes>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <Routes>
            <Route path="/oauth/consent" element={<OAuthConsent />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="*" element={<AuthenticatedApp />} />
          </Routes>
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App