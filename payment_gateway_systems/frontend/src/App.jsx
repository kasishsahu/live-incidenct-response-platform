import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell";
import Loading from "./components/Loading";
import ProtectedRoute from "./components/ProtectedRoute";

const AdminPage = lazy(() => import("./pages/AdminPage"));
const CreatePaymentPage = lazy(() => import("./pages/CreatePaymentPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const RefundsPage = lazy(() => import("./pages/RefundsPage"));
const TransactionDetailsPage = lazy(() => import("./pages/TransactionDetailsPage"));
const TransactionsPage = lazy(() => import("./pages/TransactionsPage"));
const WebhooksPage = lazy(() => import("./pages/WebhooksPage"));

export default function App() {
  return <Suspense fallback={<Loading />}><Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route element={<ProtectedRoute />}>
      <Route element={<AppShell />}>
        <Route index element={<DashboardPage />} />
        <Route path="/payments/new" element={<CreatePaymentPage />} />
        <Route path="/transactions" element={<TransactionsPage />} />
        <Route path="/transactions/:paymentId" element={<TransactionDetailsPage />} />
        <Route path="/refunds" element={<RefundsPage />} />
        <Route path="/webhooks" element={<WebhooksPage />} />
        <Route element={<ProtectedRoute admin />}>
          <Route path="/admin" element={<AdminPage />} />
        </Route>
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></Suspense>;
}
