import { useState } from 'react';
import useAuth from './hooks/useAuth.js';
import Landing from './screens/Landing.jsx';
import AuthScreen from './screens/AuthScreen.jsx';
import App from './App.jsx';
import { hasGuestTree } from './lib/guestTree.js';
import STR from './strings.js';

// Logged out: landing page or guest tree builder; sign up / log in at any time.
// Logged in: straight to your account's tree.
export default function Root() {
  const auth = useAuth();
  const [view, setView] = useState(() => (hasGuestTree() ? 'app' : 'land'));
  const [returnView, setReturnView] = useState('land');
  const [mode, setMode] = useState('register');

  if (auth.loading) return <div className="c"><p>{STR.loading}</p></div>;

  const openAuth = (m, from = view) => {
    setMode(m);
    setReturnView(from);
    setView('auth');
  };

  if (!auth.user) {
    if (view === 'auth') {
      return <AuthScreen auth={auth} initialMode={mode} onBack={() => setView(returnView)} onDone={() => {}} />;
    }
    if (view === 'app') {
      return (
        <App key="guest"
             user={null}
             onAuth={(m) => openAuth(m, 'app')}
             onBack={() => setView('land')} />
      );
    }
    return (
      <Landing onStart={() => setView('app')}
               onLogin={() => openAuth('login', 'land')} />
    );
  }

  return (
    <App key={auth.user.id}
         user={auth.user}
         onLogout={async () => { await auth.logout(); setView('land'); }} />
  );
}