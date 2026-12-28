import { daysInclusive, daysInYear } from './lib/dates.js';

export const CATEGORIES = {
  health: {
    key: 'health',
    label: 'Health',
    icon: 'heart',
    color: '#C8553D',
    soft: '#FBEAE4',
    blurb: 'Body, mind and daily energy',
  },
  finance: {
    key: 'finance',
    label: 'Finance',
    icon: 'wallet',
    color: '#2E7D5B',
    soft: '#E4F3EA',
    blurb: 'Savings, EMIs and money goals',
  },
  education: {
    key: 'education',
    label: 'Education',
    icon: 'graduation-cap',
    color: '#3C6FA5',
    soft: '#E8F0F9',
    blurb: 'Courses, books and skills',
  },
  career: {
    key: 'career',
    label: 'Career',
    icon: 'briefcase',
    color: '#A06A2F',
    soft: '#F7ECDD',
    blurb: 'Work, craft and ambition',
  },
  personal: {
    key: 'personal',
    label: 'Personal',
    icon: 'sparkles',
    color: '#7658A6',
    soft: '#F0EAF9',
    blurb: 'Habits, hobbies and you',
  },
  relationships: {
    key: 'relationships',
    label: 'Relationships',
    icon: 'users',
    color: '#BB5877',
    soft: '#FAE8EF',
    blurb: 'Family, friends and community',
  },
  other: {
    key: 'other',
    label: 'Other',
    icon: 'target',
    color: '#5D6A62',
    soft: '#EDF1ED',
    blurb: 'Anything else that matters',
  },
};

export const CATEGORY_LIST = Object.values(CATEGORIES);

export function categoryMeta(category) {
  return CATEGORIES[category] || CATEGORIES.other;
}

export const ICON_OPTIONS = [
  { key: 'target', label: 'Target' },
  { key: 'droplet', label: 'Water' },
  { key: 'pill', label: 'Supplement' },
  { key: 'dumbbell', label: 'Gym' },
  { key: 'apple', label: 'Nutrition' },
  { key: 'footprints', label: 'Steps / walk' },
  { key: 'book-open', label: 'Reading' },
  { key: 'graduation-cap', label: 'Education' },
  { key: 'wallet', label: 'Wallet' },
  { key: 'piggy-bank', label: 'Savings' },
  { key: 'car', label: 'Car' },
  { key: 'credit-card', label: 'EMI / card' },
  { key: 'trending-up', label: 'Growth' },
  { key: 'briefcase', label: 'Career' },
  { key: 'rocket', label: 'Project' },
  { key: 'sparkles', label: 'Personal' },
  { key: 'heart', label: 'Heart' },
  { key: 'users', label: 'People' },
  { key: 'palette', label: 'Creativity' },
  { key: 'code', label: 'Code' },
  { key: 'music', label: 'Music' },
  { key: 'brain', label: 'Mind' },
  { key: 'coffee', label: 'Routine' },
  { key: 'sun', label: 'Morning' },
  { key: 'moon', label: 'Evening' },
  { key: 'pencil', label: 'Journal' },
  { key: 'languages', label: 'Language' },
  { key: 'bike', label: 'Cycling' },
  { key: 'medal', label: 'Challenge' },
  { key: 'home', label: 'Home' },
  { key: 'gift', label: 'Gift / treat' },
  { key: 'shield', label: 'Protection' },
  { key: 'clock', label: 'Time' },
  { key: 'layers', label: 'Stack' },
];

export const UNIT_SUGGESTIONS = [
  'L',
  'ml',
  'pages',
  'days',
  'times',
  '₹',
  '$',
  '€',
  '£',
  'hours',
  'km',
  'servings',
  'steps',
  'books',
  'courses',
  'calls',
  'projects',
  'sessions',
  'entries',
];

export const CADENCES = [
  { key: 'daily', label: 'Daily', per: 'per day', hint: 'A habit you check in on most days' },
  { key: 'weekly', label: 'Weekly', per: 'per week', hint: 'A weekly rhythm' },
  { key: 'monthly', label: 'Monthly', per: 'per month', hint: 'A monthly commitment' },
  { key: 'flexible', label: 'Flexible', per: 'one-off', hint: 'One-off or whenever it happens' },
];

export function cadenceMeta(key) {
  return CADENCES.find((item) => item.key === key) || CADENCES[3];
}

export function cadenceLabel(key) {
  return cadenceMeta(key).label;
}

export function cadencePer(key) {
  return cadenceMeta(key).per;
}

export const STATUS_META = {
  completed: { label: 'Completed', className: 'completed' },
  ahead: { label: 'Ahead', className: 'ahead' },
  on_track: { label: 'On track', className: 'on-track' },
  behind: { label: 'Behind', className: 'behind' },
  at_risk: { label: 'Off track', className: 'at-risk' },
  upcoming: { label: 'Upcoming', className: 'upcoming' },
  missed: { label: 'Missed', className: 'missed' },
};

export function statusMeta(key) {
  return STATUS_META[key] || STATUS_META.upcoming;
}

/**
 * Templates are resolved against the selected year so daily habits account for leap years.
 */
