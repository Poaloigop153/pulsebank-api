import { createContext, useContext, useState } from 'react';
import { Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { isStaff, session } from './api.js';
import Dashboard from './pages/Dashboard.jsx';
import Loans from './pages/Loans.jsx';
import Login from './pages/Login.jsx';
import MoveMoney from './pages/MoveMoney.jsx';
import Transactions from './pages/Transactions.jsx';
import StaffAccounts from './pages/staff/StaffAccounts.jsx';
import FraudAlerts from './pages/staff/FraudAlerts.jsx';
import LoanReview from './pages/staff/LoanReview.jsx';
import Users from './pages/staff/Users.jsx';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

function Guard({ children, staff, admin }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (staff && !isStaff(user)) return <Navigate to="/" replace />;
  if (admin && user.role !== 'ADMIN') return <Navigate to="/" replace />;
  return children;
}

function Layout({ children }) {
  const { user, logout } = useAuth();
  const staff = isStaff(user);
  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden>
            <svg viewBox="0 0 32 32" width="22" height="22">
              <path d="M5 17h5l3-7 5 13 3-6h6" stroke="currentColor" strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          PulseBank
        </div>
        <nav className="nav">
          {staff ? (
            <>
              <NavLink to="/" end>Fraud Monitor</NavLink>
              <NavLink to="/staff/loans">Loan Review</NavLink>
              <NavLink to="/staff/accounts">Accounts</NavLink>
              <NavLink to="/transactions">Transactions</NavLink>
              <NavLink to="/staff/users">Users</NavLink>
            </>
          ) : (
            <>
              <NavLink to="/" end>Accounts</NavLink>
              <NavLink to="/move">Move Money</NavLink>
              <NavLink to="/transactions">History</NavLink>
              <NavLink to="/loans">Loans</NavLink>
            </>
          )}
        </nav>
        <div className="who">
          <div>
            <strong>{user.fullName}</strong>
            <span className={`role role-${user.role.toLowerCase()}`}>{user.role}</span>
          </div>
          <button className="btn ghost sm" onClick={logout}>Log out</button>
        </div>
      </header>
      <main className="content">{children}</main>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(session.user);
  const navigate = useNavigate();

  const auth = {
    user,
    login(token, u) {
      session.save(token, u);
      setUser(u);
      navigate('/');
    },
    logout() {
      session.clear();
      setUser(null);
      navigate('/login');
    },
  };

  const page = (el, opts = {}) => (
    <Guard {...opts}>
      <Layout>{el}</Layout>
    </Guard>
  );

  return (
    <AuthContext.Provider value={auth}>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
        <Route path="/" element={page(isStaff(user) ? <FraudAlerts /> : <Dashboard />)} />
        <Route path="/move" element={page(<MoveMoney />)} />
        <Route path="/transactions" element={page(<Transactions />)} />
        <Route path="/loans" element={page(<Loans />)} />
        <Route path="/staff/loans" element={page(<LoanReview />, { staff: true })} />
        <Route path="/staff/accounts" element={page(<StaffAccounts />, { staff: true })} />
        <Route path="/staff/users" element={page(<Users />, { staff: true })} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthContext.Provider>
  );
}
