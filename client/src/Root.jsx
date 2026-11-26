import { useState } from 'react';
import useAuth from './hooks/useAuth.js';
import Landing from './screens/Landing.jsx';
import AuthScreen from './screens/AuthScreen.jsx';
import App from './App.jsx';
import STR from './strings.js';

// Logged out: landing page, then sign up or log in. Logged in: straight to your tree.
export default function Root() {
  const auth = useAuth();
  const [view, setView] = useState('land');
  const [mode, setMode] = useState('register');

  if (auth.loading) return <div className="c"><p>{STR.loading}</p></div>;

  if (!auth.user) {
    if (view === 'auth') {
      return <AuthScreen auth={auth} initialMode={mode} onBack={() => setView('land')} onDone={() => {}} />;
    }
    return (
      <Landing onStart={() => { setMode('register'); setView('auth'); }}
               onLogin={() => { setMode('login'); setView('auth'); }} />
    );
  }

  return (
    <App key={auth.user.id}
         onLogout={async () => { await auth.logout(); setView('land'); }} />
  );
}