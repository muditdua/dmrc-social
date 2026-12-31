import type { Station } from '../types';

// Two separate operational sections: Botanical Garden - Krishna Park Extension,
// then Deepali Chowk - Majlis Park. Interchanges shared with other lines are
// defined in their files. No edge joins Krishna Park Extension to Deepali Chowk.
export const magentaStations: Station[] = [
  { id: 'okhla-bird-sanctuary', name: 'Okhla Bird Sanctuary', lat: 28.553, lng: 77.3202, lineIds: ['magenta'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'kalindi-kunj', name: 'Kalindi Kunj', lat: 28.543, lng: 77.3097, lineIds: ['magenta'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'jasola-vihar-shaheen-bagh', name: 'Jasola Vihar Shaheen Bagh', lat: 28.5462, lng: 77.2943, lineIds: ['magenta'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'okhla-vihar', name: 'Okhla Vihar', lat: 28.5615, lng: 77.292, lineIds: ['magenta'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'jamia-millia-islamia', name: 'Jamia Millia Islamia', lat: 28.5627, lng: 77.2858, lineIds: ['magenta'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'sukhdev-vihar', name: 'Sukhdev Vihar', lat: 28.5596, lng: 77.2734, lineIds: ['magenta'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'okhla-nsic', name: 'Okhla NSIC', lat: 28.5544, lng: 77.2649, lineIds: ['magenta'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'nehru-enclave', name: 'Nehru Enclave', lat: 28.5459, lng: 77.2512, lineIds: ['magenta'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'greater-kailash', name: 'Greater Kailash', lat: 28.5431, lng: 77.2411, lineIds: ['magenta'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'chirag-delhi', name: 'Chirag Delhi', lat: 28.541, lng: 77.2305, lineIds: ['magenta'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'panchsheel-park', name: 'Panchsheel Park', lat: 28.5423, lng: 77.2185, lineIds: ['magenta'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'iit-delhi', name: 'IIT Delhi', lat: 28.5472, lng: 77.1916, lineIds: ['magenta'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'r-k-puram', name: 'R.K. Puram', lat: 28.5503, lng: 77.1851, lineIds: ['magenta'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'munirka', name: 'Munirka', lat: 28.5568, lng: 77.172, lineIds: ['magenta'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'vasant-vihar', name: 'Vasant Vihar', lat: 28.5581, lng: 77.1603, lineIds: ['magenta'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'shankar-vihar', name: 'Shankar Vihar', lat: 28.5608, lng: 77.1382, lineIds: ['magenta'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'terminal-1-igi-airport', name: 'Terminal 1 - IGI Airport', lat: 28.5648, lng: 77.1221, lineIds: ['magenta'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'sadar-bazar-cantonment', name: 'Sadar Bazar Cantonment', lat: 28.5765, lng: 77.1115, lineIds: ['magenta'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'palam', name: 'Palam', lat: 28.589, lng: 77.0806, lineIds: ['magenta'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'dashrathpuri', name: 'Dashrathpuri', lat: 28.6024, lng: 77.0803, lineIds: ['magenta'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'dabri-mor-janakpuri-south', name: 'Dabri Mor - Janakpuri South', lat: 28.6155, lng: 77.0825, lineIds: ['magenta'], isInterchange: false, phase: '3', status: 'operational' },
  { id: 'krishna-park-extension', name: 'Krishna Park Extension', lat: 28.6362, lng: 77.0734, lineIds: ['magenta'], isInterchange: false, phase: '4', status: 'operational', openedDate: '2025-01-05', notes: 'Map position is approximate.' },
  { id: 'deepali-chowk', name: 'Deepali Chowk', lat: 28.698, lng: 77.1181, lineIds: ['magenta'], isInterchange: false, phase: '4', status: 'operational', openedDate: '2026-03-08' },
  { id: 'uttari-pitampura-prashant-vihar', name: 'Uttari Pitampura - Prashant Vihar', lat: 28.7132, lng: 77.1388, lineIds: ['magenta'], isInterchange: false, phase: '4', status: 'operational', openedDate: '2026-03-08' },
  { id: 'haiderpur-village', name: 'Haiderpur Village', lat: 28.7238, lng: 77.1437, lineIds: ['magenta'], isInterchange: false, phase: '4', status: 'operational', openedDate: '2026-03-08' },
  { id: 'bhalaswa', name: 'Bhalaswa', lat: 28.7369, lng: 77.168, lineIds: ['magenta'], isInterchange: false, phase: '4', status: 'operational', openedDate: '2026-03-08' },
];
