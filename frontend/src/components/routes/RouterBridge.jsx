import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { setNavigator } from '../../utils/navigation.js';

// Hands the router's navigate() to utils/navigation so the axios interceptor
// can redirect an expired session to /login as a route change instead of a
// `window.location` reload that discards the entire app.
export default function RouterBridge() {
  const navigate = useNavigate();
  useEffect(() => {
    setNavigator(navigate);
    return () => setNavigator(null);
  }, [navigate]);
  return null;
}