export const TEMPLATES = [
  {
    id: 'water',
    title: 'Drink 4L water daily',
    description: 'Stay hydrated from morning to night.',
    category: 'health',
    icon: 'droplet',
    mode: 'build',
    dailyTarget: 4,
    unit: 'L',
    cadence: 'daily',
  },
  {
    id: 'multivitamin',
    title: 'Take a multivitamin daily',
    description: 'One small habit, every single day.',
    category: 'health',
    icon: 'pill',
    mode: 'build',
    dailyTarget: 1,
    unit: 'days',
    cadence: 'daily',
  },
  {
    id: 'gym',
    title: 'Go to the gym every day',
    description: 'Show up for yourself — log each gym day.',
    category: 'health',
    icon: 'dumbbell',
    mode: 'build',
    dailyTarget: 1,
    unit: 'days',
    cadence: 'daily',
  },
  {
    id: 'protein',
    title: 'Take protein daily',
    description: 'Hit your daily protein goal without missing a day.',
    category: 'health',
    icon: 'apple',
    mode: 'build',
    dailyTarget: 1,
    unit: 'days',
    cadence: 'daily',
  },
  {
    id: 'read',
    title: 'Read 1,000 pages',
    description: 'Aim for a few pages every day.',
    category: 'education',
    icon: 'book-open',
    mode: 'build',
    targetValue: 1000,
    unit: 'pages',
    cadence: 'daily',
    quickAmount: 10,
  },
  {
    id: 'meditate',
    title: 'Meditate every day',
    description: 'A few quiet minutes, all year long.',
    category: 'personal',
    icon: 'brain',
    mode: 'build',
    dailyTarget: 1,
    unit: 'days',
    cadence: 'daily',
  },
  {
    id: 'save',
    title: 'Save money every month',
    description: 'Set aside a fixed amount each month.',
    category: 'finance',
    icon: 'piggy-bank',
    mode: 'build',
    targetValue: 120000,
    unit: '₹',
    cadence: 'monthly',
  },
  {
    id: 'emi',
    title: 'Pay off my EMI / loan',
    description: 'Log each payment and watch the balance come down.',
    category: 'finance',
    icon: 'credit-card',
    mode: 'reduce',
    targetValue: 120000,
    unit: '₹',
    cadence: 'monthly',
  },
  {
    id: 'car',
    title: 'Car fund',
    description: 'A dedicated fund for your next car.',
    category: 'finance',
    icon: 'car',
    mode: 'build',
    targetValue: 600000,
    unit: '₹',
    cadence: 'monthly',
  },
  {
    id: 'courses',
    title: 'Complete online courses',
    description: 'Count one check-in each time you finish a course.',
    category: 'education',
    icon: 'graduation-cap',
    mode: 'build',
    targetValue: 4,
    unit: 'courses',
    cadence: 'flexible',
    quickAmount: 1,
  },
  {
    id: 'family',
    title: 'Call family every week',
    description: 'A weekly check-in with the people who matter.',
    category: 'relationships',
    icon: 'users',
    mode: 'build',
    targetValue: 52,
    unit: 'calls',
    cadence: 'weekly',
  },
  {
    id: 'projects',
    title: 'Ship side projects',
    description: 'Finish and launch projects that matter to you.',
    category: 'career',
    icon: 'rocket',
    mode: 'build',
    targetValue: 3,
    unit: 'projects',
    cadence: 'flexible',
    quickAmount: 1,
  },
];

export const POPULAR_TEMPLATE_IDS = ['water', 'gym', 'read', 'save', 'emi', 'courses'];

export function resolveTemplate(template, year) {
  if (!template) return null;
  const targetValue = template.dailyTarget
    ? Math.round(template.dailyTarget * daysInYear(year) * 10000) / 10000
    : template.targetValue;
  return {
    ...template,
    targetValue,
    quickAmount: template.quickAmount ?? null,
    startDate: `${year}-01-01`,
    endDate: `${year}-12-31`,
  };
}

export function templateSummary(template, year) {
  const resolved = resolveTemplate(template, year);
  const per = cadencePer(resolved.cadence);
  return `${resolved.targetValue.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${resolved.unit} · ${per}`;
}

/** Mirror of the server's auto quick-log calculation. */
export function calendarMonths(startDate, endDate) {
  const [sy, sm] = startDate.split('-').map(Number);
  const [ey, em] = endDate.split('-').map(Number);
  return Math.max(1, (ey - sy) * 12 + (em - sm) + 1);
}

export function suggestQuickAmount({ targetValue, cadence, startDate, endDate }) {
  const target = Number(targetValue);
  if (!Number.isFinite(target) || target <= 0) return 0;
  if (!startDate || !endDate || startDate > endDate) return target;
  const days = Math.max(1, daysInclusive(startDate, endDate));
  let periods = 1;
  if (cadence === 'daily') periods = days;
  else if (cadence === 'weekly') periods = Math.max(1, days / 7);
  else if (cadence === 'monthly') periods = calendarMonths(startDate, endDate);
  const quick = Math.max(target / periods, 0.0001);
  return Math.round((quick + Number.EPSILON) * 10000) / 10000;
}
