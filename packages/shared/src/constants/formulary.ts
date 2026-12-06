import type { MealTiming } from '../types';

export interface DentalMedicineTemplate {
  id: string;
  medicineName: string;
  category: 'Antibiotics' | 'Analgesics' | 'Anti-Inflammatory' | 'Mouthwash & Topical' | 'Gastro & Supplements';
  defaultDosage: string;
  dosageOptions: string[];
  defaultFrequency: string;
  defaultDurationDays: number;
  defaultMealTiming: MealTiming;
  note: string;
}

export const DENTAL_MEDICINE_CATEGORIES = [
  'All',
  'Antibiotics',
  'Analgesics',
  'Anti-Inflammatory',
  'Mouthwash & Topical',
  'Gastro & Supplements',
] as const;

export const FREQUENCY_OPTIONS = ['1-0-0', '1-0-1', '1-1-1', '0-0-1', 'SOS'] as const;

export const DENTAL_MEDICINE_FORMULARY: DentalMedicineTemplate[] = [
  {
    id: 'amox-clav',
    medicineName: 'Amoxicillin + Clavulanate',
    category: 'Antibiotics',
    defaultDosage: '625mg',
    dosageOptions: ['375mg', '625mg'],
    defaultFrequency: '1-0-1',
    defaultDurationDays: 5,
    defaultMealTiming: 'AFTER_FOOD',
    note: 'Avoid in penicillin allergy',
  },
  {
    id: 'azithro',
    medicineName: 'Azithromycin',
    category: 'Antibiotics',
    defaultDosage: '500mg',
    dosageOptions: ['250mg', '500mg'],
    defaultFrequency: '1-0-0',
    defaultDurationDays: 3,
    defaultMealTiming: 'AFTER_FOOD',
    note: 'Penicillin-safe macrolide option',
  },
  {
    id: 'metro',
    medicineName: 'Metronidazole',
    category: 'Antibiotics',
    defaultDosage: '400mg',
    dosageOptions: ['200mg', '400mg'],
    defaultFrequency: '1-1-1',
    defaultDurationDays: 5,
    defaultMealTiming: 'AFTER_FOOD',
    note: 'Anaerobic coverage; avoid alcohol',
  },
  {
    id: 'clinda',
    medicineName: 'Clindamycin',
    category: 'Antibiotics',
    defaultDosage: '300mg',
    dosageOptions: ['150mg', '300mg'],
    defaultFrequency: '1-0-1',
    defaultDurationDays: 5,
    defaultMealTiming: 'AFTER_FOOD',
    note: 'For severe odontogenic infections',
  },
  {
    id: 'ketorol',
    medicineName: 'Ketorolac Tromethamine',
    category: 'Analgesics',
    defaultDosage: '10mg',
    dosageOptions: ['10mg', '20mg'],
    defaultFrequency: '1-0-1',
    defaultDurationDays: 3,
    defaultMealTiming: 'AFTER_FOOD',
    note: 'Short-term acute dental pain',
  },
  {
    id: 'aceclo-para',
    medicineName: 'Aceclofenac + Paracetamol',
    category: 'Analgesics',
    defaultDosage: '100mg / 325mg',
    dosageOptions: ['100mg / 325mg'],
    defaultFrequency: '1-0-1',
    defaultDurationDays: 5,
    defaultMealTiming: 'AFTER_FOOD',
    note: 'Post-extraction & RCT analgesia',
  },
  {
    id: 'ibuprofen',
    medicineName: 'Ibuprofen',
    category: 'Analgesics',
    defaultDosage: '400mg',
    dosageOptions: ['400mg', '600mg'],
    defaultFrequency: '1-0-1',
    defaultDurationDays: 3,
    defaultMealTiming: 'AFTER_FOOD',
    note: 'Take with food',
  },
  {
    id: 'serratio',
    medicineName: 'Trypsin + Chymotrypsin',
    category: 'Anti-Inflammatory',
    defaultDosage: '100,000 AU',
    dosageOptions: ['100,000 AU'],
    defaultFrequency: '1-0-1',
    defaultDurationDays: 5,
    defaultMealTiming: 'BEFORE_FOOD',
    note: 'Reduces post-surgical edema',
  },
  {
    id: 'chx-rinse',
    medicineName: 'Chlorhexidine Gluconate 0.2% Mouthwash',
    category: 'Mouthwash & Topical',
    defaultDosage: '10ml',
    dosageOptions: ['10ml', '15ml'],
    defaultFrequency: '1-0-1',
    defaultDurationDays: 7,
    defaultMealTiming: 'AFTER_FOOD',
    note: 'Swish 30s and spit; do not swallow',
  },
  {
    id: 'benzocaine-gel',
    medicineName: 'Benzocaine + Choline Salicylate Gel',
    category: 'Mouthwash & Topical',
    defaultDosage: 'Pea-sized',
    dosageOptions: ['Pea-sized'],
    defaultFrequency: '1-1-1',
    defaultDurationDays: 5,
    defaultMealTiming: 'BEFORE_FOOD',
    note: 'Topical ulcer / mucosal relief',
  },
  {
    id: 'panto',
    medicineName: 'Pantoprazole',
    category: 'Gastro & Supplements',
    defaultDosage: '40mg',
    dosageOptions: ['20mg', '40mg'],
    defaultFrequency: '1-0-0',
    defaultDurationDays: 5,
    defaultMealTiming: 'BEFORE_FOOD',
    note: 'Gastric protection with NSAIDs',
  },
  {
    id: 'vit-b',
    medicineName: 'B-Complex + Vitamin C',
    category: 'Gastro & Supplements',
    defaultDosage: '1 Tab',
    dosageOptions: ['1 Tab'],
    defaultFrequency: '1-0-0',
    defaultDurationDays: 10,
    defaultMealTiming: 'AFTER_FOOD',
    note: 'Supports mucosal healing',
  },
];
