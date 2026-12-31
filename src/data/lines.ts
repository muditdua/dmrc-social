import type { Line } from './types';

// Aqua, Golden and planned-corridor colours are placeholders.
export const lines: Line[] = [
  { id: 'red', name: 'Red Line', color: '#c0282c', operator: 'DMRC', phase: '1', status: 'operational' },
  { id: 'yellow', name: 'Yellow Line', color: '#f6d71a', operator: 'DMRC', phase: '1', status: 'operational' },
  { id: 'blue', name: 'Blue Line', color: '#3b76c0', operator: 'DMRC', phase: '1', status: 'operational' },
  { id: 'green', name: 'Green Line', color: '#54ab55', operator: 'DMRC', phase: '2', status: 'operational' },
  { id: 'violet', name: 'Violet Line', color: '#8115ff', operator: 'DMRC', phase: '2', status: 'operational' },
  { id: 'pink', name: 'Pink Line', color: '#ed91c9', operator: 'DMRC', phase: '3', status: 'operational' },
  { id: 'magenta', name: 'Magenta Line', color: '#f300f3', operator: 'DMRC', phase: '3', status: 'operational' },
  { id: 'grey', name: 'Grey Line', color: '#808080', operator: 'DMRC', phase: '3', status: 'operational' },
  { id: 'airport', name: 'Airport Express', color: '#f46808', operator: 'DMRC', phase: '2', status: 'operational' },
  { id: 'aqua', name: 'Aqua Line', color: '#00b5c8', operator: 'NMRC', phase: 'NMRC', status: 'operational' },
  { id: 'rapid', name: 'Rapid Metro Gurugram', color: '#0f9d8a', operator: 'DMRC', phase: 'RMG', status: 'operational' },
  { id: 'golden', name: 'Golden Line', color: '#b8860b', operator: 'DMRC', phase: '4', status: 'under_construction' },
  { id: 'lajpat-saket', name: 'Lajpat Nagar – Saket G Block', color: '#8d6e63', operator: 'DMRC', phase: '4', status: 'planned' },
  { id: 'inderlok-indraprastha', name: 'Inderlok – Indraprastha', color: '#2e7d32', operator: 'DMRC', phase: '4', status: 'planned' },
];
