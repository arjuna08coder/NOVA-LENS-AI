const KEY = 'nova_ai_lens_family_contact_v1'

export interface FamilyContact {
  name: string
  phone: string
}

export function loadContact(): FamilyContact | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed.name === 'string' && typeof parsed.phone === 'string') {
      return parsed
    }
    return null
  } catch {
    return null
  }
}

export function saveContact(contact: FamilyContact): void {
  localStorage.setItem(KEY, JSON.stringify(contact))
}

export function cleanPhone(phone: string): string {
  return phone.replace(/[^\d]/g, '')
}
