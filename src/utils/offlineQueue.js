const STORAGE_KEY = 'smartstock_offline_sales'

export const getOfflineSales = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export const enqueueOfflineSale = (payload) => {
  const clientReference =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `offline-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

  const record = {
    ...payload,
    payment_method: 'cash', // Never allow offline M-Pesa sales
    client_reference: clientReference,
    queued_at: new Date().toISOString(),
  }
  const current = getOfflineSales()
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...current, record]))
  return record
}

export const syncOfflineSales = async (api) => {
  const queued = getOfflineSales()
  if (!queued.length) return { synced: 0, failed: 0 }

  const remaining = []
  let synced = 0
  let failed = 0

  for (const item of queued) {
    try {
      await api.post('/sales/', {
        items: item.items,
        payment_method: 'cash',
        discount: item.discount || '0.00',
        customer: item.customer || undefined,
        client_reference: item.client_reference,
      })
      synced += 1
    } catch {
      remaining.push(item)
      failed += 1
    }
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining))
  return { synced, failed }
}
