export type DentitionType = 'ADULT' | 'PRIMARY';

export type ToothCondition =
  | 'HEALTHY'
  | 'DENTAL_CARIES'
  | 'MISSING_TEETH'
  | 'TOOTH_EXTRACTION'
  | 'ROOT_CANAL_TREATMENT'
  | 'DENTAL_FILLING'
  | 'CROWN_AND_BRIDGE'
  | 'TOOTH_FRACTURE'
  | 'GUM_PROBLEMS'
  | 'IMPLANT'
  | 'OTHER';

export interface ToothConditionMeta {
  code: ToothCondition;
  label: string;
  shortLabel: string;
  color: string;
  bgTint: string;
}

export const TOOTH_CONDITIONS: Record<ToothCondition, ToothConditionMeta> = {
  HEALTHY: { code: 'HEALTHY', label: 'Healthy', shortLabel: 'OK', color: '#64748B', bgTint: '#F1F5F9' },
  DENTAL_CARIES: { code: 'DENTAL_CARIES', label: 'Dental Caries', shortLabel: 'CAR', color: '#EF4444', bgTint: '#FEE2E2' },
  MISSING_TEETH: { code: 'MISSING_TEETH', label: 'Missing Teeth', shortLabel: 'MIS', color: '#475569', bgTint: '#E2E8F0' },
  TOOTH_EXTRACTION: { code: 'TOOTH_EXTRACTION', label: 'Tooth Extraction', shortLabel: 'EXT', color: '#991B1B', bgTint: '#FECACA' },
  ROOT_CANAL_TREATMENT: { code: 'ROOT_CANAL_TREATMENT', label: 'Root Canal Treatment', shortLabel: 'RCT', color: '#8B5CF6', bgTint: '#EDE9FE' },
  DENTAL_FILLING: { code: 'DENTAL_FILLING', label: 'Dental Filling', shortLabel: 'FIL', color: '#3B82F6', bgTint: '#DBEAFE' },
  CROWN_AND_BRIDGE: { code: 'CROWN_AND_BRIDGE', label: 'Crown and Bridge', shortLabel: 'CRN', color: '#D97706', bgTint: '#FEF3C7' },
  TOOTH_FRACTURE: { code: 'TOOTH_FRACTURE', label: 'Tooth Fracture', shortLabel: 'FRC', color: '#EC4899', bgTint: '#FCE7F3' },
  GUM_PROBLEMS: { code: 'GUM_PROBLEMS', label: 'Gum Problems', shortLabel: 'GUM', color: '#0D9488', bgTint: '#CCFBF1' },
  IMPLANT: { code: 'IMPLANT', label: 'Implant', shortLabel: 'IMP', color: '#0284C7', bgTint: '#E0F2FE' },
  OTHER: { code: 'OTHER', label: 'Other Dental Conditions', shortLabel: 'OTH', color: '#6366F1', bgTint: '#E0E7FF' },
};

export const TOOTH_CONDITION_LIST: ToothConditionMeta[] = Object.values(TOOTH_CONDITIONS);

export interface ToothDescriptor {
  number: string;
  name: string;
  arch: 'UPPER' | 'LOWER';
  quadrant: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  dentition: DentitionType;
}

export const ADULT_UPPER_TEETH: ToothDescriptor[] = [
  { number: '18', name: 'UR 3rd Molar', arch: 'UPPER', quadrant: 1, dentition: 'ADULT' },
  { number: '17', name: 'UR 2nd Molar', arch: 'UPPER', quadrant: 1, dentition: 'ADULT' },
  { number: '16', name: 'UR 1st Molar', arch: 'UPPER', quadrant: 1, dentition: 'ADULT' },
  { number: '15', name: 'UR 2nd Premolar', arch: 'UPPER', quadrant: 1, dentition: 'ADULT' },
  { number: '14', name: 'UR 1st Premolar', arch: 'UPPER', quadrant: 1, dentition: 'ADULT' },
  { number: '13', name: 'UR Canine', arch: 'UPPER', quadrant: 1, dentition: 'ADULT' },
  { number: '12', name: 'UR Lateral Incisor', arch: 'UPPER', quadrant: 1, dentition: 'ADULT' },
  { number: '11', name: 'UR Central Incisor', arch: 'UPPER', quadrant: 1, dentition: 'ADULT' },
  { number: '21', name: 'UL Central Incisor', arch: 'UPPER', quadrant: 2, dentition: 'ADULT' },
  { number: '22', name: 'UL Lateral Incisor', arch: 'UPPER', quadrant: 2, dentition: 'ADULT' },
  { number: '23', name: 'UL Canine', arch: 'UPPER', quadrant: 2, dentition: 'ADULT' },
  { number: '24', name: 'UL 1st Premolar', arch: 'UPPER', quadrant: 2, dentition: 'ADULT' },
  { number: '25', name: 'UL 2nd Premolar', arch: 'UPPER', quadrant: 2, dentition: 'ADULT' },
  { number: '26', name: 'UL 1st Molar', arch: 'UPPER', quadrant: 2, dentition: 'ADULT' },
  { number: '27', name: 'UL 2nd Molar', arch: 'UPPER', quadrant: 2, dentition: 'ADULT' },
  { number: '28', name: 'UL 3rd Molar', arch: 'UPPER', quadrant: 2, dentition: 'ADULT' },
];

