import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ToastProvider } from './components/Toast';
import { Navbar } from './components/Navbar';
import { Home, Groups, Profile } from './pages/Home';
import { CreateGroup } from './pages/CreateGroup';
import { GroupDashboard } from './pages/GroupDashboard';
import { AddExpense } from './pages/AddExpense';
import { AddAdvance } from './pages/AddAdvance';
import { Receipt } from './pages/Receipt';
import { PersonalBills } from './pages/PersonalBills';
import { ExpenseTracker } from './pages/ExpenseTracker';
import { AuthProvider, SignIn, useAuth } from './auth';
import { Privacy, DeleteAccount } from './pages/AccountData';

function AuthenticatedApp() {
  const { session, loading } = useAuth();
  const path = window.location.pathname.replace(/\/$/, '');
  if (!session && path === '/privacy') return <Privacy />;
  if (loading) return <div className="min-h-screen bg-slate-50 grid place-items-center text-emerald-700 font-semibold">Loading your shared groups…</div>;
  if (!session && path === '/delete-account') return <DeleteAccount />;
  if (!session) return <SignIn />;
  return (
    <BrowserRouter>
      <ToastProvider key={session.user.id}>
        <div className="sk-app">
          <Navbar />
          <main className="sk-main">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/groups" element={<Groups />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/delete-account" element={<DeleteAccount />} />
              <Route path="/transactions" element={<ExpenseTracker activity />} />
              <Route path="/analytics" element={<ExpenseTracker />} />
              <Route path="/tracker" element={<ExpenseTracker />} />
              <Route path="/groups/new" element={<CreateGroup />} />
              <Route path="/groups/:id" element={<GroupDashboard />} />
              <Route path="/groups/:id/expenses/new" element={<AddExpense />} />
              <Route path="/groups/:id/advance" element={<AddAdvance />} />
              <Route path="/groups/:id/receipt" element={<Receipt />} />
              <Route path="/groups/:id/personal-bills" element={<PersonalBills />} />
            </Routes>
          </main>
        </div>
      </ToastProvider>
    </BrowserRouter>
  );
}

function App() {
  return <AuthProvider><AuthenticatedApp /></AuthProvider>;
}

export default App;
