import type { Station } from './types';
import { greenStations } from './stations/green';
import { magentaStations } from './stations/magenta';
import { pinkStations } from './stations/pink';
import { greyStations } from './stations/grey';
import { airportStations } from './stations/airport';
import { aquaStations } from './stations/aqua';
import { phase4Stations } from './stations/phase4';
import { plannedStations } from './stations/planned';
import { rapidStations } from './stations/rapid';
import { redStations } from './stations/red';
import { blueStations } from './stations/blue';
import { violetStations } from './stations/violet';
import { yellowStations } from './stations/yellow';

export const stations: Station[] = [...redStations, ...yellowStations, ...blueStations, ...greenStations, ...violetStations, ...pinkStations, ...magentaStations, ...greyStations, ...airportStations, ...aquaStations, ...phase4Stations, ...plannedStations, ...rapidStations];
