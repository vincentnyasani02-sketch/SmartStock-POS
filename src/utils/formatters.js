export const formatCurrency = (amount, currency = 'KES') => {
  const num = Number(amount ?? 0)
  return `${currency} ${num.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export const formatDateTime = (value) => {
  if (!value) return '—'
  return new Date(value).toLocaleString()
}

export const formatDate = (value) => {
  if (!value) return '—'
  return new Date(value).toLocaleDateString()
}
