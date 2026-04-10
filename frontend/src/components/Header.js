import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Button } from './ui/button';
import { LogOut, User, Shield, LayoutGrid, Users as UsersIcon, Car } from 'lucide-react';

export default function Header() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <header className="glass-header flex items-center justify-between">
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center">
            <span className="text-white font-bold text-lg">CW</span>
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">CoWork Desk</h1>
            <p className="text-xs text-slate-500">Sistema Prenotazioni</p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex items-center gap-1">
          <Button
            variant={location.pathname === '/dashboard' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => navigate('/dashboard')}
            data-testid="nav-desks"
            className={`rounded-full ${location.pathname === '/dashboard' ? 'bg-blue-500 text-white' : ''}`}
          >
            <LayoutGrid className="w-4 h-4 mr-2" />
            Scrivanie
          </Button>
          <Button
            variant={location.pathname === '/meeting-room' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => navigate('/meeting-room')}
            data-testid="nav-meeting-room"
            className={`rounded-full ${location.pathname === '/meeting-room' ? 'bg-blue-500 text-white' : ''}`}
          >
            <UsersIcon className="w-4 h-4 mr-2" />
            Sala Riunioni
          </Button>
          <Button
            variant={location.pathname === '/parking' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => navigate('/parking')}
            data-testid="nav-parking"
            className={`rounded-full ${location.pathname === '/parking' ? 'bg-blue-500 text-white' : ''}`}
          >
            <Car className="w-4 h-4 mr-2" />
            Parcheggi
          </Button>
        </nav>
      </div>

      <div className="flex items-center gap-4">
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
    </header>
  );
}
