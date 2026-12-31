import type { Station } from '../types';

// Inderlok side west to Brigadier Hoshiar Singh, then the Kirti Nagar branch station.
// Inderlok is in red.ts, Kirti Nagar in blue.ts.
export const greenStations: Station[] = [
  { id: 'ashok-park-main', name: 'Ashok Park Main', lat: 28.6716, lng: 77.1552, lineIds: ['green'], isInterchange: true, phase: '2', status: 'operational' },
  { id: 'punjabi-bagh', name: 'Punjabi Bagh', lat: 28.6729, lng: 77.1439, lineIds: ['green'], isInterchange: false, phase: '2', status: 'operational' },
  { id: 'punjabi-bagh-west', name: 'Punjabi Bagh West', lat: 28.6728, lng: 77.1364, lineIds: ['green', 'pink'], isInterchange: true, phase: '2', status: 'operational' },
  { id: 'shivaji-park', name: 'Shivaji Park', lat: 28.6749, lng: 77.1284, lineIds: ['green'], isInterchange: false, phase: '2', status: 'operational' },
  { id: 'madipur', name: 'Madipur', lat: 28.6763, lng: 77.1176, lineIds: ['green'], isInterchange: false, phase: '2', status: 'operational' },
  { id: 'paschim-vihar-east', name: 'Paschim Vihar East', lat: 28.6773, lng: 77.1101, lineIds: ['green'], isInterchange: false, phase: '2', status: 'operational' },
  { id: 'paschim-vihar-west', name: 'Paschim Vihar West', lat: 28.6788, lng: 77.0995, lineIds: ['green'], isInterchange: false, phase: '2', status: 'operational' },
  { id: 'peeragarhi', name: 'Peeragarhi', lat: 28.6799, lng: 77.091, lineIds: ['green'], isInterchange: false, phase: '2', status: 'operational', notes: 'Magenta interchange under construction.' },
  { id: 'udyog-nagar', name: 'Udyog Nagar', lat: 28.6811, lng: 77.0788, lineIds: ['green'], isInterchange: false, phase: '2', status: 'operational' },
  { id: 'maharaja-surajmal-stadium', name: 'Maharaja Surajmal Stadium', lat: 28.6818, lng: 77.0718, lineIds: ['green'], isInterchange: false, phase: '2', status: 'operational' },
  { id: 'nangloi', name: 'Nangloi', lat: 28.682, lng: 77.0617, lineIds: ['green'], isInterchange: false, phase: '2', status: 'operational' },
  { id: 'nangloi-railway-station', name: 'Nangloi Railway Station', lat: 28.6821, lng: 77.054, lineIds: ['green'], isInterchange: false, phase: '2', status: 'operational' },
  { id: 'rajdhani-park', name: 'Rajdhani Park', lat: 28.6823, lng: 77.0418, lineIds: ['green'], isInterchange: false, phase: '2', status: 'operational' },
  { id: 'mundka', name: 'Mundka', lat: 28.6824, lng: 77.0282, lineIds: ['green'], isInterchange: false, phase: '2', status: 'operational' },
  { id: 'mundka-industrial-area-mia', name: 'Mundka Industrial Area (MIA)', lat: 28.6823, lng: 77.0147, lineIds: ['green'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'ghevra', name: 'Ghevra', lat: 28.6854, lng: 76.995, lineIds: ['green'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'tikri-kalan', name: 'Tikri Kalan', lat: 28.6869, lng: 76.9751, lineIds: ['green'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'tikri-border', name: 'Tikri Border', lat: 28.6882, lng: 76.9621, lineIds: ['green'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'pandit-shree-ram-sharma', name: 'Pandit Shree Ram Sharma', lat: 28.6892, lng: 76.949, lineIds: ['green'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'bahadurgarh-city', name: 'Bahadurgarh City', lat: 28.6907, lng: 76.9352, lineIds: ['green'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'brigadier-hoshiar-singh', name: 'Brigadier Hoshiar Singh', lat: 28.6974, lng: 76.9187, lineIds: ['green'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'satguru-ram-singh-marg', name: 'Satguru Ram Singh Marg', lat: 28.6621, lng: 77.1555, lineIds: ['green'], isInterchange: false, phase: '2', status: 'operational' },
];
