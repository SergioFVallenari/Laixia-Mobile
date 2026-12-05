export interface Reservation {
  [key: string]: unknown;
}

export interface CalendarCell {
  status: string;
  reservations: Reservation[];
}

export interface Room {
  id: number;
  number: string;
  name: string;
  capacity: number;
  maxExtraBeds: number;
  typeName: string;
  cells: CalendarCell[];
}

export interface CalendarData {
  from: string;
  to: string;
  days: string[];
  rooms: Room[];
}

export interface CalendarResponse {
  data: CalendarData;
}
