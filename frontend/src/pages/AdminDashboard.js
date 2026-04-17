import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { format, parseISO, eachDayOfInterval, startOfDay } from 'date-fns';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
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
  User,
  Monitor
} from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

export default function AdminDashboard() {
  const { isAdmin } = useAuth();
  const { t, dateLocale } = useLanguage();
  const [desks, setDesks] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [allBookings, setAllBookings] = useState([]);
  const [users, setUsers] = useState([]);
  const [dateRange, setDateRange] = useState({ from: undefined, to: undefined });
  const [selectedDesk, setSelectedDesk] = useState(null);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  
  const getSelectedDates = useCallback(() => {
    if (!dateRange.from) return [];
    if (!dateRange.to) return [dateRange.from];
    return eachDayOfInterval({ start: dateRange.from, end: dateRange.to });
  }, [dateRange]);
  
  const [newUserOpen, setNewUserOpen] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'user' });
  const [creatingUser, setCreatingUser] = useState(false);

  const fetchDesks = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API_URL}/api/desks`, { withCredentials: true });
      setDesks(data);
    } catch (e) {
      toast.error(t('error'));
    }
  }, [t]);

  const fetchUsers = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API_URL}/api/admin/users`, { withCredentials: true });
      setUsers(data);
    } catch (e) {
      toast.error(t('error'));
    }
  }, [t]);

  const fetchAllBookings = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API_URL}/api/admin/bookings`, { withCredentials: true });
      setAllBookings(data);
    } catch (e) {
      toast.error(t('error'));
    }
  }, [t]);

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
      toast.error(t('error'));
    }
  }, [t]);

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
    setSelectedDesk(selectedDesk === deskId ? null : deskId);
  };

  const handleAdminBooking = async () => {
    const selectedDates = getSelectedDates();
    if (!selectedDesk || selectedDates.length === 0) {
      toast.error(t('selectPeriodAndDesk'));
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
      
      toast.success(t('deskBlockedSuccess', { desk: selectedDesk, days: selectedDates.length }));
      setSelectedDesk(null);
      setDateRange({ from: undefined, to: undefined });
      await Promise.all([fetchAllBookings(), fetchBookingsForDates([])]);
    } catch (e) {
      const errorMsg = e.response?.data?.detail || t('error');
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
      toast.success(isAvailable ? t('deskActivated', { desk: deskId }) : t('deskDeactivated', { desk: deskId }));
    } catch (e) {
      toast.error(t('error'));
    }
  };

  const handleDeskMonitorToggle = async (deskId, hasMonitor) => {
    try {
      await axios.put(
        `${API_URL}/api/admin/desks/${deskId}`,
        { has_monitor: hasMonitor },
        { withCredentials: true }
      );
      await fetchDesks();
    } catch (e) {
      toast.error(t('error'));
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
      toast.success(t('userCreatedSuccess'));
      setNewUser({ name: '', email: '', password: '', role: 'user' });
      setNewUserOpen(false);
      await fetchUsers();
    } catch (e) {
      const errorMsg = e.response?.data?.detail || t('error');
      toast.error(errorMsg);
    } finally {
      setCreatingUser(false);
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm(t('confirmDeleteUser'))) return;
    
    try {
      await axios.delete(`${API_URL}/api/admin/users/${userId}`, { withCredentials: true });
      toast.success(t('userDeleted'));
      await Promise.all([fetchUsers(), fetchAllBookings()]);
    } catch (e) {
      const errorMsg = e.response?.data?.detail || t('error');
      toast.error(errorMsg);
    }
  };

  const handleToggleUserRole = async (userId, currentRole) => {
    const newRole = currentRole === 'admin' ? 'user' : 'admin';
    try {
      await axios.put(
        `${API_URL}/api/admin/users/${userId}/role`,
        { role: newRole },
        { withCredentials: true }
      );
      toast.success(t('roleUpdated'));
      await fetchUsers();
    } catch (e) {
      const errorMsg = e.response?.data?.detail || t('error');
      toast.error(errorMsg);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    try {
      await axios.delete(`${API_URL}/api/bookings/${bookingId}`, { withCredentials: true });
      toast.success(t('bookingCancelled'));
      await fetchAllBookings();
    } catch (e) {
      toast.error(t('error'));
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
              {t('overview')}
            </TabsTrigger>
            <TabsTrigger 
              value="users" 
              data-testid="tab-users"
              className="rounded-full px-6 data-[state=active]:bg-blue-500 data-[state=active]:text-white"
            >
              <Users className="w-4 h-4 mr-2" />
              {t('users')}
            </TabsTrigger>
            <TabsTrigger 
              value="desks" 
              data-testid="tab-desks"
              className="rounded-full px-6 data-[state=active]:bg-blue-500 data-[state=active]:text-white"
            >
              <Settings className="w-4 h-4 mr-2" />
              {t('desks')}
            </TabsTrigger>
            <TabsTrigger 
              value="bookings" 
              data-testid="tab-bookings"
              className="rounded-full px-6 data-[state=active]:bg-blue-500 data-[state=active]:text-white"
            >
              <BookOpen className="w-4 h-4 mr-2" />
              {t('bookings')}
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6 animate-fade-in-up">
            <div className="grid lg:grid-cols-3 gap-6">
              <Card className="card-floating lg:col-span-1">
                <CardHeader>
                  <CardTitle className="text-xl font-extrabold text-slate-900">
                    {t('selectPeriod')}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Calendar
                    mode="range"
                    selected={dateRange}
                    onSelect={handleDateSelect}
                    locale={dateLocale}
                    disabled={{ before: startOfDay(new Date()) }}
                    className="rounded-xl"
                    data-testid="admin-calendar"
                  />
                  
                  {dateRange.from && (
                    <div className="mt-4 p-3 bg-blue-50 rounded-xl">
                      <p className="text-sm font-semibold text-blue-700">
                        {t('selectedPeriodLabel')}
                      </p>
                      <p className="text-sm text-blue-600 mt-1">
                        {format(dateRange.from, 'dd MMMM yyyy', { locale: dateLocale })}
                        {dateRange.to && dateRange.to !== dateRange.from && (
                          <> → {format(dateRange.to, 'dd MMMM yyyy', { locale: dateLocale })}</>
                        )}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="card-floating lg:col-span-2">
                <CardHeader>
                  <CardTitle className="text-xl font-extrabold text-slate-900">
                    {t('deskMap')}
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
                          {t('blockDesk', { desk: selectedDesk })}
                        </p>
                        <p className="text-sm text-yellow-700">
                          {t('from')} {format(dateRange.from, 'dd/MM/yyyy', { locale: dateLocale })}
                          {dateRange.to && dateRange.to !== dateRange.from && (
                            <> {t('to')} {format(dateRange.to, 'dd/MM/yyyy', { locale: dateLocale })}</>
                          )}
                          {' '}({getSelectedDates().length} {getSelectedDates().length === 1 ? t('day') : t('days')})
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
                          t('blockDeskBtn')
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
                  {t('userManagement')}
                </CardTitle>
                <Dialog open={newUserOpen} onOpenChange={setNewUserOpen}>
                  <DialogTrigger asChild>
                    <Button data-testid="add-user-btn" className="btn-primary">
                      <Plus className="w-4 h-4 mr-2" />
                      {t('newUser')}
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="rounded-3xl">
                    <DialogHeader>
                      <DialogTitle className="text-xl font-extrabold">
                        {t('createNewUser')}
                      </DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleCreateUser} className="space-y-4 mt-4">
                      <div className="space-y-2">
                        <Label htmlFor="name" className="font-semibold">{t('name')}</Label>
                        <Input
                          id="name"
                          data-testid="new-user-name"
                          value={newUser.name}
                          onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                          placeholder={t('namePlaceholder')}
                          className="rounded-xl"
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="email" className="font-semibold">{t('email')}</Label>
                        <Input
                          id="email"
                          type="email"
                          data-testid="new-user-email"
                          value={newUser.email}
                          onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                          placeholder={t('adminEmailPlaceholder')}
                          className="rounded-xl"
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="password" className="font-semibold">{t('password')}</Label>
                        <Input
                          id="password"
                          type="password"
                          data-testid="new-user-password"
                          value={newUser.password}
                          onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                          placeholder={t('adminPasswordPlaceholder')}
                          className="rounded-xl"
                          required
                          minLength={6}
                        />
                      </div>
                      <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                        <Label htmlFor="new-user-admin" className="font-semibold cursor-pointer">
                          {t('setAsAdmin')}
                        </Label>
                        <Switch
                          id="new-user-admin"
                          checked={newUser.role === 'admin'}
                          onCheckedChange={(checked) => setNewUser({ ...newUser, role: checked ? 'admin' : 'user' })}
                          data-testid="new-user-admin-switch"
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
                          t('createUser')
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
                      alt=""
                      className="w-48 h-48 mx-auto mb-4 opacity-80 rounded-2xl"
                    />
                    <p className="text-slate-500 font-medium">
                      {t('noUsers')}
                    </p>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {users.map((u) => (
                      <div
                        key={u.id}
                        data-testid={`user-${u.id}`}
                        className="bg-gradient-to-br from-slate-50 to-slate-100 rounded-2xl p-4"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                              u.role === 'admin' ? 'bg-yellow-400' : 'bg-blue-500'
                            }`}>
                              <User className="w-5 h-5 text-white" />
                            </div>
                            <div>
                              <p className="font-bold text-slate-900">{u.name}</p>
                              <p className="text-sm text-slate-500 flex items-center gap-1">
                                <Mail className="w-3 h-3" />
                                {u.email}
                              </p>
                            </div>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            data-testid={`delete-user-${u.id}`}
                            onClick={() => handleDeleteUser(u.id)}
                            className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-full"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                        <div className="mt-3 flex items-center justify-between">
                          <span className={`text-xs px-2 py-1 rounded-full font-bold ${
                            u.role === 'admin' 
                              ? 'bg-yellow-100 text-yellow-700' 
                              : 'bg-blue-100 text-blue-700'
                          }`}>
                            {u.role === 'admin' ? t('administrator') : t('user')}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-500">{t('admin')}</span>
                            <Switch
                              checked={u.role === 'admin'}
                              onCheckedChange={() => handleToggleUserRole(u.id, u.role)}
                              data-testid={`user-role-switch-${u.id}`}
                            />
                          </div>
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
                  {t('manageDesks')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-slate-500 mb-6">
                  {t('toggleAvailability')}
                </p>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {desks.map((desk) => (
                    <div
                      key={desk.desk_id}
                      data-testid={`desk-toggle-${desk.desk_id}`}
                      className={`rounded-2xl p-4 ${
                        desk.is_available 
                          ? 'bg-emerald-50 border-2 border-emerald-200' 
                          : 'bg-slate-100 border-2 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <p className="font-bold text-slate-900">{t('desk')} {desk.desk_id}</p>
                          <p className={`text-sm ${desk.is_available ? 'text-emerald-600' : 'text-slate-400'}`}>
                            {desk.is_available ? t('active') : t('disabled')}
                          </p>
                        </div>
                        <Switch
                          checked={desk.is_available}
                          onCheckedChange={(checked) => handleDeskToggle(desk.desk_id, checked)}
                          data-testid={`desk-switch-${desk.desk_id}`}
                        />
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                        <div className="flex items-center gap-1.5 text-sm text-slate-600">
                          <Monitor className="w-4 h-4" />
                          <span>{t('monitor')}</span>
                        </div>
                        <Switch
                          checked={desk.has_monitor || false}
                          onCheckedChange={(checked) => handleDeskMonitorToggle(desk.desk_id, checked)}
                          data-testid={`desk-monitor-switch-${desk.desk_id}`}
                        />
                      </div>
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
                  {t('allBookings')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {allBookings.length === 0 ? (
                  <div className="text-center py-12">
                    <img 
                      src="https://images.unsplash.com/photo-1686563636216-02d5c3674816?crop=entropy&cs=srgb&fm=jpg&w=200&h=200&fit=crop"
                      alt=""
                      className="w-48 h-48 mx-auto mb-4 opacity-80 rounded-2xl"
                    />
                    <p className="text-slate-500 font-medium">
                      {t('noBookingsFound')}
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
                              {t('desk')} {booking.desk_id}
                            </p>
                            <p className="text-sm text-slate-600">
                              {format(parseISO(booking.date), 'EEEE d MMMM yyyy', { locale: dateLocale })}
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
