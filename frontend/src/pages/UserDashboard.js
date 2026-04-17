import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { format, parseISO, eachDayOfInterval, isBefore, startOfDay } from 'date-fns';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import Header from '../components/Header';
import DeskGrid from '../components/DeskGrid';
import { Calendar } from '../components/ui/calendar';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { toast } from 'sonner';
import { CalendarDays, Loader2, Trash2, BookOpen } from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

export default function UserDashboard() {
  const { isAdmin } = useAuth();
  const { t, dateLocale } = useLanguage();
  const [desks, setDesks] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [myBookings, setMyBookings] = useState([]);
  const [dateRange, setDateRange] = useState({ from: undefined, to: undefined });
  const [selectedDesk, setSelectedDesk] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bookingLoading, setBookingLoading] = useState(false);

  const getSelectedDates = useCallback(() => {
    if (!dateRange.from) return [];
    if (!dateRange.to) return [dateRange.from];
    return eachDayOfInterval({ start: dateRange.from, end: dateRange.to });
  }, [dateRange]);

  const fetchDesks = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API_URL}/api/desks`, { withCredentials: true });
      setDesks(data);
    } catch (e) {
      toast.error(t('error'));
    }
  }, [t]);

  const fetchMyBookings = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API_URL}/api/bookings`, { withCredentials: true });
      setMyBookings(data);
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
      await Promise.all([fetchDesks(), fetchMyBookings()]);
      setLoading(false);
    };
    loadData();
  }, [fetchDesks, fetchMyBookings]);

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

  const handleBooking = async () => {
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
      
      toast.success(t('deskBookedSuccess', { desk: selectedDesk }));
      setSelectedDesk(null);
      setDateRange({ from: undefined, to: undefined });
      await Promise.all([fetchMyBookings(), fetchBookingsForDates([])]);
    } catch (e) {
      const errorMsg = e.response?.data?.detail || t('error');
      toast.error(errorMsg);
    } finally {
      setBookingLoading(false);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    try {
      await axios.delete(`${API_URL}/api/bookings/${bookingId}`, { withCredentials: true });
      toast.success(t('bookingCancelled'));
      await fetchMyBookings();
    } catch (e) {
      toast.error(t('error'));
    }
  };

  const selectedDates = getSelectedDates();
  const today = startOfDay(new Date());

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
    <div className="min-h-screen bg-slate-50" data-testid="user-dashboard">
      <Header />
      
      <main className="max-w-7xl mx-auto px-2 md:px-4 py-4 md:py-8">
        <Tabs defaultValue="book" className="space-y-4 md:space-y-6">
          <TabsList className="bg-white rounded-full p-1 shadow-sm w-full justify-center">
            <TabsTrigger 
              value="book" 
              data-testid="tab-book"
              className="rounded-full px-3 md:px-6 text-xs md:text-sm data-[state=active]:bg-blue-500 data-[state=active]:text-white"
            >
              <CalendarDays className="w-3 h-3 md:w-4 md:h-4 mr-1 md:mr-2" />
              {t('book')}
            </TabsTrigger>
            <TabsTrigger 
              value="my-bookings" 
              data-testid="tab-my-bookings"
              className="rounded-full px-3 md:px-6 text-xs md:text-sm data-[state=active]:bg-blue-500 data-[state=active]:text-white"
            >
              <BookOpen className="w-3 h-3 md:w-4 md:h-4 mr-1 md:mr-2" />
              <span className="hidden sm:inline">{t('myBookings')}</span>
              <span className="sm:hidden">{t('bookings')}</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="book" className="space-y-4 md:space-y-6 animate-fade-in-up">
            <div className="grid lg:grid-cols-3 gap-4 md:gap-6">
              <Card className="card-floating lg:col-span-1">
                <CardHeader className="pb-2 md:pb-4">
                  <CardTitle className="text-lg md:text-xl font-extrabold text-slate-900">
                    {t('selectPeriod')}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-3 md:p-6 pt-0">
                  <Calendar
                    mode="range"
                    selected={dateRange}
                    onSelect={handleDateSelect}
                    locale={dateLocale}
                    disabled={{ before: today }}
                    numberOfMonths={1}
                    className="rounded-xl"
                    data-testid="booking-calendar"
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
                      <p className="text-xs text-blue-500 mt-1">
                        {selectedDates.length} {selectedDates.length === 1 ? t('day') : t('days')}
                      </p>
                    </div>
                  )}
                  
                  {!dateRange.from && (
                    <p className="mt-4 text-sm text-slate-500 text-center">
                      {t('clickStartEnd')}
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card className="card-floating lg:col-span-2">
                <CardHeader className="pb-2 md:pb-4">
                  <CardTitle className="text-lg md:text-xl font-extrabold text-slate-900">
                    {t('deskMap')}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-3 md:p-6 pt-0">
                  <DeskGrid
                    desks={desks}
                    bookings={bookings}
                    selectedDesk={selectedDesk}
                    onDeskClick={handleDeskClick}
                    isAdmin={isAdmin}
                    selectedDates={selectedDates}
                  />
                  
                  {selectedDesk && selectedDates.length > 0 && (
                    <div className="mt-4 md:mt-6 p-3 md:p-4 bg-indigo-50 rounded-xl md:rounded-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 animate-fade-in-up">
                      <div>
                        <p className="font-bold text-indigo-900 text-sm md:text-base">
                          {t('deskSelected', { desk: selectedDesk })}
                        </p>
                        <p className="text-xs md:text-sm text-indigo-600">
                          {t('from')} {format(dateRange.from, 'dd/MM/yyyy', { locale: dateLocale })}
                          {dateRange.to && dateRange.to !== dateRange.from && (
                            <> {t('to')} {format(dateRange.to, 'dd/MM/yyyy', { locale: dateLocale })}</>
                          )}
                          {' '}({selectedDates.length} {selectedDates.length === 1 ? t('day') : t('days')})
                        </p>
                      </div>
                      <Button
                        onClick={handleBooking}
                        disabled={bookingLoading}
                        data-testid="confirm-booking-btn"
                        className="btn-primary w-full sm:w-auto text-sm"
                      >
                        {bookingLoading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          t('confirm')
                        )}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="my-bookings" className="animate-fade-in-up">
            <Card className="card-floating">
              <CardHeader>
                <CardTitle className="text-xl font-extrabold text-slate-900">
                  {t('yourBookings')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {myBookings.length === 0 ? (
                  <div className="text-center py-12">
                    <img 
                      src="https://images.unsplash.com/photo-1686563636216-02d5c3674816?crop=entropy&cs=srgb&fm=jpg&w=200&h=200&fit=crop"
                      alt=""
                      className="w-48 h-48 mx-auto mb-4 opacity-80 rounded-2xl"
                    />
                    <p className="text-slate-500 font-medium">
                      {t('noBookings')}
                    </p>
                    <p className="text-slate-400 text-sm mt-1">
                      {t('goToBook')}
                    </p>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {myBookings
                      .sort((a, b) => a.date.localeCompare(b.date))
                      .map((booking) => {
                        const bookingDate = parseISO(booking.date);
                        const isPast = isBefore(bookingDate, today);
                        
                        return (
                          <div
                            key={booking.id}
                            data-testid={`booking-${booking.id}`}
                            className={`rounded-2xl p-4 flex justify-between items-center ${
                              isPast 
                                ? 'bg-slate-100' 
                                : 'bg-gradient-to-br from-blue-50 to-indigo-50'
                            }`}
                          >
                            <div>
                              <p className={`font-bold ${isPast ? 'text-slate-500' : 'text-slate-900'}`}>
                                {t('desk')} {booking.desk_id}
                              </p>
                              <p className={`text-sm ${isPast ? 'text-slate-400' : 'text-slate-600'}`}>
                                {format(bookingDate, 'EEEE d MMMM yyyy', { locale: dateLocale })}
                              </p>
                              {isPast && (
                                <span className="text-xs text-slate-400">{t('past')}</span>
                              )}
                            </div>
                            {!isPast && (
                              <Button
                                variant="ghost"
                                size="icon"
                                data-testid={`cancel-booking-${booking.id}`}
                                onClick={() => handleCancelBooking(booking.id)}
                                className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-full"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            )}
                          </div>
                        );
                      })}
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