export const ADULT_LOWER_TEETH: ToothDescriptor[] = [
  { number: '48', name: 'LR 3rd Molar', arch: 'LOWER', quadrant: 4, dentition: 'ADULT' },
  { number: '47', name: 'LR 2nd Molar', arch: 'LOWER', quadrant: 4, dentition: 'ADULT' },
  { number: '46', name: 'LR 1st Molar', arch: 'LOWER', quadrant: 4, dentition: 'ADULT' },
  { number: '45', name: 'LR 2nd Premolar', arch: 'LOWER', quadrant: 4, dentition: 'ADULT' },
  { number: '44', name: 'LR 1st Premolar', arch: 'LOWER', quadrant: 4, dentition: 'ADULT' },
  { number: '43', name: 'LR Canine', arch: 'LOWER', quadrant: 4, dentition: 'ADULT' },
  { number: '42', name: 'LR Lateral Incisor', arch: 'LOWER', quadrant: 4, dentition: 'ADULT' },
  { number: '41', name: 'LR Central Incisor', arch: 'LOWER', quadrant: 4, dentition: 'ADULT' },
  { number: '31', name: 'LL Central Incisor', arch: 'LOWER', quadrant: 3, dentition: 'ADULT' },
  { number: '32', name: 'LL Lateral Incisor', arch: 'LOWER', quadrant: 3, dentition: 'ADULT' },
  { number: '33', name: 'LL Canine', arch: 'LOWER', quadrant: 3, dentition: 'ADULT' },
  { number: '34', name: 'LL 1st Premolar', arch: 'LOWER', quadrant: 3, dentition: 'ADULT' },
  { number: '35', name: 'LL 2nd Premolar', arch: 'LOWER', quadrant: 3, dentition: 'ADULT' },
  { number: '36', name: 'LL 1st Molar', arch: 'LOWER', quadrant: 3, dentition: 'ADULT' },
  { number: '37', name: 'LL 2nd Molar', arch: 'LOWER', quadrant: 3, dentition: 'ADULT' },
  { number: '38', name: 'LL 3rd Molar', arch: 'LOWER', quadrant: 3, dentition: 'ADULT' },
];

export const PRIMARY_UPPER_TEETH: ToothDescriptor[] = [
  { number: '55', name: 'UR 2nd Primary Molar', arch: 'UPPER', quadrant: 5, dentition: 'PRIMARY' },
  { number: '54', name: 'UR 1st Primary Molar', arch: 'UPPER', quadrant: 5, dentition: 'PRIMARY' },
  { number: '53', name: 'UR Primary Canine', arch: 'UPPER', quadrant: 5, dentition: 'PRIMARY' },
  { number: '52', name: 'UR Primary Lateral', arch: 'UPPER', quadrant: 5, dentition: 'PRIMARY' },
  { number: '51', name: 'UR Primary Central', arch: 'UPPER', quadrant: 5, dentition: 'PRIMARY' },
  { number: '61', name: 'UL Primary Central', arch: 'UPPER', quadrant: 6, dentition: 'PRIMARY' },
  { number: '62', name: 'UL Primary Lateral', arch: 'UPPER', quadrant: 6, dentition: 'PRIMARY' },
  { number: '63', name: 'UL Primary Canine', arch: 'UPPER', quadrant: 6, dentition: 'PRIMARY' },
  { number: '64', name: 'UL 1st Primary Molar', arch: 'UPPER', quadrant: 6, dentition: 'PRIMARY' },
  { number: '65', name: 'UL 2nd Primary Molar', arch: 'UPPER', quadrant: 6, dentition: 'PRIMARY' },
];

export const PRIMARY_LOWER_TEETH: ToothDescriptor[] = [
  { number: '85', name: 'LR 2nd Primary Molar', arch: 'LOWER', quadrant: 8, dentition: 'PRIMARY' },
  { number: '84', name: 'LR 1st Primary Molar', arch: 'LOWER', quadrant: 8, dentition: 'PRIMARY' },
  { number: '83', name: 'LR Primary Canine', arch: 'LOWER', quadrant: 8, dentition: 'PRIMARY' },
  { number: '82', name: 'LR Primary Lateral', arch: 'LOWER', quadrant: 8, dentition: 'PRIMARY' },
  { number: '81', name: 'LR Primary Central', arch: 'LOWER', quadrant: 8, dentition: 'PRIMARY' },
  { number: '71', name: 'LL Primary Central', arch: 'LOWER', quadrant: 7, dentition: 'PRIMARY' },
  { number: '72', name: 'LL Primary Lateral', arch: 'LOWER', quadrant: 7, dentition: 'PRIMARY' },
  { number: '73', name: 'LL Primary Canine', arch: 'LOWER', quadrant: 7, dentition: 'PRIMARY' },
  { number: '74', name: 'LL 1st Primary Molar', arch: 'LOWER', quadrant: 7, dentition: 'PRIMARY' },
  { number: '75', name: 'LL 2nd Primary Molar', arch: 'LOWER', quadrant: 7, dentition: 'PRIMARY' },
];

export const ALL_ADULT_TEETH = [...ADULT_UPPER_TEETH, ...ADULT_LOWER_TEETH];
export const ALL_PRIMARY_TEETH = [...PRIMARY_UPPER_TEETH, ...PRIMARY_LOWER_TEETH];
export const ALL_TEETH = [...ALL_ADULT_TEETH, ...ALL_PRIMARY_TEETH];
export const VALID_TOOTH_NUMBERS = new Set(ALL_TEETH.map((t) => t.number));
