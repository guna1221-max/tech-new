// Parent component (e.g. AuthPage.tsx)
import { useState } from 'react';
import Login from './Login';
import Signup from './Signup';
import ThreeBackground from '../ThreeBackground';


export default function AuthPage() {
  const [isLogin, setIsLogin] = useState(true);

  const toggleMode = () => setIsLogin(!isLogin);

  return (
    <div className="relative min-h-screen overflow-hidden">
      <ThreeBackground />

      {/* Both rendered, but only one is visible/clickable */}
      <div className="relative flex items-center justify-center min-h-screen px-4">
        <Login onToggleMode={toggleMode} isActive={isLogin} />
        <Signup onToggleMode={toggleMode} isActive={!isLogin} />
      </div>
    </div>
  );
}