export type Status = 'operational' | 'under_construction' | 'planned';
export type Phase = '1' | '2' | '3' | '4' | '5A' | 'NMRC' | 'RMG';
export type Operator = 'DMRC' | 'NMRC';
export type LineId =
  | 'red' | 'yellow' | 'blue' | 'green' | 'violet' | 'pink' | 'magenta'
  | 'grey' | 'airport' | 'aqua' | 'rapid' | 'golden' | 'lajpat-saket' | 'inderlok-indraprastha';

export interface Line {
  id: LineId; name: string; color: string;
  operator: Operator; phase: Phase; status: Status;
}

export interface Station {
  id: string; name: string; lat: number; lng: number;
  lineIds: LineId[]; isInterchange: boolean;
  phase: Phase; status: Status;
  openedDate?: string; notes?: string;
}

export interface Edge {
  from: string; to: string; lineId: LineId | 'walk';
  timeMinutes: number; distanceKm: number; status: Status;
  branch?: boolean;
  oneWay?: boolean; // travel only from → to
}
