import type { Station } from '../types';

// New Delhi is in yellow.ts, Dwarka Sector 21 in blue.ts.
export const airportStations: Station[] = [
  { id: 'shivaji-stadium', name: 'Shivaji Stadium', lat: 28.6288, lng: 77.2114, lineIds: ['airport'], isInterchange: false, phase: '2', status: 'operational' },
  { id: 'dhaula-kuan', name: 'Dhaula Kuan', lat: 28.5921, lng: 77.1615, lineIds: ['airport'], isInterchange: false, phase: '2', status: 'operational' },
  { id: 'delhi-aerocity', name: 'Delhi Aerocity', lat: 28.548, lng: 77.1182, lineIds: ['airport'], isInterchange: false, phase: '2', status: 'operational', notes: 'Golden Line interchange under construction.' },
  { id: 'igi-airport-t3', name: 'IGI Airport T3', lat: 28.5573, lng: 77.0869, lineIds: ['airport'], isInterchange: false, phase: '2', status: 'operational' },
  { id: 'yashobhoomi-dwarka-sector-25', name: 'Yashobhoomi Dwarka Sector 25', lat: 28.5508, lng: 77.0453, lineIds: ['airport'], isInterchange: false, phase: '2', status: 'operational' },
];
