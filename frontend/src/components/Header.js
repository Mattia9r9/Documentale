import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Button } from './ui/button';
import { LogOut, User, Shield, LayoutGrid, Users as UsersIcon, Car, Menu, X } from 'lucide-react';

export default function Header() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { path: '/dashboard', label: 'Scrivanie', icon: LayoutGrid, testId: 'nav-desks' },
    { path: '/meeting-room', label: 'Sala Riunioni', icon: UsersIcon, testId: 'nav-meeting-room' },
    { path: '/parking', label: 'Parcheggi', icon: Car, testId: 'nav-parking' },
  ];

  return (
    <>
      <header className="sticky top-2 mx-2 md:mx-4 rounded-2xl md:rounded-full bg-white/90 backdrop-blur-xl shadow-sm border border-slate-100 z-50 px-3 md:px-6 py-2 md:py-3">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-2 md:gap-3">
            <div className="w-8 h-8 md:w-10 md:h-10 bg-blue-500 rounded-xl flex items-center justify-center">
              <span className="text-white font-bold text-sm md:text-lg">CW</span>
            </div>
            <div className="hidden sm:block">
              <h1 className="text-sm md:text-lg font-bold text-slate-900">CoWork Desk</h1>
              <p className="text-xs text-slate-500 hidden md:block">Sistema Prenotazioni</p>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <Button
                key={item.path}
                variant={location.pathname === item.path ? 'default' : 'ghost'}
                size="sm"
                onClick={() => navigate(item.path)}
                data-testid={item.testId}
                className={`rounded-full ${location.pathname === item.path ? 'bg-blue-500 text-white' : ''}`}
              >
                <item.icon className="w-4 h-4 mr-2" />
                {item.label}
              </Button>
            ))}
          </nav>

          {/* Desktop User Info */}
          <div className="hidden md:flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm">
              {isAdmin ? (
                <Shield className="w-4 h-4 text-yellow-500" />
              ) : (
                <User className="w-4 h-4 text-blue-500" />
              )}
              <span className="font-semibold text-slate-700">{user?.name}</span>
              {isAdmin && (
                <span className="bg-yellow-100 text-yellow-700 text-xs px-2 py-0.5 rounded-full font-bold">
                  Admin
                </span>
              )}
            </div>
            
            <Button
              onClick={logout}
              variant="ghost"
              size="sm"
              data-testid="logout-btn"
              className="text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-full"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Esci
            </Button>
          </div>

          {/* Mobile Menu Button */}
          <Button
            variant="ghost"
            size="sm"
            className="md:hidden"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            data-testid="mobile-menu-btn"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </Button>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/20" onClick={() => setMobileMenuOpen(false)} />
          <div className="absolute top-16 left-2 right-2 bg-white rounded-2xl shadow-xl p-4 animate-fade-in-up">
            {/* Mobile Navigation */}
            <nav className="space-y-2 mb-4">
              {navItems.map((item) => (
                <Button
                  key={item.path}
                  variant={location.pathname === item.path ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => {
                    navigate(item.path);
                    setMobileMenuOpen(false);
                  }}
                  data-testid={`mobile-${item.testId}`}
                  className={`w-full justify-start rounded-xl ${location.pathname === item.path ? 'bg-blue-500 text-white' : ''}`}
                >
                  <item.icon className="w-4 h-4 mr-3" />
                  {item.label}
                </Button>
              ))}
            </nav>

            {/* Mobile User Info */}
            <div className="border-t pt-4">
              <div className="flex items-center gap-2 mb-3">
                {isAdmin ? (
                  <Shield className="w-4 h-4 text-yellow-500" />
                ) : (
                  <User className="w-4 h-4 text-blue-500" />
                )}
                <span className="font-semibold text-slate-700">{user?.name}</span>
                {isAdmin && (
                  <span className="bg-yellow-100 text-yellow-700 text-xs px-2 py-0.5 rounded-full font-bold">
                    Admin
                  </span>
                )}
              </div>
              <Button
                onClick={() => {
                  logout();
                  setMobileMenuOpen(false);
                }}
                variant="outline"
                size="sm"
                className="w-full rounded-xl"
              >
                <LogOut className="w-4 h-4 mr-2" />
                Esci
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
