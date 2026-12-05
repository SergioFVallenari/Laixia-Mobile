import type { CalendarResponse } from '../types/calendar';
import { dateRange } from '../utils/calendar';

const days = dateRange('2026-10-26', '2026-12-06');

export const demoCalendar: CalendarResponse = {
  data: {
    from: '2026-10-26',
    to: '2026-12-06',
    days,
    rooms: [{
      id: 4, number: '1', name: 'test', capacity: 2,
      maxExtraBeds: 0, typeName: 'test',
      cells: days.map(() => ({ status: 'AVAILABLE', reservations: [] })),
    }],
  },
};
