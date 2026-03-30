import React from 'react';
import { cn } from '../lib/utils';

export default function DeskGrid({ 
  desks, 
  bookings, 
  selectedDesk, 
  onDeskClick, 
  isAdmin,
  selectedDates 
}) {
  const getBookingForDesk = (deskId) => {
    return bookings.find(b => b.desk_id === deskId);
  };

  const getDeskStatus = (desk) => {
    if (!desk.is_available) return 'unavailable';
    
    const booking = getBookingForDesk(desk.desk_id);
    if (booking) {
      if (booking.is_mine) return 'my-booking';
      return 'occupied';
    }
    
    if (selectedDesk === desk.desk_id) return 'selected';
    
    return 'available';
  };

  const getDeskClasses = (status) => {
    const baseClass = 'desk-item';
    
    switch (status) {
      case 'available':
        return cn(baseClass, 'desk-available');
      case 'occupied':
        return cn(baseClass, 'desk-occupied');
      case 'unavailable':
        return cn(baseClass, 'desk-unavailable');
      case 'selected':
        return cn(baseClass, 'desk-selected');
      case 'my-booking':
        return cn(baseClass, 'desk-my-booking');
      default:
        return baseClass;
    }
  };

  const canClickDesk = (status) => {
    return status === 'available' || status === 'selected';
  };

  const handleDeskClick = (desk) => {
    const status = getDeskStatus(desk);
    if (canClickDesk(status) && selectedDates.length > 0) {
      onDeskClick(desk.desk_id);
    }
  };

  // Split desks into two rows
  const row1 = desks.filter(d => d.desk_id <= 6);
  const row2 = desks.filter(d => d.desk_id > 6);

  const renderDesk = (desk) => {
    const status = getDeskStatus(desk);
    const booking = getBookingForDesk(desk.desk_id);
    const canClick = canClickDesk(status) && selectedDates.length > 0;

    return (
      <div
        key={desk.desk_id}
        data-testid={`desk-${desk.desk_id}`}
        className={cn(
          getDeskClasses(status),
          !canClick && status === 'available' && 'opacity-60'
        )}
        onClick={() => handleDeskClick(desk)}
        role="button"
        tabIndex={canClick ? 0 : -1}
        aria-label={`Scrivania ${desk.desk_id} - ${status}`}
      >
        <span className="text-2xl font-extrabold">{desk.desk_id}</span>
        
        {status === 'unavailable' && (
          <span className="text-xs mt-1">Non disponibile</span>
        )}
        
        {status === 'occupied' && (
          <span className="text-xs mt-1">
            {isAdmin && booking?.user_name ? booking.user_name : 'Occupata'}
          </span>
        )}
        
        {status === 'my-booking' && (
          <span className="text-xs mt-1">La tua</span>
        )}
        
        {status === 'available' && selectedDates.length === 0 && (
          <span className="text-xs mt-1 opacity-70">Seleziona date</span>
        )}
        
        {status === 'selected' && (
          <span className="text-xs mt-1">Selezionata</span>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Legend */}
      <div className="flex flex-wrap gap-4 justify-center text-sm mb-6">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-emerald-400" />
          <span className="text-slate-600">Disponibile</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-rose-400" />
          <span className="text-slate-600">Occupata</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-blue-500" />
          <span className="text-slate-600">La tua prenotazione</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-indigo-500" />
          <span className="text-slate-600">Selezionata</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-slate-200" style={{backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 2px, rgba(148, 163, 184, 0.3) 2px, rgba(148, 163, 184, 0.3) 4px)'}} />
          <span className="text-slate-600">Non attiva</span>
        </div>
      </div>

      {/* Floor plan container */}
      <div className="bg-slate-100 rounded-3xl p-8 relative">
        {/* Entrance indicator */}
        <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-blue-500 text-white text-xs px-4 py-1 rounded-full font-bold">
          INGRESSO
        </div>

        {/* Row 1 (Desks 1-6) */}
        <div className="flex justify-center gap-2 mb-12">
          {/* Pair 1 */}
          <div className="flex gap-2">
            {row1.slice(0, 2).map(renderDesk)}
          </div>
          {/* Separator */}
          <div className="w-6" />
          {/* Pair 2 */}
          <div className="flex gap-2">
            {row1.slice(2, 4).map(renderDesk)}
          </div>
          {/* Separator */}
          <div className="w-6" />
          {/* Pair 3 */}
          <div className="flex gap-2">
            {row1.slice(4, 6).map(renderDesk)}
          </div>
        </div>

        {/* Walking space indicator */}
        <div className="text-center text-slate-400 text-sm mb-8 border-t border-b border-dashed border-slate-300 py-2">
          Corridoio
        </div>

        {/* Row 2 (Desks 7-12) */}
        <div className="flex justify-center gap-2">
          {/* Pair 4 */}
          <div className="flex gap-2">
            {row2.slice(0, 2).map(renderDesk)}
          </div>
          {/* Separator */}
          <div className="w-6" />
          {/* Pair 5 */}
          <div className="flex gap-2">
            {row2.slice(2, 4).map(renderDesk)}
          </div>
          {/* Separator */}
          <div className="w-6" />
          {/* Pair 6 */}
          <div className="flex gap-2">
            {row2.slice(4, 6).map(renderDesk)}
          </div>
        </div>
      </div>
    </div>
  );
}
