import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { format, parseISO, eachDayOfInterval, startOfDay } from 'date-fns';
import { it } from 'date-fns/locale';
import { useAuth } from '../contexts/AuthContext';
import Header from '../components/Header';
import DeskGrid from '../components/DeskGrid';
import { Calendar } from '../components/ui/calendar';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Switch } from '../components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { toast } from 'sonner';
import { 
  CalendarDays, 
  Users, 
  Settings, 
  Loader2, 
  Plus, 
  Trash2, 
  BookOpen,
  Mail,
  User
} from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

export default function AdminDashboard() {
  const { isAdmin } = useAuth();
  const [desks, setDesks] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [allBookings, setAllBookings] = useState([]);
  const [users, setUsers] = useState([]);
  const [dateRange, setDateRange] = useState({ from: undefined, to: undefined });
  const [selectedDesk, setSelectedDesk] = useState(null);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  
  // Convert date range to array of dates
  const getSelectedDates = useCallback(() => {
    if (!dateRange.from) return [];
    if (!dateRange.to) return [dateRange.from];
    return eachDayOfInterval({ start: dateRange.from, end: dateRange.to });
  }, [dateRange]);
  
  // New user form
  const [newUserOpen, setNewUserOpen] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '' });
  const [creatingUser, setCreatingUser] = useState(false);

  const fetchDesks = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API_URL}/api/desks`, { withCredentials: true });
      setDesks(data);
    } catch (e) {
      toast.error('Errore nel caricamento delle scrivanie');
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API_URL}/api/admin/users`, { withCredentials: true });
      setUsers(data);
    } catch (e) {
      toast.error('Errore nel caricamento degli utenti');
    }
  }, []);

  const fetchAllBookings = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API_URL}/api/admin/bookings`, { withCredentials: true });
      setAllBookings(data);
    } catch (e) {
      toast.error('Errore nel caricamento delle prenotazioni');
    }
  }, []);

  const fetchBookingsForDates = useCallback(async (dates) => {
    if (dates.length === 0) {
      setBookings([]);
      return;
    }

    try {
      const dateStrings = dates.map(d => format(d, 'yyyy-MM-dd'));
      const { data } = await axios.get(
        `${API_URL}/api/bookings/by-dates?dates=${dateStrings.join(',')}`,
        { withCredentials: true }
      );
      setBookings(data);
    } catch (e) {
      toast.error('Errore nel caricamento delle disponibilità');
    }
  }, []);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchDesks(), fetchUsers(), fetchAllBookings()]);
      setLoading(false);
    };
    loadData();
  }, [fetchDesks, fetchUsers, fetchAllBookings]);

  useEffect(() => {
    const dates = getSelectedDates();
    fetchBookingsForDates(dates);
    setSelectedDesk(null);
  }, [dateRange, fetchBookingsForDates, getSelectedDates]);

  const handleDateSelect = (range) => {
    setDateRange(range || { from: undefined, to: undefined });
  };

  const handleDeskClick = (deskId) => {
    if (selectedDesk === deskId) {
      setSelectedDesk(null);
    } else {
      setSelectedDesk(deskId);
    }
  };

  const handleAdminBooking = async () => {
    const selectedDates = getSelectedDates();
    if (!selectedDesk || selectedDates.length === 0) {
      toast.error('Seleziona un periodo e una scrivania');
      return;
    }

    setBookingLoading(true);
    try {
      const dateStrings = selectedDates.map(d => format(d, 'yyyy-MM-dd'));
      await axios.post(
        `${API_URL}/api/bookings`,
        { desk_id: selectedDesk, dates: dateStrings },
        { withCredentials: true }
      );
      
      toast.success(`Scrivania ${selectedDesk} bloccata per ${selectedDates.length} giorni`);
      setSelectedDesk(null);
      setDateRange({ from: undefined, to: undefined });
      await Promise.all([fetchAllBookings(), fetchBookingsForDates([])]);
    } catch (e) {
      const errorMsg = e.response?.data?.detail || 'Errore nel blocco della scrivania';
      toast.error(errorMsg);
    } finally {
      setBookingLoading(false);
    }
  };

  const handleDeskToggle = async (deskId, isAvailable) => {
    try {
      await axios.put(
        `${API_URL}/api/admin/desks/${deskId}`,
        { is_available: isAvailable },
        { withCredentials: true }
      );
      await fetchDesks();
      toast.success(`Scrivania ${deskId} ${isAvailable ? 'attivata' : 'disattivata'}`);
    } catch (e) {
      toast.error('Errore nell\'aggiornamento della scrivania');
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreatingUser(true);
    
    try {
      await axios.post(
        `${API_URL}/api/admin/users`,
        newUser,
        { withCredentials: true }
      );
      toast.success('Utente creato con successo');
      setNewUser({ name: '', email: '', password: '' });
      setNewUserOpen(false);
      await fetchUsers();
    } catch (e) {
      const errorMsg = e.response?.data?.detail || 'Errore nella creazione dell\'utente';
      toast.error(errorMsg);
    } finally {
      setCreatingUser(false);
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm('Sei sicuro di voler eliminare questo utente?')) return;
    
    try {
      await axios.delete(`${API_URL}/api/admin/users/${userId}`, { withCredentials: true });
      toast.success('Utente eliminato');
      await Promise.all([fetchUsers(), fetchAllBookings()]);
    } catch (e) {
      const errorMsg = e.response?.data?.detail || 'Errore nell\'eliminazione';
      toast.error(errorMsg);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    try {
      await axios.delete(`${API_URL}/api/bookings/${bookingId}`, { withCredentials: true });
      toast.success('Prenotazione cancellata');
      await fetchAllBookings();
    } catch (e) {
      toast.error('Errore nella cancellazione');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Header />
        <div className="flex items-center justify-center h-[calc(100vh-100px)]">
          <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50" data-testid="admin-dashboard">
      <Header />
      
      <main className="max-w-7xl mx-auto px-4 py-8">
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="bg-white rounded-full p-1 shadow-sm">
            <TabsTrigger 
              value="overview" 
              data-testid="tab-overview"
              className="rounded-full px-6 data-[state=active]:bg-blue-500 data-[state=active]:text-white"
            >
              <CalendarDays className="w-4 h-4 mr-2" />
              Panoramica
            </TabsTrigger>
            <TabsTrigger 
              value="users" 
              data-testid="tab-users"
              className="rounded-full px-6 data-[state=active]:bg-blue-500 data-[state=active]:text-white"
            >
              <Users className="w-4 h-4 mr-2" />
              Utenti
            </TabsTrigger>
            <TabsTrigger 
              value="desks" 
              data-testid="tab-desks"
              className="rounded-full px-6 data-[state=active]:bg-blue-500 data-[state=active]:text-white"
            >
              <Settings className="w-4 h-4 mr-2" />
              Scrivanie
            </TabsTrigger>
            <TabsTrigger 
              value="bookings" 
              data-testid="tab-bookings"
              className="rounded-full px-6 data-[state=active]:bg-blue-500 data-[state=active]:text-white"
            >
              <BookOpen className="w-4 h-4 mr-2" />
              Prenotazioni
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6 animate-fade-in-up">
            <div className="grid lg:grid-cols-3 gap-6">
              <Card className="card-floating lg:col-span-1">
                <CardHeader>
                  <CardTitle className="text-xl font-extrabold text-slate-900">
                    Seleziona il periodo
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Calendar
                    mode="range"
                    selected={dateRange}
                    onSelect={handleDateSelect}
                    locale={it}
                    disabled={{ before: startOfDay(new Date()) }}
                    className="rounded-xl"
                    data-testid="admin-calendar"
                  />
                  
                  {dateRange.from && (
                    <div className="mt-4 p-3 bg-blue-50 rounded-xl">
                      <p className="text-sm font-semibold text-blue-700">
                        Periodo selezionato:
                      </p>
                      <p className="text-sm text-blue-600 mt-1">
                        {format(dateRange.from, 'dd MMMM yyyy', { locale: it })}
                        {dateRange.to && dateRange.to !== dateRange.from && (
                          <> → {format(dateRange.to, 'dd MMMM yyyy', { locale: it })}</>
                        )}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="card-floating lg:col-span-2">
                <CardHeader>
                  <CardTitle className="text-xl font-extrabold text-slate-900">
                    Mappa delle scrivanie
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <DeskGrid
                    desks={desks}
                    bookings={bookings}
                    selectedDesk={selectedDesk}
                    onDeskClick={handleDeskClick}
                    isAdmin={isAdmin}
                    selectedDates={getSelectedDates()}
                  />
                  
                  {selectedDesk && getSelectedDates().length > 0 && (
                    <div className="mt-6 p-4 bg-yellow-50 rounded-2xl flex items-center justify-between animate-fade-in-up">
                      <div>
                        <p className="font-bold text-yellow-900">
                          Blocca Scrivania {selectedDesk}
                        </p>
                        <p className="text-sm text-yellow-700">
                          Dal {format(dateRange.from, 'dd/MM/yyyy', { locale: it })}
                          {dateRange.to && dateRange.to !== dateRange.from && (
                            <> al {format(dateRange.to, 'dd/MM/yyyy', { locale: it })}</>
                          )}
                          {' '}({getSelectedDates().length} {getSelectedDates().length === 1 ? 'giorno' : 'giorni'})
                        </p>
                      </div>
                      <Button
                        onClick={handleAdminBooking}
                        disabled={bookingLoading}
                        data-testid="admin-block-desk-btn"
                        className="bg-yellow-500 hover:bg-yellow-600 text-white rounded-full px-6 py-3 font-bold"
                      >
                        {bookingLoading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          'Blocca Scrivania'
                        )}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Users Tab */}
          <TabsContent value="users" className="animate-fade-in-up">
            <Card className="card-floating">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-xl font-extrabold text-slate-900">
                  Gestione Utenti
                </CardTitle>
                <Dialog open={newUserOpen} onOpenChange={setNewUserOpen}>
                  <DialogTrigger asChild>
                    <Button data-testid="add-user-btn" className="btn-primary">
                      <Plus className="w-4 h-4 mr-2" />
                      Nuovo Utente
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="rounded-3xl">
                    <DialogHeader>
                      <DialogTitle className="text-xl font-extrabold">
                        Crea Nuovo Utente
                      </DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleCreateUser} className="space-y-4 mt-4">
                      <div className="space-y-2">
                        <Label htmlFor="name" className="font-semibold">Nome</Label>
                        <Input
                          id="name"
                          data-testid="new-user-name"
                          value={newUser.name}
                          onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                          placeholder="Mario Rossi"
                          className="rounded-xl"
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="email" className="font-semibold">Email</Label>
                        <Input
                          id="email"
                          type="email"
                          data-testid="new-user-email"
                          value={newUser.email}
                          onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                          placeholder="mario@esempio.com"
                          className="rounded-xl"
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="password" className="font-semibold">Password</Label>
                        <Input
                          id="password"
                          type="password"
                          data-testid="new-user-password"
                          value={newUser.password}
                          onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                          placeholder="Password sicura"
                          className="rounded-xl"
                          required
                          minLength={6}
                        />
                      </div>
                      <Button 
                        type="submit" 
                        data-testid="create-user-submit"
                        disabled={creatingUser} 
                        className="w-full btn-primary"
                      >
                        {creatingUser ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          'Crea Utente'
                        )}
                      </Button>
                    </form>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                {users.length === 0 ? (
                  <div className="text-center py-12">
                    <img 
                      src="https://images.unsplash.com/photo-1686563636216-02d5c3674816?crop=entropy&cs=srgb&fm=jpg&w=200&h=200&fit=crop"
                      alt="Nessun utente"
                      className="w-48 h-48 mx-auto mb-4 opacity-80 rounded-2xl"
                    />
                    <p className="text-slate-500 font-medium">
                      Nessun utente trovato
                    </p>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {users.map((user) => (
                      <div
                        key={user.id}
                        data-testid={`user-${user.id}`}
                        className="bg-gradient-to-br from-slate-50 to-slate-100 rounded-2xl p-4"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                              user.role === 'admin' ? 'bg-yellow-400' : 'bg-blue-500'
                            }`}>
                              <User className="w-5 h-5 text-white" />
                            </div>
                            <div>
                              <p className="font-bold text-slate-900">{user.name}</p>
                              <p className="text-sm text-slate-500 flex items-center gap-1">
                                <Mail className="w-3 h-3" />
                                {user.email}
                              </p>
                            </div>
                          </div>
                          {user.role !== 'admin' && (
                            <Button
                              variant="ghost"
                              size="icon"
                              data-testid={`delete-user-${user.id}`}
                              onClick={() => handleDeleteUser(user.id)}
                              className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-full"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                        <div className="mt-3 flex items-center gap-2">
                          {user.role === 'admin' ? (
                            <span className="bg-yellow-100 text-yellow-700 text-xs px-2 py-1 rounded-full font-bold">
                              Amministratore
                            </span>
                          ) : (
                            <span className="bg-blue-100 text-blue-700 text-xs px-2 py-1 rounded-full font-bold">
                              Utente
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Desks Tab */}
          <TabsContent value="desks" className="animate-fade-in-up">
            <Card className="card-floating">
              <CardHeader>
                <CardTitle className="text-xl font-extrabold text-slate-900">
                  Gestione Scrivanie
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-slate-500 mb-6">
                  Attiva o disattiva le scrivanie disponibili per la prenotazione
                </p>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {desks.map((desk) => (
                    <div
                      key={desk.desk_id}
                      data-testid={`desk-toggle-${desk.desk_id}`}
                      className={`rounded-2xl p-4 flex items-center justify-between ${
                        desk.is_available 
                          ? 'bg-emerald-50 border-2 border-emerald-200' 
                          : 'bg-slate-100 border-2 border-slate-200'
                      }`}
                    >
                      <div>
                        <p className="font-bold text-slate-900">Scrivania {desk.desk_id}</p>
                        <p className={`text-sm ${desk.is_available ? 'text-emerald-600' : 'text-slate-400'}`}>
                          {desk.is_available ? 'Attiva' : 'Disattivata'}
                        </p>
                      </div>
                      <Switch
                        checked={desk.is_available}
                        onCheckedChange={(checked) => handleDeskToggle(desk.desk_id, checked)}
                        data-testid={`desk-switch-${desk.desk_id}`}
                      />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Bookings Tab */}
          <TabsContent value="bookings" className="animate-fade-in-up">
            <Card className="card-floating">
              <CardHeader>
                <CardTitle className="text-xl font-extrabold text-slate-900">
                  Tutte le Prenotazioni
                </CardTitle>
              </CardHeader>
              <CardContent>
                {allBookings.length === 0 ? (
                  <div className="text-center py-12">
                    <img 
                      src="https://images.unsplash.com/photo-1686563636216-02d5c3674816?crop=entropy&cs=srgb&fm=jpg&w=200&h=200&fit=crop"
                      alt="Nessuna prenotazione"
                      className="w-48 h-48 mx-auto mb-4 opacity-80 rounded-2xl"
                    />
                    <p className="text-slate-500 font-medium">
                      Nessuna prenotazione
                    </p>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {allBookings.map((booking) => (
                      <div
                        key={booking.id}
                        data-testid={`admin-booking-${booking.id}`}
                        className="bg-gradient-to-br from-indigo-50 to-blue-50 rounded-2xl p-4"
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-bold text-slate-900">
                              Scrivania {booking.desk_id}
                            </p>
                            <p className="text-sm text-slate-600">
                              {format(parseISO(booking.date), 'EEEE d MMMM yyyy', { locale: it })}
                            </p>
                            <p className="text-sm text-indigo-600 mt-1 font-medium">
                              {booking.user_name} ({booking.user_email})
                            </p>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            data-testid={`admin-cancel-${booking.id}`}
                            onClick={() => handleCancelBooking(booking.id)}
                            className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-full"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
