/**
 * Default return reasons. Sensible starting set; merchants edit
 * via the admin. All idempotent on `code`.
 */
export const RETURN_REASONS_SEED = [
  { code: 'wrong_item',        label: 'Received wrong item',         requiresPhoto: false, coversReturnShipping: true,  sequence: 10, isActive: true },
  { code: 'damaged_in_transit',label: 'Damaged in transit',          requiresPhoto: true,  coversReturnShipping: true,  sequence: 20, isActive: true },
  { code: 'defective',         label: 'Defective / not working',     requiresPhoto: true,  coversReturnShipping: true,  sequence: 30, isActive: true },
  { code: 'wrong_size',        label: 'Wrong size or fit',           requiresPhoto: false, coversReturnShipping: false, sequence: 40, isActive: true },
  { code: 'not_as_described',  label: 'Not as described',            requiresPhoto: false, coversReturnShipping: true,  sequence: 50, isActive: true },
  { code: 'changed_mind',      label: 'Changed my mind',             requiresPhoto: false, coversReturnShipping: false, sequence: 60, isActive: true },
  { code: 'arrived_late',      label: 'Arrived too late',            requiresPhoto: false, coversReturnShipping: false, sequence: 70, isActive: true },
  { code: 'other',             label: 'Other (specify in notes)',    requiresPhoto: false, coversReturnShipping: false, sequence: 99, isActive: true },
]
