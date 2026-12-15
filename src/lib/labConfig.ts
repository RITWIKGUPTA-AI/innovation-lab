import { LabSection, LabSettings, TimeSlot } from '../types/lab';

export const LAB_HERO_IMAGE = '/src/assets/images/lab_hero_facility_1796358102883.jpg';
export const AUTH_BG_IMAGE = '/assets/aistudio/image_a54a35fa.png';

export const DEFAULT_SECTIONS: LabSection[] = [
  {
    id: 'robotics',
    shortName: 'Robotics',
    name: 'Robotics Bay',
    description: 'Soldering, ROS2 rigs & servo benches',
    totalSeats: 20,
    freeSeats: 20,
    seatPrefix: 'R',
    status: 'Open',
    supervisor: 'Robo Station Lead',
    equipment: [
      '6x ROS2 Mobile Manipulator Rigs',
      '10x Hakko FX-888D Soldering Stations',
      '4x Dynamixel Servo Test Benches',
      'Oscilloscopes & Logic Analyzers',
    ],
    imageUrl: '/src/assets/images/bay_robotics_1796358102631.jpg',
  },
  {
    id: 'drone',
    shortName: 'Drone',
    name: 'Drone Flight Cage',
    description: 'Indoor flight cage & telemetry bench',
    totalSeats: 12,
    freeSeats: 12,
    seatPrefix: 'D',
    status: 'Open',
    supervisor: 'Drone Dock Lead',
    equipment: [
      '12m x 8m Netted Indoor Flight Arena',
      '4x Pixhawk 6X Telemetry Stations',
      'LiPo Balance Charging Vault',
      'Motion Capture Calibration Array',
    ],
    imageUrl: '/src/assets/images/bay_drone_1796358103891.jpg',
  },
  {
    id: 'ai',
    shortName: 'AI',
    name: 'AI Compute Lab',
    description: 'GPU workstations & vision cluster',
    totalSeats: 16,
    freeSeats: 16,
    seatPrefix: 'A',
    status: 'Open',
    supervisor: 'AI Zone Lead',
    equipment: [
      '16x Dual RTX 4090 Workstations',
      'Jetson Orin Nano Edge Vision Kits',
      'Stereo Depth Camera Calibration Rig',
      '10GbE Local Dataset NAS',
    ],
    imageUrl: '/src/assets/images/bay_ai_compute_1796358103844.jpg',
  },
];

export const DEFAULT_TIME_SLOTS: TimeSlot[] = [
  {
    id: 'slot-1',
    label: '09:00 AM – 11:00 AM',
    startTime: '09:00',
    endTime: '11:00',
    enabled: true,
    defaultCapacity: 20,
    seatsLeftBySection: { robotics: 20, drone: 12, ai: 16 },
  },
  {
    id: 'slot-2',
    label: '11:30 AM – 01:30 PM',
    startTime: '11:30',
    endTime: '13:30',
    enabled: true,
    defaultCapacity: 20,
    seatsLeftBySection: { robotics: 20, drone: 12, ai: 16 },
  },
  {
    id: 'slot-3',
    label: '02:00 PM – 04:00 PM',
    startTime: '14:00',
    endTime: '16:00',
    enabled: true,
    defaultCapacity: 20,
    seatsLeftBySection: { robotics: 20, drone: 12, ai: 16 },
  },
  {
    id: 'slot-4',
    label: '04:30 PM – 06:30 PM',
    startTime: '16:30',
    endTime: '18:30',
    enabled: true,
    defaultCapacity: 20,
    seatsLeftBySection: { robotics: 20, drone: 12, ai: 16 },
  },
];

export const DEFAULT_LAB_SETTINGS: LabSettings = {
  labName: 'InnoLab',
  institutionName: 'Engineering Innovation Center',
  geofenceRadiusMeters: 15,
  latitude: 28.4595,
  longitude: 77.0266,
  locationConfigured: false,
  checkInWindowMinutes: 15,
  maxActiveBookingsPerStudent: 1,
  advanceBookingDays: 7,
  autoNoShowCutoffMinutes: 20,
  requirePinForLogin: false,
  allowManualOverride: true,
};
