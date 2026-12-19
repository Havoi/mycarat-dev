// Published by My Carat at https://mycarat.in/pages/contact
export const merchantEmail = 'mycarat.in@gmail.com'
export const merchantPhone = '917987557543'

export function mailDraft(subject, body = '') {
  return `mailto:${merchantEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

export function whatsappDraft(body = '') {
  return `https://wa.me/${merchantPhone}${body ? `?text=${encodeURIComponent(body)}` : ''}`
}
