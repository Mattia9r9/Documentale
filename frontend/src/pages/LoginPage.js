import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Loader2, LogIn } from 'lucide-react';

export default function LoginPage() {
  const { login, isAuthenticated, loading: authLoading } = useAuth();
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const result = await login(email, password);
    
    if (!result.success) {
      setError(result.error);
    }
    
    setLoading(false);
  };

  return (
    <div className="login-split">
      {/* Image Side */}
      <div 
        className="login-image-side"
        style={{
          backgroundImage: `url('https://images.unsplash.com/photo-1626187777040-ffb7cb2c5450?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMzJ8MHwxfHNlYXJjaHwxfHxtb2Rlcm4lMjBjb3dvcmtpbmclMjBvZmZpY2UlMjB3b3Jrc3BhY2V8ZW58MHx8fHwxNzc0OTY5NzIzfDA&ixlib=rb-4.1.0&q=85')`,
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-br from-blue-500/20 to-indigo-500/20" />
        <div className="absolute bottom-8 left-8 right-8 text-white">
          <h1 className="text-4xl font-extrabold mb-2">{t('systemName')}</h1>
          <p className="text-lg opacity-90">{t('loginDescription')}</p>
        </div>
      </div>

      {/* Form Side */}
      <div className="login-form-side bg-slate-50">
        <div className="w-full max-w-md animate-fade-in-up">
          <div className="card-floating">
            <div className="text-center mb-8">
              <div className="w-16 h-16 bg-blue-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <LogIn className="w-8 h-8 text-white" />
              </div>
              <h2 className="text-3xl font-extrabold text-slate-900">{t('welcome')}</h2>
              <p className="text-slate-500 mt-2">{t('loginSubtitle')}</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <div 
                  data-testid="login-error"
                  className="bg-rose-50 text-rose-600 px-4 py-3 rounded-xl text-sm font-medium"
                >
                  {error}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="email" className="text-slate-700 font-semibold">
                  {t('email')}
                </Label>
                <Input
                  id="email"
                  type="email"
                  data-testid="login-email-input"
                  placeholder={t('emailPlaceholder')}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="rounded-xl h-12 border-slate-200 focus:border-blue-500 focus:ring-blue-500"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-slate-700 font-semibold">
                  {t('password')}
                </Label>
                <Input
                  id="password"
                  type="password"
                  data-testid="login-password-input"
                  placeholder={t('passwordPlaceholder')}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="rounded-xl h-12 border-slate-200 focus:border-blue-500 focus:ring-blue-500"
                  required
                />
              </div>

              <Button
                type="submit"
                data-testid="login-submit-btn"
                disabled={loading}
                className="w-full btn-primary h-12 text-lg"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    {t('loggingIn')}
                  </>
                ) : (
                  t('login')
                )}
              </Button>
            </form>
          </div>

          <p className="text-center text-slate-500 mt-6 text-sm">
            {t('contactAdmin')}
          </p>
        </div>
      </div>
    </div>
  );
}
