import { Route } from 'react-router-dom';
import { lazy } from 'react';
import marketingRoutes from './marketingRoutes.jsx';

const LoginPage = lazy(() => import('../../pages/Login/LoginPage.jsx'));
const SignUpPage = lazy(() => import('../../pages/SignUp/SIgnUpPage.jsx'));
const ContactPage = lazy(() => import('../../pages/Contact/ContactPage.jsx'));
const ForgotPasswordPage = lazy(() => import('../../pages/ForgotPassword/ForgotPasswordPage.jsx'));
const ResetPasswordPage = lazy(() => import('../../pages/ResetPassword/ResetPasswordPage.jsx'));
const OnboardingPage = lazy(() => import('../../pages/Onboarding/OnboardingPage.jsx'));
const PublicTrackingPage = lazy(() => import('../../pages/PublicTracking/PublicTrackingPage.jsx'));

const publicRoutes = (
  <>
    {/* Public Routes */}
    {marketingRoutes}
    <Route path="/login" element={<LoginPage />} />
    <Route path="/contact" element={<ContactPage />} />
    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
    <Route path="/reset-password" element={<ResetPasswordPage />} />
    <Route path="/admin/new-user" element={<SignUpPage />} />
    <Route path="/onboarding" element={<OnboardingPage />} />
    {/* Public share link — anyone with the token sees only this one vehicle */}
    <Route path="/track/:token" element={<PublicTrackingPage />} />
  </>
);

export default publicRoutes;
